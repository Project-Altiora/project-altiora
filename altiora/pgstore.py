"""The same store as store.py, kept in PostgreSQL instead of a folder.

Used when the server is given a database address (DATABASE_URL), as on Railway. Form links,
answers waiting for review, review decisions, approved profiles and their pictures all live in the
database, so a redeploy or a new server loses nothing. Links are never stored: only a
SHA-256 fingerprint of each one.

Every table name starts with altiora_, so the database can be shared with other things.
"""
import datetime
import json
import os
import secrets
import shutil
import tempfile

import psycopg
from psycopg.types.json import Jsonb

from . import records as R
from .pg_accounts import AccountsMixin
from .pg_listings import ListingsMixin
from .pg_stats import StatsMixin
from .pg_inbox import InboxMixin
from .pg_manage import ManageMixin, places, team_roles
from .shapes import MEMBER, typed
from .store import Conflict, Taken, fingerprint, iso, now
from .util import dump_json, load_json

SCHEMA = """
create table if not exists altiora_settings (
  key text primary key,
  value text not null
);
create table if not exists altiora_invites (
  fingerprint text primary key,
  form text not null,
  member_id text,
  label text not null default '',
  created timestamptz not null,
  expires timestamptz not null,
  revoked boolean not null default false,
  revoked_on timestamptz,
  uses integer not null default 0,
  max_uses integer not null,
  last_used timestamptz
);
create table if not exists altiora_submissions (
  id text primary key,
  form text not null,
  member_id text,
  received timestamptz not null,
  status text not null,
  answers jsonb not null,
  invite_ref text,
  decided timestamptz,
  decided_by text
);
create index if not exists altiora_submissions_form_status on altiora_submissions (form, status);
create table if not exists altiora_files (
  submission text not null references altiora_submissions (id) on delete cascade,
  name text not null,
  ext text not null,
  data bytea not null,
  primary key (submission, name)
);
create table if not exists altiora_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  event text not null,
  detail jsonb not null
);
create table if not exists altiora_members (
  id text primary key,
  record jsonb not null,
  updated timestamptz not null default now()
);
create table if not exists altiora_member_media (
  filename text primary key,
  member_id text not null,
  ext text not null,
  data bytea not null
);
"""

# Numbered changes to the tables. Each runs once, in order, and is recorded in altiora_schema_version, so a
# database made by an older version is brought up to date when a new version starts. Never edit a change
# that has shipped: add the next number instead. Change 1 is the original schema, which is safe to run on a
# database that already has it.
MIGRATIONS = [(1, SCHEMA)]

INVITE_COLS = 'fingerprint, form, member_id, label, created, expires, revoked, revoked_on, uses, max_uses, last_used'
SUB_COLS = 'id, form, member_id, received, status, answers, invite_ref, decided, decided_by, reason'


def _t(v):
    return iso(v.astimezone(datetime.timezone.utc).replace(microsecond=0)) if isinstance(v, datetime.datetime) else v


def programme_keys():
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return {a['sector'] + '/' + a['slug'] for a in load_json(os.path.join(here, 'src', 'data', 'programmes.json'))['programmes']}


def build_member(rec, media, pics):
    """The profile as the build may see it. The email address is never written for the build, so it can never
    appear in a page: visitors get it only from the server, one address at a time (Show email). A hidden profile
    is marked so the build leaves it out; hidden fields are dropped."""
    rec = dict(rec)
    if rec.get('hidden'):
        rec['status'] = 'hidden'
    hidden = rec.pop('hidden_fields', None) or []
    for k in hidden:
        rec.pop(k, None)
    contact = rec.pop('contact', None) or {}
    links = [{'url': ln['url'], 'kind': ln.get('kind', 'website')} for ln in contact.get('links') or [] if ln.get('show')]
    if links and 'links' not in hidden:
        rec['links'] = links
    if (contact.get('email') or {}).get('show') and 'email' not in hidden:
        rec['email_shown'] = True               # only that there is one to show, never the address
    if contact.get('requests') is True and 'contact' not in hidden:
        rec['contact_open'] = True
    for key in ('photo', 'photo_small'):
        fn = rec.get(key)
        if fn in pics and os.path.basename(fn) == fn:
            with open(os.path.join(media, fn), 'wb') as f:
                f.write(pics[fn][1])
            rec[key] = os.path.join(media, fn)     # an absolute path: the build reads it as is
        else:
            rec.pop(key, None)
    return rec


