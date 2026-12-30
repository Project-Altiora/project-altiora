"""The Altiora forms server: serves the built site and takes form answers.

Run it locally, keeping answers in a folder:
    python3 -m altiora.server --site . --data ~/altiora-data

Run it on Railway, keeping everything in Railway's PostgreSQL (see EDITING.md, "Running it on Railway"):
    python3 -m altiora.server --railway
which reads PORT and DATABASE_URL from the environment, builds the site from the repository plus the approved
profiles and listings in the database, and serves only the built files.

With the admin area on (content/modules.json, admin-area) editors and admins work signed in at /account/admin/,
and ADMIN_TOKEN is not used. Only a server without the admin area (a laptop with a data folder, for example)
reads ADMIN_TOKEN, as the password of the old review page at /admin/.

Locally it needs only Python's standard library; the database store needs the psycopg package
(requirements.txt).

What it does
  GET  /...                       the built site, but only files the build wrote (never src/, content/, .py)
  GET  /api/forms/<id>            the form's questions; with a link for one member (mode invite), their current profile
  POST /api/forms/<id>            send answers (and, for profiles, the edited photo)
  GET  /healthz                   "ok" once the site is built (for the host's health check)
  /api/account/, /api/manage/...  member accounts and the admin area (altiora/api.py, altiora/manage.py)
  GET  /admin/, /api/admin/...    the old review page: with the admin area on, /admin/ leads to /account/admin/
                                  and /api/admin/ answers 410
"""
import argparse
import base64
import datetime
import functools
import gzip
import hashlib
import hmac
import http.server
import ipaddress
import json
import mimetypes
import os
import re
import secrets
import sys
import threading
import time
import urllib.parse

from . import account_desk as AD
from . import accounts as A
from . import api
from . import rebuild
from . import stats
from . import inbox
from . import forms as F
from . import images as I
from .extras import picture_editor
from .profile_desk import approved, decide_reason
from .site import light
from .store import Conflict, RateLimit, Taken, iso, now, open_store
from .team import arrange, founder
from .util import load_json, same_name

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ADMIN_FONTS = {'/admin/fonts/%s.woff2' % n for n in ('noto-serif-display-latin', 'noto-serif-display-more', 'instrument-sans-variable', 'instrument-sans-more')}
MAX_BODY = 1_400_000                    # two pictures in base64 plus text
COMPRESSED = ('text/', 'image/svg+xml', 'application/javascript', 'application/json', 'application/xml', 'application/octet-stream')
PHOTO = {'full': {'side': 512, 'max_bytes': 400_000}, 'small': {'side': 128, 'max_bytes': 60_000}}
REVIEW_MAX_ZOOM = 2
MIME = {'webp': 'image/webp', 'png': 'image/png', 'jpeg': 'image/jpeg', 'jpg': 'image/jpeg'}
REASON = {
    'missing': 'This form opens only from the link the team gave you. Open that link again, exactly as it is.',
    'unknown': 'This link does not work. It may have been typed wrongly or replaced by a newer one. Ask the team for the current link.',
    'revoked': 'This link has been switched off. Ask the team for a new one.',
    'expired': 'This link has expired. Ask the team for a new one.',
    'used': 'This link has been used the most times allowed. Ask the team for a new one if you need to change something.',
    'retired': 'The shared profile link has been retired. Ask the team for your own setup link: with it you make your account and write your profile yourself.',
}
RETIRED = 'The review page and its password have been retired. Sign in on Your account and open the admin area (/account/admin/).'
MAX_INPUT_BODY = 3_000_000
BUSY = 'This website is experiencing a lot of connections right now. Your answers were not sent. Please try again in a little while.'
MEMBER_ID_RE = re.compile(r'^[a-z0-9][a-z0-9-]{0,60}$')


class Refused(Exception):
    def __init__(self, code, message):
        super().__init__(message)
        self.code, self.message = code, message


def clean_photo(pics):
    out = {}
    for size, spec in PHOTO.items():
        raw = base64.b64decode(str(pics.get(size, '')), validate=True)
        kind, w, h, clean = I.inspect_and_clean(raw, spec['max_bytes'], min_side=spec['side'], max_side=spec['side'], square=True)
        out[size] = (I.EXT[kind], clean)
    return out


def admin_page():
    with open(os.path.join(HERE, 'altiora', 'admin', 'admin.html'), encoding='utf-8') as f:
        page = f.read()
    editor = picture_editor('review', zoom=REVIEW_MAX_ZOOM,
                            buttons='<button type="button" class="ghost" data-reset>Back to the sent picture</button>')
    return page.replace('<template id="picture-editor"></template>',
                        '<template id="picture-editor"><div class="avatar-editor" data-avatar="review">\n%s'
                        ' <p class="small" data-status aria-live="polite"></p>\n</div></template>' % editor)


