"""Where form answers, form links and pictures are kept until a team member reviews them.

The data folder must be outside the folder the website is served from, so nothing here can be
fetched by a visitor. Links are never stored: only a SHA-256 fingerprint of each one, so a
copy of this folder does not let anyone open a form.
"""
import datetime
import hashlib
import json
import os
import secrets
import shutil
import threading
import time

from .util import dump_json, load_json


def now():
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)


def iso(t):
    return t.strftime('%Y-%m-%dT%H:%M:%SZ')


def parse_iso(s):
    return datetime.datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=datetime.timezone.utc)


def fingerprint(token):
    return hashlib.sha256(token.encode('utf-8')).hexdigest()


class Conflict(Exception):
    """The answer is no longer in the state the caller expected (for example, someone already decided it)."""


class LastAdmin(Exception):
    """The change would leave nobody who can use the admin area."""


class Taken(Exception):
    """A new member card id that another approval took first."""


# ------------------------------------------------------------------ approved profiles (in content/members)
class _Members:
    """Approved profiles, kept in content/members so they are committed with the site."""

    def _mdir(self):
        if not self.content:
            raise RuntimeError('This store was opened without a content folder.')
        return os.path.join(self.content, 'members')

    def get_member(self, member_id):
        f = os.path.join(self._mdir(), member_id + '.json')
        return load_json(f) if os.path.exists(f) else None

    def members(self):
        d = self._mdir()
        return {fn[:-5]: load_json(os.path.join(d, fn)) for fn in sorted(os.listdir(d))
                if fn.endswith('.json') and not fn.startswith('_')} if os.path.isdir(d) else {}

    def put_member(self, member_id, record, pictures):
        """Save an approved profile to content/members/<id>.json, with its pictures in members/media.
        pictures: {'photo': (filename, ext, bytes), ...}; a picture not given keeps the one already approved."""
        mdir = self._mdir()
        media = os.path.join(mdir, 'media')
        os.makedirs(media, exist_ok=True)
        path = os.path.join(mdir, member_id + '.json')
        old = load_json(path) if os.path.exists(path) else {}
        new = dict(record)
        repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        for key in ('photo', 'photo_small'):
            if key in pictures:
                fn, ext, data = pictures[key]
                with open(os.path.join(media, fn), 'wb') as f:
                    f.write(data)
                new[key] = os.path.relpath(os.path.join(media, fn), repo).replace(os.sep, '/')
            elif old.get(key):
                new[key] = old[key]
        for key in ('photo', 'photo_small'):       # remove the pictures this profile no longer uses
            if old.get(key) and old.get(key) != new.get(key):
                self._remove_picture(old[key], media, repo)
        new = {k: v for k, v in new.items() if v is not None}
        dump_json(path, new)
        return new

    @staticmethod
    def _remove_picture(rel, media, repo):
        pic = os.path.realpath(os.path.join(repo, rel))
        if os.path.dirname(pic) != os.path.realpath(media):
            return False                           # only ever delete inside members/media
        try:
            os.remove(pic)
        except OSError:
            pass
        return True

    def delete_member(self, member_id):
        mdir = self._mdir()
        path = os.path.join(mdir, member_id + '.json')
        if not os.path.exists(path):
            return False
        m = load_json(path)
        repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        for k in ('photo', 'photo_small'):
            if m.get(k):
                self._remove_picture(m[k], os.path.join(mdir, 'media'), repo)
        os.remove(path)
        self.log('withdrawn', member=member_id)
        return True

    def materialize(self, content, drafts=True):
        """The folder the build reads profiles from: here, the content folder itself."""
        return content, (lambda: None)