WORDS = ('name', 'statement', 'bio', 'activities', 'contact')
WORDS_ACTIONS = ('member-edit', 'editor-edit', 'editor-restore')


def published_only(folder):
    """Take the records that are not published, and the editors' notes, out of a copy of a content folder."""
    for fn in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        if not fn.endswith('.json') or fn.startswith('_'):
            continue
        path = os.path.join(folder, fn)
        try:
            rec = load_json(path)
        except ValueError:
            continue
        if not isinstance(rec, dict):
            continue
        if rec.get('status') != 'published':
            os.remove(path)
        elif rec.get('editor_notes'):
            dump_json(path, dict(rec, editor_notes=''))


class PgStore(AccountsMixin, ListingsMixin, StatsMixin, InboxMixin, ManageMixin):
    kind = 'database'
    left_out = ()

    def __init__(self, url, schema=None):
        self.url = url
        self.options = '-c search_path=%s' % schema if schema else ''
        with self._conn() as c:
            with c.transaction():
                # one server starting at a time creates or updates the tables
                c.execute('select pg_advisory_xact_lock(424242)')
                self.migrate(c)
                c.execute('insert into altiora_settings (key, value) values (%s, %s) on conflict (key) do nothing',
                          ('server-secret', secrets.token_hex(32)))
            self.secret = c.execute("select value from altiora_settings where key = 'server-secret'").fetchone()[0].encode()

    @staticmethod
    def migrate(c):
        """Apply every numbered change this database has not had yet. Runs inside the caller's transaction."""
        c.execute('create table if not exists altiora_schema_version (version integer primary key, '
                  'applied timestamptz not null default now())')
        done = {r[0] for r in c.execute('select version from altiora_schema_version').fetchall()}
        from . import pgschema
        for version, sql in MIGRATIONS + pgschema.MIGRATIONS:
            if version not in done:
                c.execute(sql)
                c.execute('insert into altiora_schema_version (version) values (%s)', (version,))

    def schema_version(self):
        with self._conn() as c:
            return c.execute('select max(version) from altiora_schema_version').fetchone()[0]

    def _conn(self):
        kw = {'autocommit': True, 'connect_timeout': 10}
        if self.options:
            kw['options'] = self.options
        return psycopg.connect(self.url, **kw)

    def ping(self):
        with self._conn() as c:
            return c.execute('select 1').fetchone()[0] == 1

    # -------------------------------------------------------------- audit trail (no personal content)
    def log(self, event, **kw):
        with self._conn() as c:
            c.execute('insert into altiora_events (event, detail) values (%s, %s)', (event, Jsonb(kw)))

    def events(self):
        with self._conn() as c:
            return [dict(d, at=_t(at), event=e) for at, e, d in
                    c.execute('select at, event, detail from altiora_events order by id').fetchall()]

    def events_page(self, starts, exact, without, person, since, until, before, limit):
        test, args = ['true'], []
        if starts:
            test.append('(%s)' % ' or '.join(['starts_with(event, %s)'] * len(starts)))
            args += starts
        if exact:
            test.append('event = any(%s)')
            args.append(list(exact))
        if without:
            test.append('not event = any(%s)')
            args.append(list(without))
        if person:
            test.append("(detail ->> 'by' = %s or detail ->> 'account' = %s or detail ->> 'member' = %s)")
            args += ['account:' + person, person, person]
        for word, value in (("at >= (%s::date)::timestamp at time zone 'UTC'", since), ("at < (%s::date)::timestamp at time zone 'UTC'", until), ('id < %s', before)):
            if value is not None:
                test.append(word)
                args.append(value)
        with self._conn() as c:
            return [{'id': i, 'at': _t(at), 'event': e, 'detail': d} for i, at, e, d in c.execute(
                'select id, at, event, detail from altiora_events where %s order by id desc limit %%s' % ' and '.join(test),
                args + [limit]).fetchall()]

    # -------------------------------------------------------------- links
    @staticmethod
    def _invite(row):
        d = dict(zip([x.strip() for x in INVITE_COLS.split(',')], row))
        fp = d.pop('fingerprint')
        for k in ('created', 'expires', 'revoked_on', 'last_used'):
            d[k] = _t(d[k])
        return fp, {k: v for k, v in d.items() if v is not None or k == 'member_id'}

    def create_invite(self, form_id, member_id=None, days=14, label='', max_uses=5):
        token = secrets.token_urlsafe(32)          # 256 bits: cannot be guessed
        created = now()
        expires = created + datetime.timedelta(days=days)
        with self._conn() as c:
            c.execute('insert into altiora_invites (fingerprint, form, member_id, label, created, expires, max_uses) '
                      'values (%s, %s, %s, %s, %s, %s, %s)', (fingerprint(token), form_id, member_id, label, created, expires, max_uses))
        rec = {'form': form_id, 'member_id': member_id, 'label': label, 'created': iso(created), 'expires': iso(expires),
               'revoked': False, 'uses': 0, 'max_uses': max_uses}
        self.log('invite-created', form=form_id, member=member_id, ref=fingerprint(token)[:10], expires=rec['expires'])
        return token, rec

    def check_invite(self, token, form_id):
        """The invite for this token and form, or (None, reason)."""
        if not token or len(token) > 200:
            return None, 'missing'
        with self._conn() as c:
            row = c.execute('select %s from altiora_invites where fingerprint = %%s' % INVITE_COLS, (fingerprint(token),)).fetchone()
        if not row:
            return None, 'unknown'
        _, rec = self._invite(row)
        if rec['form'] != form_id:
            return None, 'unknown'
        if rec['revoked']:
            return None, 'revoked'
        if rec['expires'] < iso(now()):
            return None, 'expired'
        if rec['uses'] >= rec['max_uses']:
            return None, 'used'
        return rec, None

    def use_invite(self, token):
        with self._conn() as c:
            c.execute('update altiora_invites set uses = uses + 1, last_used = now() where fingerprint = %s', (fingerprint(token),))

    def claim_invite(self, token, form_id):
        """Check the link and count one use in a single statement, so the use limit can never be passed by
        answers arriving at the same moment."""
        if not token or len(token) > 200:
            return None, 'missing'
        with self._conn() as c:
            row = c.execute('update altiora_invites set uses = uses + 1, last_used = now() where fingerprint = %s '
                            'and form = %s and not revoked and expires >= now() and uses < max_uses returning ' + INVITE_COLS,
                            (fingerprint(token), form_id)).fetchone()
        if row:
            return self._invite(row)[1], None
        rec, why = self.check_invite(token, form_id)
        return (None, why) if why else (None, 'used')

    def list_invites(self):
        with self._conn() as c:
            rows = c.execute('select %s from altiora_invites order by created' % INVITE_COLS).fetchall()
        out = []
        for row in rows:
            fp, rec = self._invite(row)
            out.append(dict(rec, ref=fp[:10]))
        return out

    def revoke(self, ref=None, member_id=None, form_id=None):
        """Revoke by reference (the first characters of the fingerprint), every link of one member, or with
        only form_id, every link of one form."""
        whole_form = form_id and not member_id and not ref
        if not (ref and len(ref) >= 6) and not member_id and not whole_form:
            return 0
        where, args = [], []
        if ref and len(ref) >= 6:
            where.append('fingerprint like %s')
            args.append(ref.replace('%', '').replace('_', '') + '%')
        if member_id:
            where.append('(member_id = %s and (%s::text is null or form = %s))')
            args += [member_id, form_id, form_id]
        if whole_form:
            where.append('form = %s')
            args.append(form_id)
        with self._conn() as c:
            n = c.execute('update altiora_invites set revoked = true, revoked_on = now() where not revoked and (%s)'
                          % ' or '.join(where), args).rowcount
        if n:
            self.log('invite-revoked', ref=ref, member=member_id, form=form_id, count=n)
        return n

    # -------------------------------------------------------------- answers
    @staticmethod
    def _sub(row, files):
        d = dict(zip([x.strip() for x in SUB_COLS.split(',')], row))
        d['values'] = d.pop('answers')
        for k in ('received', 'decided'):
            d[k] = _t(d[k])
        d['files'] = files
        return {k: v for k, v in d.items() if v is not None or k in ('member_id', 'invite_ref')}

    def add_submission(self, form_id, values, files, invite=None, member_id=None, part=None):
        sid = '%s-%s' % (datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d%H%M%S%f'), secrets.token_hex(4))
        received = now()
        with self._conn() as c:
            with c.transaction():
                c.execute('insert into altiora_submissions (id, form, member_id, received, status, answers, invite_ref) '
                          "values (%s, %s, %s, %s, 'waiting', %s, %s)",
                          (sid, form_id, member_id, received, Jsonb(values), invite[:10] if invite else None))
                for name, (ext, data) in files.items():
                    c.execute('insert into altiora_files (submission, name, ext, data) values (%s, %s, %s, %s)', (sid, name, ext, data))
                replaced = []
                if member_id and part:
                    replaced = self._supersede(c, form_id, member_id, part, sid)
                elif member_id:
                    # a member who sends again replaces what was still waiting, so reviewers see one, the newest
                    replaced = [r[0] for r in c.execute(
                        "update altiora_submissions set status = 'replaced', decided = now(), decided_by = %s "
                        "where form = %s and member_id = %s and status = 'waiting' and id <> %s returning id",
                        ('newer answers from the same member', form_id, member_id, sid)).fetchall()]
        self.log('submitted', form=form_id, id=sid, member=member_id)
        for old in replaced:
            self.log('decided', id=old, status='replaced', by='newer answers from the same member')
        return self.get(sid)

    def _supersede(self, c, form_id, member_id, part, newest=''):
        replaced = []
        rows = c.execute('select id, answers from altiora_submissions where form = %s and member_id = %s and status = %s '
                         'and id <> %s for update', (form_id, member_id, 'waiting', newest)).fetchall()
        for sid, answers in rows:
            has_words = any(k in answers for k in WORDS)
            has_picture = bool(self._files(c, sid))
            if part == 'words' and has_words and has_picture:
                c.execute('update altiora_submissions set answers = %s where id = %s',
                          (Jsonb({k: v for k, v in answers.items() if k not in WORDS}), sid))
            elif part == 'picture' and has_words and has_picture:
                c.execute('delete from altiora_files where submission = %s', (sid,))
            elif (part == 'words' and has_words) or (part == 'picture' and has_picture):
                self._set_status(c, sid, 'replaced', 'newer answers from the same member', None, 'waiting')
                replaced.append(sid)
        return replaced

    def _files(self, c, sid):
        return {n: '%s.%s' % (n, e) for n, e in c.execute(
            'select name, ext from altiora_files where submission = %s order by name', (sid,)).fetchall()}

    def get(self, sid):
        with self._conn() as c:
            row = c.execute('select %s from altiora_submissions where id = %%s' % SUB_COLS, (str(sid),)).fetchone()
            if not row:
                raise KeyError(sid)
            return self._sub(row, self._files(c, sid))

    def file(self, sid, name):
        with self._conn() as c:
            row = c.execute('select ext, data from altiora_files where submission = %s and name = %s', (str(sid), name)).fetchone()
        if not row:
            raise KeyError(name)
        return row[0], bytes(row[1])

    def set_status(self, sid, status, by='', member_id=None, expect=None, reason=''):
        with self._conn() as c:
            self._set_status(c, sid, status, by, member_id, expect, reason)
        rec = self.get(sid)
        self.log('decided', id=sid, status=status, by=by, member=rec.get('member_id'))
        return rec

    @staticmethod
    def _set_status(c, sid, status, by, member_id, expect, reason=''):
        n = c.execute('update altiora_submissions set status = %s, decided = now(), decided_by = %s, reason = %s, '
                      'member_id = coalesce(%s, member_id) where id = %s and (%s::text is null or status = %s)',
                      (status, by, reason, member_id, sid, expect, expect)).rowcount
        if not n:
            row = c.execute('select status from altiora_submissions where id = %s', (sid,)).fetchone()
            if not row:
                raise KeyError(sid)
            raise Conflict(row[0])

    def approve_member(self, sid, member_id, record, pictures, by, create_only=False, seen=None):
        """Publish a profile and mark its answer approved in one transaction. The answer must still be waiting
        (a second tab or a repeated request is refused); create_only refuses a card id another approval took."""
        with self._conn() as c:
            with c.transaction():
                st = c.execute('select status from altiora_submissions where id = %s for update', (sid,)).fetchone()
                if not st:
                    raise KeyError(sid)
                if st[0] != 'waiting':
                    raise Conflict(st[0])
                if create_only and c.execute('select 1 from altiora_members where id = %s', (member_id,)).fetchone():
                    raise Taken(member_id)
                row = c.execute('select record from altiora_members where id = %s for update', (member_id,)).fetchone()
                if seen is not None and (row[0] if row else {}) != seen:
                    raise Taken(member_id)
                new = self._put_member(c, member_id, record, pictures, by=by, action='approved')
                self._set_status(c, sid, 'approved', by, member_id, 'waiting')
        self.log('decided', id=sid, status='approved', by=by, member=member_id)
        return new

    def submissions(self, form_id=None, status=None):
        with self._conn() as c:
            rows = c.execute('select %s from altiora_submissions where (%%s::text is null or form = %%s) '
                             'and (%%s::text is null or status = %%s) order by id desc' % SUB_COLS,
                             (form_id, form_id, status, status)).fetchall()
            files = {}
            for sid, n, e in c.execute('select submission, name, ext from altiora_files order by name').fetchall():
                files.setdefault(sid, {})[n] = '%s.%s' % (n, e)
        return [self._sub(r, files.get(r[0], {})) for r in rows]

    def delete(self, sid, by=''):
        with self._conn() as c:
            row = c.execute('delete from altiora_submissions where id = %s returning member_id', (sid,)).fetchone()
        self.log('deleted', id=sid, by=by, **({'member': row[0]} if row and row[0] else {}))

    def purge(self, retention):
        """Delete answers older than each form's retention_days. retention: {form id: days}."""
        gone = 0
        with self._conn() as c:
            for form_id, days in retention.items():
                if days:
                    gone += c.execute("delete from altiora_submissions where form = %s and received < now() - make_interval(days => %s)",
                                      (form_id, int(days))).rowcount
        if gone:
            self.log('purged', count=gone)
        return gone

    # -------------------------------------------------------------- approved profiles
    def get_member(self, member_id):
        with self._conn() as c:
            row = c.execute('select record from altiora_members where id = %s', (member_id,)).fetchone()
        return row[0] if row else None

    def members(self):
        with self._conn() as c:
            return {i: r for i, r in c.execute('select id, record from altiora_members order by id').fetchall()}

    def member_picture(self, member_id, key='photo'):
        with self._conn() as c:
            row = c.execute('select p.ext, p.data from altiora_members m join altiora_member_media p on p.member_id = m.id '
                            'and p.filename = m.record ->> %s where m.id = %s', (key, member_id)).fetchone()
        return (row[0], bytes(row[1])) if row else None

    def put_member(self, member_id, record, pictures, by='', action='saved'):
        """Save an approved profile. pictures: {'photo': (filename, ext, bytes), 'photo_small': ...}; a picture
        not given keeps the one already approved. Pictures the profile no longer uses are deleted. The record it
        replaces is kept in altiora_member_history, so any earlier version can be restored."""
        with self._conn() as c:
            with c.transaction():
                return self._put_member(c, member_id, record, pictures, by=by, action=action)

    def change_member(self, member_id, change, by, action, replaces_waiting_words=False, pictures=None):
        with self._conn() as c:
            with c.transaction():
                row = c.execute('select record from altiora_members where id = %s for update', (member_id,)).fetchone()
                new = change(dict(row[0]) if row else {})
                if action in WORDS_ACTIONS:
                    new['words_at'] = iso(now())
                new = self._put_member(c, member_id, new, pictures or {}, by=by, action=action)
                replaced = self._supersede(c, 'member-profile', member_id, 'words') if replaces_waiting_words else []
        for sid in replaced:
            self.log('decided', id=sid, status='replaced', by=by)
        return new

    def words_changed(self, member_id):
        current = self.get_member(member_id) or {}
        if current.get('words_at'):
            return current['words_at']
        history = self.member_history(member_id)
        when = next((x['at'] for x in history if x['action'] in WORDS_ACTIONS), None)
        first = [x['record'] for x in reversed(history)] + [current]
        return when or next((r.get('approved_on') for r in first if r.get('edited_by_member')), None)

    @staticmethod
    def _put_member(c, member_id, record, pictures, by='', action='saved'):
        row = c.execute('select record from altiora_members where id = %s for update', (member_id,)).fetchone()
        old = row[0] if row else {}
        if row:
            c.execute('insert into altiora_member_history (member_id, record, action, by) values (%s, %s, %s, %s)',
                      (member_id, Jsonb(old), action, by))
        new = dict(record)
        for key in ('photo', 'photo_small'):
            if key in pictures and pictures[key] is None:
                new.pop(key, None)
            elif key in pictures:
                fn, ext, data = pictures[key]
                c.execute('insert into altiora_member_media (filename, member_id, ext, data) values (%s, %s, %s, %s) '
                          'on conflict (filename) do update set data = excluded.data', (fn, member_id, ext, data))
                new[key] = fn
            elif old.get(key):
                new[key] = old[key]
        new = {k: v for k, v in new.items() if v is not None}
        c.execute('insert into altiora_members (id, record, updated) values (%s, %s, now()) '
                  'on conflict (id) do update set record = excluded.record, updated = now()', (member_id, Jsonb(new)))
        keep = [new.get('photo'), new.get('photo_small')]
        c.execute('delete from altiora_member_media where member_id = %s and not (filename = any(%s))',
                  (member_id, [k for k in keep if k] or ['']))
        return new

    def delete_member(self, member_id, by=''):
        with self._conn() as c:
            with c.transaction():
                n = c.execute('delete from altiora_members where id = %s', (member_id,)).rowcount
                c.execute('delete from altiora_member_media where member_id = %s', (member_id,))
        if n:
            self.log('withdrawn', member=member_id, by=by)
        return bool(n)

    def materialize(self, content, drafts=True):
        """A temporary copy of the content folder with the approved profiles from the database written into
        members/, for the build to read. Returns (folder, cleanup). With drafts=False (the public site) the build never
        sees a listing that is not published, or an editor's note: it cannot show one by mistake, and nothing a member
        types in a draft can stop the site from being built."""
        tmp = tempfile.mkdtemp(prefix='altiora-content-')
        dst = os.path.join(tmp, 'content')
        shutil.copytree(content, dst)
        mdir = os.path.join(dst, 'members')
        media = os.path.join(mdir, 'media')
        os.makedirs(media, exist_ok=True)
        left_out = []
        with self._conn() as c, c.transaction():
            # one snapshot for every read, so a profile approved meanwhile is built whole or not at all
            c.execute('set transaction isolation level repeatable read')
            pics = {fn: (ext, bytes(data)) for fn, ext, data in
                    c.execute('select filename, ext, data from altiora_member_media').fetchall()}
            programmes, team, roles = programme_keys(), places(c), team_roles(c)
            for mid, rec in c.execute('select id, record from altiora_members').fetchall():
                rec, wrong = typed(rec, MEMBER)
                if wrong:
                    self.log('member-skipped-at-build', member=mid, problems=len(wrong))
                    left_out += [{'record': 'members/' + mid, 'why': w} for w in wrong]
                    continue
                rec['id'] = mid
                if isinstance(rec.get('focus'), list):
                    keep = [f for f in rec['focus'] if isinstance(f, dict) and f.get('programme') in programmes]
                    if len(keep) != len(rec['focus']):
                        self.log('programme-skipped-at-build', member=mid, count=len(rec['focus']) - len(keep))
                    rec = dict(rec, focus=keep)
                rec = dict(rec, team=team.get(mid), roles=roles.get(mid, []))
                dump_json(os.path.join(mdir, mid + '.json'), build_member(rec, media, pics))
            listings = [r for r in c.execute('select id, record from altiora_listings').fetchall()]
        if listings:
            countries = {x['code']: x for x in load_json(os.path.join(dst, 'countries.json'))['countries']}
            odir = os.path.join(dst, 'opportunities')
            for lid, rec in listings:
                rec, problems, weak = R.keep_live(rec, countries)
                left_out += [{'record': 'opportunities/' + lid, 'why': p} for p in weak]
                if not problems and rec['id'] != lid:
                    problems = ['its id does not match']
                if problems:
                    left_out += [{'record': 'opportunities/' + lid, 'why': p} for p in problems]
                    # a record that would stop the build is left out, so one bad listing never takes the site down
                    self.log('listing-skipped-at-build', listing=lid, problems=len(problems))
                    stale = os.path.join(odir, lid + '.json')
                    if os.path.exists(stale):
                        os.remove(stale)
                    continue
                dump_json(os.path.join(odir, lid + '.json'), rec)
        self.left_out = left_out
        if not drafts:
            for folder in ('opportunities', 'help'):
                published_only(os.path.join(dst, folder))
        return dst, lambda: shutil.rmtree(tmp, ignore_errors=True)

    def dump_for_tests(self):
        """Every text value in the link and event tables, to prove no link is stored."""
        with self._conn() as c:
            rows = c.execute('select row_to_json(t)::text from altiora_invites t').fetchall()
            rows += c.execute('select row_to_json(t)::text from altiora_events t').fetchall()
        return '\n'.join(r[0] for r in rows)