class App:
    def __init__(self, site, data, content, admin_token=None, preview=False, trust_proxy=False, build=True,
                 database_url=None, schema=None):
        self.site = os.path.abspath(site)
        self.content = os.path.abspath(content)
        if data and not database_url and os.path.commonpath([os.path.abspath(data), self.site]) == self.site:
            raise SystemExit('The data folder must not be inside the site folder: visitors could download it.')
        # no folder and no database: the site is served, and every form says it is not open
        self.store = open_store(data, self.content, database_url, schema) if (data or database_url) else None
        if self.store:
            self.store.two_step = functools.partial(AD.two_step_on, self)
        self.secret = self.store.secret if self.store else secrets.token_bytes(32)
        self.admin_token = admin_token if admin_token and len(admin_token) >= 24 else None
        self.preview, self.trust_proxy, self.build_enabled = preview, trust_proxy, build
        self.limits = RateLimit()
        self.build_lock = threading.Lock()
        self.builds = rebuild.Rebuilder(self.site)
        self.approve_lock = threading.Lock()
        self.stats, self.stats_lock = None, threading.Lock()
        self.load_forms()

    # ------------------------------------------------------------ configuration
    def load_forms(self):
        self.forms = {}
        d = os.path.join(self.content, 'forms')
        for fn in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            if fn.endswith('.json') and not fn.startswith('_'):
                f = load_json(os.path.join(d, fn))
                if F.validate_config(f):
                    continue
                self.forms[f['id']] = f
        self.purge()

    def sweep_listings(self, when=None):
        """Hide member listings whose deadline passed or whose check is overdue (database only)."""
        if not self.store or self.store.kind != 'database':
            return 0
        return api.sweep_listings(self.store, when, notify=inbox.inbox_on(self))

    def purge(self):
        return self.store.purge({k: v.get('retention_days') for k, v in self.forms.items()}) if self.store else 0

    def form_on(self, form_id):
        f = self.forms.get(form_id)
        if not f or not f.get('enabled') or not self.store:
            return None
        if f['status'] == 'published' or (self.preview and f['status'] == 'review'):
            return f
        return None

    def allowed_files(self):
        m = os.path.join(self.site, '.altiora-build.json')
        files = set(load_json(m)['files']) if os.path.exists(m) else set()
        return files | {'index.html', '404.html'}

    # ------------------------------------------------------------ helpers
    def client_ip(self, handler):
        """The visitor's address. Behind the host's proxy (--trust-proxy) it comes from the headers the proxy
        sets, but only when the request really arrived from a non-public address, as the proxy's do: a visitor
        reaching the server directly cannot choose their own address by sending the header."""
        ip = handler.client_address[0]
        if not self.trust_proxy:
            return ip
        try:
            if ipaddress.ip_address(ip.split('%')[0]).is_global:
                return ip
        except ValueError:
            return ip
        real = handler.headers.get('X-Real-IP', '').strip()
        if real:
            return real
        fwd = [x.strip() for x in handler.headers.get('X-Forwarded-For', '').split(',') if x.strip()]
        return fwd[-1] if fwd else ip              # the proxy adds the address it saw last

    def ip_key(self, handler):
        return hmac.new(self.secret, self.client_ip(handler).encode(), hashlib.sha256).hexdigest()[:20]

    def started_stamp(self):
        t = str(int(time.time()))
        return t + '.' + hmac.new(self.secret, t.encode(), hashlib.sha256).hexdigest()[:24]

    def started_age(self, stamp):
        try:
            t, sig = str(stamp).split('.')
            if not hmac.compare_digest(sig, hmac.new(self.secret, t.encode(), hashlib.sha256).hexdigest()[:24]):
                return None
            return time.time() - int(t)
        except (ValueError, TypeError):
            return None

    def accounts_without_card(self):
        st = self.store
        if not st or not hasattr(st, 'accounts'):
            return []
        named = {mid for mid, m in st.members().items() if m.get('name')}
        return sorted(a['member_id'] for a in st.accounts() if a['member_id'] not in named)

    def cards(self):
        """Every member card the team works with: each member in the store with a name, then each account whose card
        is not in the store (shown by its id until they write their profile). live: an approved profile is on the site.
        The public team page is stricter: only approved profiles."""
        members = self.store.members() if self.store else {}
        out = [{'id': mid, 'name': m['name'], 'live': m.get('status') == 'published'}
               for mid, m in sorted(members.items()) if m.get('name')]
        known = {c['id'] for c in out}
        out += [{'id': mid, 'name': mid, 'live': False, 'no_card': True}
                for mid in self.accounts_without_card() if mid not in known]
        return out

    def live_cards(self):
        places, live = self.store.team_places(), []
        for mid, rec in self.store.members().items():
            if rec.get('status') == 'published' and rec.get('name') and not rec.get('hidden'):
                hidden = rec.get('hidden_fields') or []
                live.append(dict({k: v for k, v in rec.items() if k not in hidden}, id=mid, team=places.get(mid)))
        return live

    def team(self):
        return arrange(self.live_cards(), founder(self.content))

    def member_profile(self, member_id):
        if not MEMBER_ID_RE.match(str(member_id or '')):
            return None
        m = self.store.get_member(member_id) if self.store else None
        if not (m and m.get('name')):
            if member_id not in self.accounts_without_card():
                return None
            m = m or {}
        p = {'name': m.get('name') or '', 'statement': '', 'bio': m.get('bio', ''), 'photo': None}
        if m:
            for k in ('name', 'statement', 'bio'):
                if m.get(k):
                    p[k] = m[k]
            p['has_photo'] = bool(m.get('photo'))
        return p

    # ------------------------------------------------------------ the form API
    def admin_area_on(self):
        from .manage import admin_area_on
        return admin_area_on(self)

    def check_link(self, form, token):
        if form['mode'] == 'link' and form['target'] == 'member' and self.admin_area_on():
            return None, 'retired'
        inv, why = self.store.check_invite(token, form['id'])
        if inv and form['mode'] == 'link' and inv.get('member_id'):
            return None, 'revoked'
        return inv, why

    def get_form(self, handler, form_id, token):
        form = self.form_on(form_id)
        if not form:
            return 404, {'error': 'This form is not open.'}
        out = {'form': F.public_config(form), 'started': self.started_stamp()}
        if form['mode'] in ('invite', 'link'):
            inv, why = self.check_link(form, token)
            if not inv:
                stats.form_step(self, handler, form_id, 'rejected', 'link-' + why)
                return 403, {'error': REASON[why], 'reason': why}
            out['expires'] = inv['expires']
            if form['target'] == 'member' and form['mode'] == 'invite':
                prof = self.member_profile(inv['member_id'])
                if not prof:
                    return 403, {'error': REASON['unknown'], 'reason': 'unknown'}
                out['current'] = prof
        stats.form_step(self, handler, form_id, 'opened')
        return 200, out

    def post_form(self, handler, form_id, token, body):
        code, data = self.post_form_inner(handler, form_id, token, body)
        if code == 200 and data.get('_dropped'):
            data.pop('_dropped')
            stats.form_step(self, handler, form_id, 'rejected', 'spam')
        elif code == 200:
            stats.form_step(self, handler, form_id, 'sent')
        elif form_id in self.forms:
            why = data.get('reason')
            stats.form_step(self, handler, form_id, 'rejected', 'link-' + why if why in REASON else
                            {422: 'fields', 429: 'rate', 409: 'stale', 404: 'off'}.get(code, 'error'))
        return code, data

    def post_form_inner(self, handler, form_id, token, body):
        form = self.form_on(form_id)
        if not form:
            return 404, {'error': 'This form is not open.'}
        lim = F.limits(form)
        key = 'ip:%s:%s' % (form_id, self.ip_key(handler))
        if not self.limits.allow(key, lim['per_hour']):
            return 429, {'error': 'Too many answers from this connection in the last hour. Please try again later.'}
        inv = None
        if form['mode'] in ('invite', 'link'):
            inv, why = self.check_link(form, token)
            if not inv:
                return 403, {'error': REASON[why], 'reason': why}
            shared = form['mode'] == 'link'
            if not self.limits.allow('tok:' + hashlib.sha256(token.encode()).hexdigest(),
                                     lim.get('link_per_hour', lim['per_hour']) if shared else lim['per_hour']):
                return 429, {'error': BUSY if shared else 'This link has sent too many answers in the last hour. Please try again later.'}
        if not isinstance(body, dict):
            return 400, {'error': 'The answers could not be read.'}
        member_id = inv.get('member_id') if inv and form['mode'] == 'invite' else None
        publish_now = not form.get('review_before_publish', True) and not (form['target'] == 'member' and not member_id)
        ok_reply = {'ok': True, 'review': not publish_now,
                    'message': form.get('success_message') or 'Thank you. Your answers have been sent.'}
        age = self.started_age(body.get('started'))
        # a page left open for hours: a person, so say so and let them send again without losing their answers
        if age is not None and age > 6 * 3600 and not body.get('website'):
            self.store.log('dropped', form=form_id, why='stale')
            return 409, {'error': 'This page was open for a long time, so it had to be checked again. '
                                  'Your answers are still here: press Send once more.', 'started': self.started_stamp()}
        # a link already proves the team gave it to the sender, so a fast send is told to wait rather than silently dropped
        if inv and age is not None and age < lim['min_seconds'] and not body.get('website'):
            return 429, {'error': 'That was very quick. Wait a few seconds, then press Send again.'}
        # a filled hidden box or a form sent faster than a person can type: answer as usual, keep nothing
        if body.get('website') or age is None or age < lim['min_seconds']:
            self.store.log('dropped', form=form_id, why='honeypot' if body.get('website') else 'timing')
            return 200, dict(ok_reply, _dropped=True)
        values, errors = F.clean(form, body.get('values'))
        files = {}
        for fl in form['fields']:
            if fl['type'] != 'image':
                continue
            pics = (body.get('images') or {}).get(fl['name']) or {}
            if not pics:
                if fl.get('required') and not (form['target'] == 'member' and member_id and (self.member_profile(member_id) or {}).get('has_photo')):
                    errors[fl['name']] = 'Please add a picture.'
                continue
            try:
                for size, v in clean_photo(pics).items():
                    files['%s_%s' % (fl['name'], size)] = v
            except (I.ImageError, ValueError) as e:
                errors[fl['name']] = 'The picture could not be used: %s.' % (str(e) if isinstance(e, I.ImageError) else 'it arrived damaged')
        if errors:
            return 422, {'error': 'Some answers need a change.', 'fields': errors}
        if inv:
            # count the use and check the limit in one step, so answers sent at the same moment cannot pass it
            inv, why = self.store.claim_invite(token, form_id)
            if not inv:
                return 403, {'error': REASON[why], 'reason': why}
        rec = self.store.add_submission(form_id, values, files, invite=hashlib.sha256(token.encode()).hexdigest() if inv else None,
                                        member_id=member_id)
        if publish_now:
            ok, msg = self.approve(rec['id'], by='automatic (review_before_publish is off)')
            ok_reply['published'] = ok
        return 200, ok_reply

    # ------------------------------------------------------------ review
    def new_member_id(self, name):
        from .account_desk import suggest, taken_names
        return suggest(name, taken_names(self)) or 'card-%s' % secrets.token_hex(3)

    def choose_card(self, rec, member_id=None, replace_live=False):
        """The card a member answer updates. Answers from a link for one member go to that member. Answers from
        a shared link only say who they are from, so the reviewer chooses: a card, or 'new' for a new member.
        A card that already has a live profile is replaced only when the reviewer says so (replace_live)."""
        if rec.get('member_id'):
            return rec['member_id']
        if member_id == 'new':
            return self.new_member_id(rec['values'].get('name'))
        card = next((c for c in self.cards() if c['id'] == member_id), None) if MEMBER_ID_RE.match(str(member_id or '')) else None
        if not card:
            raise Refused(400, 'Choose which card these answers update, or Add as a new member.')
        if card['live'] and not replace_live:
            raise Refused(409, '%s already has a live profile on the team page. Replace it only if you have checked '
                               'that %s sent these answers.' % (card['name'], card['name']))
        return card['id']

    def edited_photo(self, rec, form, images):
        if rec.get('status') != 'waiting':
            raise Refused(409, 'Only answers that are waiting for review can have their picture edited.')
        if form['target'] != 'member' or not {'photo_full', 'photo_small'} <= set(rec['files']):
            raise Refused(400, 'These answers came without a picture, so there is no picture to edit.')
        if not isinstance(images, dict) or not all(isinstance(images.get(size), str) for size in PHOTO):
            raise Refused(400, 'Send both copies of the edited picture, made together in the editor.')
        try:
            return clean_photo(images)
        except (I.ImageError, ValueError) as e:
            raise Refused(400, 'The edited picture could not be used: %s. Nothing was published.' % (
                str(e) if isinstance(e, I.ImageError) else 'it arrived damaged'))

    def approve(self, sid, by='admin', member_id=None, replace_live=False, images=None):
        """Publish waiting answers. Only answers that are still waiting can be approved: a second open tab or a
        repeated request is refused, so an older answer can never replace a newer live profile."""
        with self.approve_lock:
            rec = self.store.get(sid)
            if rec.get('status') != 'waiting':
                raise Refused(409, 'These answers were already decided. Refresh the review page to see the newest answers.')
            form = self.forms.get(rec['form'])
            if not form:
                return False, 'The form for this answer no longer exists.'
            edited = None if images is None else self.edited_photo(rec, form, images)
            try:
                if form['target'] == 'member':
                    self.approve_profile(rec, member_id, replace_live, edited, by)
                else:
                    self.store.set_status(sid, 'approved', by=by, expect='waiting')
            except Conflict:
                raise Refused(409, 'These answers were already decided. Refresh the review page to see the newest answers.')
        stats.form_step(self, None, self.funnel_of(rec), 'approved', visitor=False)
        inbox.decided(self, rec, True)
        return self.rebuild()

    @staticmethod
    def funnel_of(rec):
        if not rec.get('member_id'):
            return rec.get('form')
        return 'picture' if 'photo_full' in (rec.get('files') or {}) else 'profile-edit'

    def approve_profile(self, rec, member_id, replace_live, edited, by):
        sid = rec['id']
        new_card = member_id == 'new' and not rec.get('member_id')
        for _ in range(50):
            mid = self.choose_card(rec, member_id, replace_live)
            old = self.store.get_member(mid) or {}
            words = [k for k in ('name', 'statement', 'bio', 'activities', 'contact') if k in rec['values']]
            if words and old and self.newer_words(mid, rec):
                if 'photo_full' not in rec['files']:
                    self.store.set_status(sid, 'replaced', by=by, expect='waiting')
                    raise Refused(409, 'The live profile was changed after this was sent, so the newer words stay. Nothing was published.')
                words = []
            # fields the answer does not carry (for example activities or contact links a member set while
            # signed in) are kept; the answer's own fields replace the old ones
            new = {k: v for k, v in old.items() if k not in ('photo', 'photo_small', 'hidden', 'hidden_fields')}
            new.update({'id': mid, 'status': 'published', 'approved_on': iso(now())[:10], 'approved_by': by,
                        'consent_recorded_on': iso(now())[:10] if rec['values'].get('consent') else old.get('consent_recorded_on')})
            for k in words:
                new[k] = rec['values'][k]
            if words and self.store.kind == 'database':
                new['words_at'] = rec['received']
            for k in ('hidden', 'hidden_fields'):
                if old.get(k):
                    new[k] = old[k]
            pictures = {}
            if 'photo_full' in rec['files']:
                for size, key in (('full', 'photo'), ('small', 'photo_small')):
                    ext, data = edited[size] if edited else self.store.file(sid, 'photo_' + size)
                    pictures[key] = ('%s-%s-%s.%s' % (mid, size, hashlib.sha256(data).hexdigest()[:8], ext), ext, data)
            try:
                self.store.approve_member(sid, mid, new, pictures, by, create_only=new_card, seen=old)
            except Taken:
                continue                       # the card changed or another approval took this new id: look again
            if edited:
                self.store.log('picture_edited', id=sid, member=mid, by=by)
            return mid
        raise Refused(409, 'A new card could not be made for these answers. Try again.')

    def newer_words(self, member_id, rec):
        changed, sent = self.store.words_changed(member_id), rec['received']
        return bool(changed) and (changed > sent if len(changed) > 10 else changed >= sent[:10])

    def decide(self, sid, act, body, by):
        """Approve, do not publish, or delete one answer, as the review page always has. Returns (code, reply)."""
        try:
            rec = self.store.get(sid)
        except (KeyError, OSError):
            return 404, {'error': 'No such answer.'}
        if act == 'approve' and rec.get('status') == 'replaced':
            return 409, {'ok': False, 'message': 'Newer answers from the same member replaced these. Review the newest ones instead.'}
        if act == 'approve':
            try:
                ok, msg = self.approve(sid, by=by, member_id=body.get('member_id') or None,
                                       replace_live=body.get('replace_live') is True, images=body.get('images'))
            except Refused as e:
                return e.code, {'ok': False, 'message': e.message}
            return (200 if ok else 500), {'ok': ok, 'message': approved(self, dict(rec, member_id=rec.get('member_id')), (ok, msg))}
        if act == 'reject':
            try:
                self.store.set_status(sid, 'rejected', by=by, reason=decide_reason(body), expect='waiting')
            except Conflict:
                return 409, {'ok': False, 'message': 'These answers were already decided. Refresh the review page to see the newest answers.'}
            stats.form_step(self, None, self.funnel_of(rec), 'not-approved', visitor=False)
            inbox.decided(self, rec, False)
            return 200, {'ok': True, 'message': 'Marked as not published. Nothing changed on the site.'}
        self.store.delete(sid, by=by)
        return 200, {'ok': True, 'message': 'Deleted.'}

    def review_list(self):
        subs = self.store.submissions()
        cards = self.cards()
        edited = {e.get('id') for e in self.store.events() if e.get('event') == 'picture_edited'}
        waiting, named = {}, {c['id']: c['name'] for c in cards}
        for s in subs:
            form = self.forms.get(s['form']) or {}
            s['form_title'] = form.get('title', s['form'])
            s['picture_edited'] = s['id'] in edited
            s['needs_card'] = form.get('target') == 'member' and not s.get('member_id')
            s['shown_name'] = s['values'].get('name') or named.get(s.get('member_id')) or s.get('member_id') or ''
            if s['needs_card'] and s['status'] == 'waiting':
                waiting.setdefault((s['form'], same_name(s['values'].get('name'))), []).append(s['id'])
        for s in subs:
            if s['needs_card'] and s['status'] == 'waiting':
                key = same_name(s['values'].get('name'))
                s['same_name'] = [i for i in waiting[(s['form'], key)] if i != s['id']]
                s['name_matches'] = [c['id'] for c in cards if key and key == same_name(c['name'])]
        return {'submissions': subs, 'cards': cards}

    def rebuild(self, anew=False):
        if not self.build_enabled:
            return True, 'Saved. The site was not rebuilt (building is switched off for this server).'
        with self.build_lock:
            if anew:
                self.builds.unshowable.clear()
            cleanup = lambda: None
            try:
                # the build reads the approved profiles from the store: with the database store, a temporary
                # copy of content/ with the profiles written in; with the folder store, content/ itself
                content, cleanup = self.store.materialize(self.content, drafts=self.preview) if self.store else (self.content, cleanup)
                problems = self.builds.attempt(content, self.preview, self.store.left_out if self.store else ())
            except Exception as e:
                problems = ['%s: %s' % (type(e).__name__, str(e)[:300])]
            finally:
                cleanup()
            return self.builds.finished(problems)

    def build_state(self):
        return self.builds.state()

    def on_site(self, rel):
        return not self.build_enabled or rel in self.allowed_files()