class Store(_Members):
    """Keeps everything in one folder. For local use: on a host whose disk is wiped on each deploy
    (such as Railway), use the database store in pgstore.py instead."""
    kind = 'folder'
    left_out = ()

    def __init__(self, root, content=None):
        self.root = os.path.abspath(root)
        self.content = os.path.abspath(content) if content else None
        os.makedirs(os.path.join(self.root, 'submissions'), exist_ok=True)
        try:
            os.chmod(self.root, 0o700)
        except OSError:
            pass
        self.lock = threading.RLock()
        self.invites_file = os.path.join(self.root, 'invites.json')
        secret_file = os.path.join(self.root, 'server-secret')
        if not os.path.exists(secret_file):
            fd = os.open(secret_file, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
            with os.fdopen(fd, 'w') as f:
                f.write(secrets.token_hex(32))
        with open(secret_file) as f:
            self.secret = f.read().strip().encode()

    # -------------------------------------------------------------- audit trail (no personal content)
    def log(self, event, **kw):
        line = json.dumps(dict({'at': iso(now()), 'event': event}, **kw), ensure_ascii=False)
        with self.lock, open(os.path.join(self.root, 'events.log'), 'a', encoding='utf-8') as f:
            f.write(line + '\n')

    def events(self):
        f = os.path.join(self.root, 'events.log')
        if not os.path.exists(f):
            return []
        with open(f, encoding='utf-8') as fh:
            return [json.loads(line) for line in fh if line.strip()]

    def dump_for_tests(self):
        out = []
        for fn in ('invites.json', 'events.log'):
            f = os.path.join(self.root, fn)
            if os.path.exists(f):
                with open(f, encoding='utf-8') as fh:
                    out.append(fh.read())
        return '\n'.join(out)

    # -------------------------------------------------------------- links
    def _invites(self):
        return load_json(self.invites_file) if os.path.exists(self.invites_file) else {}

    def create_invite(self, form_id, member_id=None, days=14, label='', max_uses=5):
        token = secrets.token_urlsafe(32)          # 256 bits: cannot be guessed
        rec = {'form': form_id, 'member_id': member_id, 'label': label, 'created': iso(now()),
               'expires': iso(now() + datetime.timedelta(days=days)), 'revoked': False, 'uses': 0, 'max_uses': max_uses}
        with self.lock:
            inv = self._invites()
            inv[fingerprint(token)] = rec
            dump_json(self.invites_file, inv)
        self.log('invite-created', form=form_id, member=member_id, ref=fingerprint(token)[:10], expires=rec['expires'])
        return token, rec

    def check_invite(self, token, form_id):
        """The invite for this token and form, or (None, reason)."""
        if not token or len(token) > 200:
            return None, 'missing'
        with self.lock:
            rec = self._invites().get(fingerprint(token))
        if not rec or rec['form'] != form_id:
            return None, 'unknown'
        if rec['revoked']:
            return None, 'revoked'
        if parse_iso(rec['expires']) < now():
            return None, 'expired'
        if rec['uses'] >= rec['max_uses']:
            return None, 'used'
        return rec, None

    def claim_invite(self, token, form_id):
        """Check the link and count one use in a single step, so the use limit can never be passed."""
        with self.lock:
            rec, why = self.check_invite(token, form_id)
            if rec:
                self.use_invite(token)
            return rec, why

    def use_invite(self, token):
        with self.lock:
            inv = self._invites()
            rec = inv.get(fingerprint(token))
            if rec:
                rec['uses'] += 1
                rec['last_used'] = iso(now())
                dump_json(self.invites_file, inv)

    def list_invites(self):
        with self.lock:
            return [dict(v, ref=k[:10]) for k, v in sorted(self._invites().items(), key=lambda kv: kv[1]['created'])]

    def revoke(self, ref=None, member_id=None, form_id=None):
        """Revoke by reference (the first characters of the fingerprint), every link of one member, or with
        only form_id, every link of one form."""
        n = 0
        whole_form = form_id and not member_id and not ref
        with self.lock:
            inv = self._invites()
            for k, v in inv.items():
                if (ref and len(ref) >= 6 and k.startswith(ref)) or (member_id and v.get('member_id') == member_id
                                                                     and (not form_id or v['form'] == form_id)) \
                        or (whole_form and v['form'] == form_id):
                    if not v['revoked']:
                        v['revoked'] = True
                        v['revoked_on'] = iso(now())
                        n += 1
            dump_json(self.invites_file, inv)
        if n:
            self.log('invite-revoked', ref=ref, member=member_id, form=form_id, count=n)
        return n

    # -------------------------------------------------------------- answers
    def _sub_dir(self, sid):
        if not sid or not all(c in '0123456789abcdef-' for c in sid):
            raise KeyError(sid)
        return os.path.join(self.root, 'submissions', sid)

    def add_submission(self, form_id, values, files, invite=None, member_id=None):
        sid = '%s-%s' % (datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S%f'), secrets.token_hex(4))
        sid = ''.join(c for c in sid if c in '0123456789abcdef-')
        d = self._sub_dir(sid)
        os.makedirs(d)
        stored = {}
        for name, (ext, data) in files.items():
            fn = '%s.%s' % (name, ext)
            with open(os.path.join(d, fn), 'wb') as f:
                f.write(data)
            stored[name] = fn
        rec = {'id': sid, 'form': form_id, 'member_id': member_id, 'received': iso(now()), 'status': 'waiting',
               'values': values, 'files': stored, 'invite_ref': invite[:10] if invite else None}
        dump_json(os.path.join(d, 'record.json'), rec)
        self.log('submitted', form=form_id, id=sid, member=member_id)
        if member_id:
            # a member who sends again replaces what was still waiting, so reviewers see one, the newest
            for old in self.submissions(form_id, 'waiting'):
                if old['id'] != sid and old.get('member_id') == member_id:
                    self.set_status(old['id'], 'replaced', by='newer answers from the same member')
        return rec

    def get(self, sid):
        return load_json(os.path.join(self._sub_dir(sid), 'record.json'))

    def file(self, sid, name):
        rec = self.get(sid)
        fn = rec['files'].get(name)
        if not fn:
            raise KeyError(name)
        with open(os.path.join(self._sub_dir(sid), fn), 'rb') as f:
            return fn.rsplit('.', 1)[1], f.read()

    def set_status(self, sid, status, by='', member_id=None, expect=None, reason=''):
        with self.lock:
            rec = self.get(sid)
            if expect and rec.get('status') != expect:
                raise Conflict(rec.get('status'))
            rec['status'] = status
            rec['decided'] = iso(now())
            rec['decided_by'] = by
            rec['reason'] = reason
            if member_id:
                rec['member_id'] = member_id
            dump_json(os.path.join(self._sub_dir(sid), 'record.json'), rec)
        self.log('decided', id=sid, status=status, by=by, member=rec.get('member_id'))
        return rec

    def words_changed(self, member_id):
        return None

    def approve_member(self, sid, member_id, record, pictures, by, create_only=False, seen=None):
        """Publish a profile and mark its answer approved together. The answer must still be waiting;
        create_only refuses a card id that already has a profile."""
        with self.lock:
            if self.get(sid).get('status') != 'waiting':
                raise Conflict(self.get(sid).get('status'))
            if create_only and self.get_member(member_id) is not None:
                raise Taken(member_id)
            new = self.put_member(member_id, record, pictures)
            self.set_status(sid, 'approved', by=by, member_id=member_id, expect='waiting')
        return new

    def submissions(self, form_id=None, status=None):
        out = []
        base = os.path.join(self.root, 'submissions')
        for sid in sorted(os.listdir(base), reverse=True):
            try:
                rec = self.get(sid)
            except (KeyError, OSError, ValueError):
                continue
            if (not form_id or rec['form'] == form_id) and (not status or rec['status'] == status):
                out.append(rec)
        return out

    def delete(self, sid, by=''):
        shutil.rmtree(self._sub_dir(sid), ignore_errors=True)
        self.log('deleted', id=sid, by=by)

    def purge(self, retention):
        """Delete answers older than each form's retention_days. retention: {form id: days}."""
        gone = 0
        for rec in self.submissions():
            days = retention.get(rec['form'])
            if days and parse_iso(rec['received']) < now() - datetime.timedelta(days=days):
                self.delete(rec['id'])
                gone += 1
        return gone


def open_store(data=None, content=None, database_url=None, schema=None):
    """The database store when a database address is given, otherwise the folder store."""
    if database_url:
        from .pgstore import PgStore
        return PgStore(database_url, schema=schema)
    return Store(data, content)


class RateLimit:
    """At most n events per key per hour, kept in memory only."""

    def __init__(self):
        self.hits = {}
        self.lock = threading.Lock()

    def allow(self, key, n):
        t = time.time()
        with self.lock:
            lst = [x for x in self.hits.get(key, []) if x > t - 3600]
            if len(lst) >= n:
                self.hits[key] = lst
                return False
            lst.append(t)
            self.hits[key] = lst
            if len(self.hits) > 50000:
                self.hits = {k: v for k, v in self.hits.items() if v and v[-1] > t - 3600}
            return True