@functools.lru_cache(maxsize=256)
def squeeze(b):
    return gzip.compress(b, 9, mtime=0)


def takes_gzip(accept):
    for part in (accept or '').lower().split(','):
        name, _, more = part.partition(';')
        if name.strip() == 'gzip':
            q = re.fullmatch(r'\s*q\s*=\s*([0-9.]+)\s*', more)
            return not q or q.group(1).strip('0.') != ''
    return False


def saves_data(headers):
    return (headers.get('Save-Data') or '').split(';')[0].strip().lower() == 'on'


class _NoBody:
    """Stands in for the response stream while answering HEAD: headers go out, the body does not."""
    def __init__(self, stream):
        self.stream, self.headers_sent = stream, False

    def write(self, data):
        if not self.headers_sent:
            self.headers_sent = True
            return self.stream.write(data)
        return len(data)

    def flush(self):
        return self.stream.flush()


def make_handler(app):
    class H(http.server.BaseHTTPRequestHandler):
        server_version = 'Altiora'
        sys_version = ''

        def log_message(self, fmt, *args):            # no addresses or links in the log
            sys.stderr.write('%s %s\n' % (self.command, urllib.parse.urlsplit(self.path).path))

        def head(self, code, ctype, length, extra=None):
            if code >= 400:
                stats.http_error(app, self, code)
            self.send_response(code)
            self.send_header('Content-Type', ctype)
            self.send_header('Content-Length', str(length))
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Referrer-Policy', 'no-referrer')
            self.send_header('X-Frame-Options', 'DENY')
            for k, v in (extra or {}).items():
                self.send_header(k, v)
            self.end_headers()

        def do_HEAD(self):
            """The same answer as GET without the body: search engines and link checkers ask for pages this way.
            The API answers only GET and POST."""
            if urllib.parse.urlsplit(self.path).path.startswith('/api/'):
                self.send_response(405)
                self.send_header('Allow', 'GET, POST')
                self.send_header('Content-Length', '0')
                self.end_headers()
                return
            real = self.wfile
            self.wfile = _NoBody(real)
            try:
                self.do_GET()
            finally:
                self.wfile = real

        def json(self, code, data):
            b = json.dumps(data, ensure_ascii=False).encode()
            self.head(code, 'application/json; charset=utf-8', len(b), {'Cache-Control': 'no-store'})
            self.wfile.write(b)

        def token(self):
            a = self.headers.get('Authorization', '')
            return a[7:].strip() if a.startswith('Bearer ') else ''

        def admin_ok(self):
            if app.admin_area_on():
                self.json(410, {'error': RETIRED})
                return False
            if not app.store:
                self.json(503, {'error': 'Review is switched off: the server has no database (DATABASE_URL) or data folder.'})
                return False
            if not app.admin_token:
                self.json(503, {'error': 'Review is switched off: start the server with ADMIN_TOKEN set (24 characters or more).'})
                return False
            given = self.headers.get('X-Admin-Token', '')
            if not hmac.compare_digest(given.encode(), app.admin_token.encode()):
                time.sleep(0.5)
                self.json(401, {'error': 'That review password is not right.'})
                return False
            return True

        def body(self):
            n = int(self.headers.get('Content-Length') or 0)
            big = urllib.parse.urlsplit(self.path).path == '/api/manage/input/preview'
            if n < 0:
                self.close_connection = True
                raise ValueError('no length')
            if n > (MAX_INPUT_BODY if big else MAX_BODY):
                raise ValueError('too large')
            if 'application/json' not in self.headers.get('Content-Type', ''):
                raise ValueError('not json')
            try:
                return json.loads(self.rfile.read(n) or b'null')
            except RecursionError:
                raise ValueError('nested too deep')

        # ---------------------------------------------------- GET
        def do_GET(self):
            path = urllib.parse.urlsplit(self.path).path
            m = re.match(r'^/api/forms/([a-z0-9-]+)$', path)
            if m:
                try:
                    return self.json(*app.get_form(self, m.group(1), self.token()))
                except Exception as e:  # a database that cannot be reached, for example
                    sys.stderr.write('form error: %r\n' % e)
                    return self.json(503, {'error': 'The form cannot be opened just now. Please try again in a few minutes.'})
            if path == '/healthz':
                ok = os.path.exists(os.path.join(app.site, '.altiora-build.json')) and not app.builds.standing_in
                b = b'ok' if ok else b'building'
                self.head(200 if ok else 503, 'text/plain; charset=utf-8', len(b), {'Cache-Control': 'no-store'})
                return self.wfile.write(b)
            if api.handles(path):
                return api.dispatch(app, self, 'GET', path, None)
            if path.startswith('/api/admin/'):
                if not self.admin_ok():
                    return
                return self.admin_get(path)
            if path in ('/admin', '/admin/', '/admin.js') or path.startswith('/admin/'):
                if app.admin_area_on():
                    if path not in ('/admin', '/admin/'):
                        return self.site_file(path)
                    self.send_response(301)
                    self.send_header('Location', '/account/admin/')
                    self.send_header('Content-Length', '0')
                    self.end_headers()
                    return
            if path in ('/admin', '/admin/'):
                if self.command == 'GET':
                    stats.server_event(app, self, 'view', page='/admin/')
                return self.send_bytes(admin_page().encode('utf-8'), 'text/html; charset=utf-8',
                                       {'Content-Security-Policy': "default-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"})
            if path == '/admin.js':
                return self.static_file(os.path.join(HERE, 'altiora', 'admin', 'admin.js'), 'text/javascript; charset=utf-8')
            if path == '/admin/avatar.js':
                return self.static_file(os.path.join(HERE, 'static', 'avatar.js'), 'text/javascript; charset=utf-8')
            if path == '/admin/password.js':
                return self.static_file(os.path.join(HERE, 'static', 'password.js'), 'text/javascript; charset=utf-8')
            if path == '/admin/avatar.css':
                return self.static_file(os.path.join(HERE, 'static', 'avatar.css'), 'text/css; charset=utf-8')
            if path in ADMIN_FONTS:   # the site's own typefaces, so the review page looks like the site
                return self.static_file(os.path.join(HERE, 'src', 'media', 'fonts', path.rsplit('/', 1)[1]), 'font/woff2')
            return self.site_file(path)

        def built(self, code, ctype, b, cache):
            extra, vary = {'Cache-Control': cache}, []
            if ctype.startswith('text/html'):
                vary.append('Save-Data')
                if saves_data(self.headers):
                    b = light(b)
            if ctype.startswith(COMPRESSED):
                vary.append('Accept-Encoding')
                if len(b) > 1000 and takes_gzip(self.headers.get('Accept-Encoding')):
                    b, extra['Content-Encoding'] = squeeze(b), 'gzip'
            if vary:
                extra['Vary'] = ', '.join(vary)
            self.head(code, ctype, len(b), extra)
            self.wfile.write(b)

        def static_file(self, fp, ctype, extra=None):
            with open(fp, 'rb') as f:
                self.send_bytes(f.read(), ctype, extra)

        def send_bytes(self, b, ctype, extra=None):
            self.head(200, ctype, len(b), dict({'Cache-Control': 'no-store'}, **(extra or {})))
            self.wfile.write(b)

        def site_file(self, path):
            rel = urllib.parse.unquote(path).lstrip('/')
            if rel == '' or rel.endswith('/'):
                rel += 'index.html'
            parts = rel.split('/')
            allowed = app.allowed_files()
            ok = rel in allowed or (len(parts) == 2 and parts[0] in ('assets', 'frames') and not parts[1].startswith('.'))
            fp = os.path.join(app.site, *parts)
            if not ok and rel + '/index.html' in allowed:
                self.send_response(301)
                self.send_header('Location', '/' + rel + '/')
                self.send_header('Content-Length', '0')
                self.end_headers()
                return
            if not ok or '..' in parts or not os.path.isfile(fp):
                fp404 = os.path.join(app.site, '404.html')
                b = b'Not found'
                if os.path.exists(fp404):
                    with open(fp404, 'rb') as f:
                        b = f.read()
                return self.built(404, 'text/html; charset=utf-8', b, 'no-cache')
            ctype = mimetypes.guess_type(fp)[0] or 'application/octet-stream'
            if ctype.startswith('text/') or ctype in ('application/javascript', 'application/json'):
                ctype += '; charset=utf-8'
            cache = 'public, max-age=31536000, immutable' if parts[0] == 'assets' else 'no-cache'
            with open(fp, 'rb') as f:
                self.built(200, ctype, f.read(), cache)

        def admin_get(self, path):
            if path == '/api/admin/submissions':
                return self.json(200, app.review_list())
            if path == '/api/admin/invites':
                return self.json(200, {'invites': app.store.list_invites(), 'forms': [
                    {'id': f['id'], 'title': f['title'], 'mode': f['mode'], 'target': f['target'], 'on': bool(app.form_on(f['id']))}
                    for f in app.forms.values()], 'cards': app.cards(),
                    'accounts': getattr(app.store, 'kind', '') == 'database', 'analytics': stats.is_on(app)})
            if path == '/api/admin/stats':
                if not stats.is_on(app):
                    return self.json(200, {'on': False})
                return self.json(200, dict(stats.dashboard(app.store), on=True))
            if path == '/api/admin/stats/csv':
                if not stats.is_on(app):
                    return self.json(404, {'error': 'Statistics are switched off.'})
                b = stats.csv_export(app.store, stats.now_utc().date() - datetime.timedelta(days=365)).encode('utf-8')
                return self.send_bytes(b, 'text/csv; charset=utf-8', {'Content-Disposition': 'attachment; filename="altiora-statistics.csv"'})
            m = re.match(r'^/api/admin/submissions/([0-9a-f-]+)/file/([a-z_]+)$', path)
            if m:
                try:
                    ext, data = app.store.file(m.group(1), m.group(2))
                except (KeyError, OSError):
                    return self.json(404, {'error': 'No such picture.'})
                self.head(200, MIME[ext], len(data), {'Cache-Control': 'no-store'})
                self.wfile.write(data)
                return
            return self.json(404, {'error': 'Not found.'})

        # ---------------------------------------------------- POST
        def do_POST(self):
            path = urllib.parse.urlsplit(self.path).path
            if path == '/api/stats':
                try:
                    stats.collect(app, self)
                except Exception as e:
                    sys.stderr.write('statistics skipped: %s\n' % type(e).__name__)
                self.send_response(204)
                self.send_header('Cache-Control', 'no-store')
                self.end_headers()
                return
            try:
                body = self.body()
            except (ValueError, json.JSONDecodeError) as e:
                if str(e) == 'too large':
                    # the body was not read, so the connection cannot be reused
                    self.close_connection = True
                    return self.json(413, {'error': 'The answers are too large to send. Choose a smaller picture or shorten your text.'})
                return self.json(400, {'error': 'The answers could not be read, or are too large.'})
            if api.handles(path):
                return api.dispatch(app, self, 'POST', path, body)
            m = re.match(r'^/api/forms/([a-z0-9-]+)$', path)
            if m:
                try:
                    return self.json(*app.post_form(self, m.group(1), self.token(), body))
                except Exception as e:  # never show internals to a visitor
                    sys.stderr.write('form error: %r\n' % e)
                    return self.json(500, {'error': 'Something went wrong on our side. Your answers were not saved. Please try again later.'})
            if not path.startswith('/api/admin/') or not self.admin_ok():
                return None if path.startswith('/api/admin/') else self.json(404, {'error': 'Not found.'})
            body = body if isinstance(body, dict) else {}
            if path == '/api/admin/invites':
                form = app.forms.get(body.get('form', ''))
                if not form:
                    return self.json(400, {'error': 'Choose a form.'})
                mid = body.get('member_id') or None
                if form['mode'] == 'link' and mid:
                    return self.json(400, {'error': 'This form has one shared link for everyone, not a link for one member.'})
                if form['mode'] == 'invite' and form['target'] == 'member' and not app.member_profile(mid or ''):
                    return self.json(400, {'error': 'Choose a member from the team list.'})
                days = max(1, min(60, int(body.get('days') or 14)))
                if form['target'] == 'member' and form['mode'] == 'link':
                    app.store.revoke(form_id=form['id'])                   # one live shared link
                elif form['target'] == 'member':
                    app.store.revoke(member_id=mid, form_id=form['id'])   # one live link per member
                token, rec = app.store.create_invite(form['id'], mid, days=days, label=str(body.get('label', ''))[:80],
                                                     max_uses=5 if form['mode'] == 'invite' else 500)
                return self.json(200, {'path': '/forms/%s/#t=%s' % (form['id'], token), 'expires': rec['expires']})
            m = re.match(r'^/api/admin/invites/([0-9a-f]{6,64})/revoke$', path)
            if m:
                return self.json(200, {'revoked': app.store.revoke(ref=m.group(1))})
            m = re.match(r'^/api/admin/submissions/([0-9a-f-]+)/(approve|reject|delete)$', path)
            if m:
                return self.json(*app.decide(m.group(1), m.group(2), body, str(body.get('by', 'admin'))[:40]))
            return self.json(404, {'error': 'Not found.'})

    return H


def stats_daily(app):
    try:
        if app.store and getattr(app.store, 'kind', '') == 'database':
            app.store.purge_contacts(inbox.policy(app)['retention_days'])
    except Exception as e:
        sys.stderr.write('contact request purge failed: %r\n' % type(e).__name__)
    try:
        stats.daily(app)
    except Exception as e:
        sys.stderr.write('statistics roll-up failed: %r\n' % type(e).__name__)


def daily(app):
    stats_daily(app)
    try:
        app.purge()
    except Exception as e:
        sys.stderr.write('purge failed: %r\n' % e)
    hidden = 0
    try:
        hidden = app.sweep_listings()
    except Exception as e:
        sys.stderr.write('listing check failed: %r\n' % e)
    if hidden or not app.build_state()['updating']:
        app.rebuild()


def purge_daily(app):
    stats_daily(app)
    while True:
        time.sleep(24 * 3600)
        daily(app)


def review_state(app):
    if app.admin_area_on():
        return 'admin area at /account/admin/'
    return 'review on at /admin/' if app.admin_token and app.store else 'review off'


def admin_warnings(app):
    """With the admin area on, say so plainly when no admin can open it, and how to get back in."""
    try:
        two_step = AD.two_step_on(app)
        if app.admin_area_on() and not A.usable_admins(app.store.accounts(), two_step):
            return [A.locked_out(two_step)]
    except Exception as e:
        return ['Could not check the admin accounts (%s).' % type(e).__name__]
    return []


class WebServer(http.server.ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 1024


def main(argv=None):
    ap = argparse.ArgumentParser(description='Serve the built Altiora site and its forms.')
    ap.add_argument('--site', default=HERE, help='the built site folder')
    ap.add_argument('--data', default=os.path.expanduser('~/altiora-data'), help='where answers are kept (outside the site folder)')
    ap.add_argument('--content', default=os.path.join(HERE, 'content'))
    ap.add_argument('--host', default='127.0.0.1')
    ap.add_argument('--port', type=int, default=8300)
    ap.add_argument('--preview', action='store_true', help='also open forms whose status is review')
    ap.add_argument('--trust-proxy', action='store_true', help='read the visitor address from X-Forwarded-For (only behind a proxy you run)')
    ap.add_argument('--no-build', action='store_true', help='do not rebuild the site after an approval')
    ap.add_argument('--database-url', default=os.environ.get('DATABASE_URL'),
                    help='keep everything in this PostgreSQL database instead of --data (default: $DATABASE_URL)')
    ap.add_argument('--railway', action='store_true',
                    help='run as on Railway: listen on $PORT on every address, trust only Railway\'s proxy, keep everything '
                         'in $DATABASE_URL, and build the site into a temporary folder before serving it')
    a = ap.parse_args(argv)
    data = a.data
    if a.railway:
        a.host = os.environ.get('HOST', '0.0.0.0')
        a.port = int(os.environ.get('PORT', '8080'))
        a.trust_proxy = True
        a.site = os.environ.get('ALTIORA_SITE_DIR', '/tmp/altiora-site')
        data = None                                # the disk is wiped on every deploy: never keep answers there
        if not a.database_url:
            print('No DATABASE_URL: the site is served, and every form stays closed until a database is linked.')
    if a.database_url:
        data = None
    os.makedirs(a.site, exist_ok=True)
    for attempt in range(6):                       # a database that is still starting gets a minute
        try:
            app = App(a.site, data, a.content, admin_token=os.environ.get('ADMIN_TOKEN'), preview=a.preview,
                      trust_proxy=a.trust_proxy, build=not a.no_build, database_url=a.database_url)
            break
        except SystemExit:
            raise
        except Exception as e:
            if attempt == 5 or not a.database_url:
                raise
            print('The database cannot be reached yet (%s); trying again.' % type(e).__name__)
            time.sleep(10)
    if a.railway:
        if set(os.listdir(app.site)) - {rebuild.STAGE} and not os.path.exists(os.path.join(app.site, rebuild.MANIFEST)):
            raise SystemExit('%s is not empty and was not built by Altiora: not building into it.' % app.site)
        try:
            hidden = app.sweep_listings()
            if hidden:
                print('Hid %d listings whose deadline passed or whose check is overdue.' % hidden)
        except Exception as e:                    # never stop the site from starting over this
            print('The daily listing check could not run (%s).' % type(e).__name__)
        ok, msg = app.rebuild()
        print(msg)
        if not ok and not os.path.exists(os.path.join(app.site, rebuild.MANIFEST)):
            app.builds.stand_in()
            print('Nothing could be built, so the site is shown as it was committed, without members or database listings.')
    if app.store:
        threading.Thread(target=purge_daily, args=(app,), daemon=True).start()
    srv = WebServer((a.host, a.port), make_handler(app))
    where = 'answers kept in the database' if a.database_url else ('answers kept in ' + data if data else 'no database, so forms are closed')
    print('Serving %s on http://%s:%d, %s (%s)' % (app.site, a.host, a.port, where, review_state(app)))
    for line in admin_warnings(app):
        print(line)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
