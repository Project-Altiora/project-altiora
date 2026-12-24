"""Member accounts, self-verified listings, profile editing and the editors' tools: the JSON API.

Needs the database store (DATABASE_URL); without it every address here answers 503 and the rest of the site
works as before. The pages that use this API come later (see docs/BACKEND.md, "Pages still to build").

  Anyone
    GET  /api/profile/<id>/email            a member's email, only if they chose to show it (30 an hour per connection)
    POST /api/report                        report a profile or listing to the editors
  Setup link (Authorization: Bearer <link token>)
    GET  /api/account/setup                 which account the link is for
    POST /api/account/setup                 choose a password (uses the link up)
  Signed in (session cookie)
    POST /api/account/sign-in | sign-out    GET /api/account/me
    POST /api/account/password              POST /api/account/two-step/start | confirm | off
    POST /api/account/profile               POST /api/account/photo
    GET  /api/listings/mine | queue | <id>  POST /api/listings  POST /api/listings/<id>  POST /api/listings/<id>/verify
  Editors and admins (signed in with two-step sign-in on)
    GET  /api/editor/queue                  GET  /api/editor/listings/<id>/history
    POST /api/editor/profiles/<id>/hide | show | restore    POST /api/editor/listings/<id>/hide | archive | restore
         (archive needs {"confirm": "<id>"}; restore brings any earlier version back waiting, never live)
    POST /api/editor/submissions/<id>/approve | reject      POST /api/editor/reports/<id>/close
  Review password (X-Admin-Token), as the rest of /api/admin/
    GET  /api/admin/accounts                POST /api/admin/accounts
    POST /api/admin/accounts/<id>/setup-link | suspend | restore | role | two-step-off
    POST /api/admin/listings/import-files | import-ai
"""
import datetime
import http.cookies
import re
import secrets
import urllib.parse

from . import accounts as A
from . import records as R
from . import safety as S
from . import stats as T
from . import inbox as I
from .images import ImageError
from .store import Conflict
from .util import load_json

COOKIE = '__Host-altiora-session'
ID_RE = re.compile(r'^[a-z0-9][a-z0-9-]{0,60}$')
SLUG_RE = re.compile(r'^[a-z0-9]+(?:-[a-z0-9]+)*$')
EMAIL_REVEALS_PER_HOUR = 30
REPORTS_PER_HOUR = 10
CHECK_DAYS = 90
LINK_REASON = {
    'missing': 'This page opens only from the setup link the team sent you. Open that link again, exactly as it is.',
    'unknown': 'This setup link does not work. Ask the team for a new one.',
    'used': 'This setup link has already been used. Sign in with the password you chose, or ask the team for a new link.',
    'revoked': 'This setup link has been replaced or switched off. Ask the team for a new one.',
    'expired': 'This setup link has expired. Ask the team for a new one.',
}
PREFIXES = ('/api/account/', '/api/listings', '/api/editor/', '/api/profile/', '/api/report', '/api/contact/',
            '/api/admin/accounts', '/api/admin/listings/', '/api/manage/', '/api/drafts')
PROFILE_FIELDS = ('name', 'statement', 'bio', 'activities', 'contact')
HIDEABLE = ('statement', 'bio', 'activities', 'links', 'email', 'photo', 'contact')


class Picture(Exception):
    """A picture to send instead of JSON (an editor looking at a waiting picture)."""
    def __init__(self, ext, data):
        super().__init__(ext)
        self.ext, self.data = ext, data


class Stop(Exception):
    def __init__(self, code, data, cookie=None):
        super().__init__(code)
        self.code, self.data, self.cookie = code, data, cookie


def handles(path):
    return path.startswith(PREFIXES)


class Raw(Exception):
    """A file to send instead of JSON (a CSV download)."""
    def __init__(self, ctype, data, filename):
        super().__init__(filename)
        self.ctype, self.data, self.filename = ctype, data, filename


def today():
    return datetime.date.today()


def dispatch(app, h, method, path, body):
    """Answer one request to this API."""
    try:
        if not app.store or getattr(app.store, 'kind', '') != 'database':
            raise Stop(503, {'error': 'Accounts and member listings need the database (DATABASE_URL).'})
        if path.startswith('/api/admin/'):
            if not h.admin_ok():
                return
            code, data = admin(app, h, method, path, body)
            return h.json(code, data)
        if method == 'POST':
            same_origin(app, h)
        code, data, cookie = route(app, h, method, path, body if isinstance(body, dict) else {})
        return send(h, code, data, cookie)
    except Stop as e:
        return send(h, e.code, e.data, e.cookie)
    except Raw as r:
        h.head(200, r.ctype, len(r.data), {'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="%s"' % r.filename})
        h.wfile.write(r.data)
    except Picture as p:
        h.head(200, {'webp': 'image/webp', 'png': 'image/png', 'jpeg': 'image/jpeg', 'jpg': 'image/jpeg'}[p.ext], len(p.data),
               {'Cache-Control': 'no-store'})
        h.wfile.write(p.data)
    except Exception as e:  # never show internals
        import sys
        sys.stderr.write('api error: %r\n' % e)
        return h.json(500, {'error': 'Something went wrong on our side. Nothing was changed. Please try again later.'})


def send(h, code, data, cookie=None):
    if cookie is None:
        return h.json(code, data)
    import json
    b = json.dumps(data, ensure_ascii=False).encode()
    h.head(code, 'application/json; charset=utf-8', len(b), {'Cache-Control': 'no-store', 'Set-Cookie': cookie})
    h.wfile.write(b)


def same_origin(app, h):
    """Every change must come from a page on this site (a defence against forged requests, besides SameSite)."""
    origin = h.headers.get('Origin', '')
    host = (h.headers.get('X-Forwarded-Host') if app.trust_proxy else None) or h.headers.get('Host', '')
    if not origin or urllib.parse.urlsplit(origin).netloc != host:
        raise Stop(403, {'error': 'This request did not come from the Altiora site, so it was refused.'})


def session_token(h):
    c = http.cookies.SimpleCookie()
    try:
        c.load(h.headers.get('Cookie', ''))
    except http.cookies.CookieError:
        return ''
    return c[COOKIE].value if COOKIE in c else ''


def cookie(token, days=A.SESSION_DAYS):
    if not token:
        return '%s=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict' % COOKIE
    return '%s=%s; Path=/; Max-Age=%d; HttpOnly; Secure; SameSite=Strict' % (COOKIE, token, days * 86400)


def signed_in(app, h, editor=False):
    acc = app.store.session_account(session_token(h))
    if not acc:
        raise Stop(401, {'error': 'Please sign in.'})
    if editor:
        if acc['role'] not in ('editor', 'admin'):
            raise Stop(403, {'error': 'Only editors can do this.'})
        if not acc['totp_on']:
            raise Stop(403, {'error': 'Turn on two-step sign-in first. Editors need it.', 'needs_two_step': True})
    return acc


def by(acc):
    return 'account:%s' % acc['id']


def is_editor(acc):
    return acc['role'] in ('editor', 'admin') and bool(acc['totp_on'])


# ---------------------------------------------------------------------------------------------- members' routes
def route(app, h, method, path, body):
    st = app.store
    m = re.match(r'^/api/profile/([a-z0-9-]+)/email$', path)
    if m and method == 'GET':
        if not app.limits.allow('email:' + app.ip_key(h), EMAIL_REVEALS_PER_HOUR):
            return 429, {'error': 'Too many email addresses asked for from this connection. Try again later.'}, None
        rec = st.get_member(m.group(1)) or {}
        em = (rec.get('contact') or {}).get('email') or {}
        hidden = set(rec.get('hidden_fields') or [])
        if rec.get('status') != 'published' or rec.get('hidden') or 'email' in hidden or not em.get('show'):
            return 404, {'error': 'No email address is shown for this member.'}, None
        T.server_event(app, h, 'email_shown', member=m.group(1))
        return 200, {'email': em['value']}, None
    if path == '/api/report' and method == 'POST':
        return report(app, h, body) + (None,)
    m = re.match(r'^/api/contact/([a-z0-9-]+)$', path)
    if m:
        if not ID_RE.match(m.group(1)):
            return 404, {'error': 'Not found.'}, None
        if method == 'GET':
            return I.contact_form(app, h, m.group(1)) + (None,)
        return I.contact_send(app, h, m.group(1), body) + (None,)
    if path.startswith(('/api/manage/', '/api/drafts')):
        from . import manage
        return manage.route(app, h, method, path, body) + (None,)
    if path.startswith('/api/account/'):
        return account(app, h, method, path, body)
    if path.startswith('/api/listings'):
        return listings(app, h, method, path, body) + (None,)
    if path.startswith('/api/editor/'):
        return editor(app, h, method, path, body) + (None,)
    return 404, {'error': 'Not found.'}, None


def report(app, h, body):
    code, data = report_inner(app, h, body)
    T.form_step(app, h, 'report', 'sent' if code == 200 else 'rejected',
                '' if code == 200 else {429: 'rate', 404: 'not-found'}.get(code, 'fields'))
    return code, data


def report_inner(app, h, body):
    if not app.limits.allow('report:' + app.ip_key(h), REPORTS_PER_HOUR):
        return 429, {'error': 'Too many reports from this connection. Try again later.'}
    kind, target = body.get('kind'), str(body.get('target') or '')
    reason = ' '.join(str(body.get('reason') or '').split())
    if kind == 'profile':
        ok = (app.store.get_member(target) or {}).get('status') == 'published'
    elif kind == 'listing':
        ok = (app.store.get_listing(target) or {}).get('status') == 'published'
    else:
        ok = False
    if not ok:
        return 404, {'error': 'There is nothing published with that name to report.'}
    if not 10 <= len(reason) <= 500:
        return 422, {'error': 'Say what is wrong in 10 to 500 characters.'}
    app.store.add_report(kind, target, reason, app.ip_key(h))
    I.reported(app, kind, target)
    # nothing is hidden automatically, so reports cannot be used to take someone's profile down
    return 200, {'ok': True, 'message': 'Thank you. An editor will look at it.'}


def account(app, h, method, path, body):
    st = app.store
    if path == '/api/account/setup':
        token = h.token()
        acc, why = st.check_account_link(token)
        if not acc:
            T.form_step(app, h, 'setup', 'rejected', 'link-' + why)
            return 403, {'error': LINK_REASON[why], 'reason': why}, None
        if method == 'GET':
            T.form_step(app, h, 'setup', 'opened')
            return 200, {'username': acc['id'], 'has_password': acc['has_password']}, None
        problem = A.password_problem(body.get('password'), acc['id'])
        if problem:
            T.form_step(app, h, 'setup', 'rejected', 'password')
            return 422, {'error': problem, 'fields': {'password': problem}}, None
        if not st.set_password_with_link(token, A.hash_password(body['password'])):
            T.form_step(app, h, 'setup', 'rejected', 'link-used')
            return 403, {'error': LINK_REASON['used'], 'reason': 'used'}, None
        T.form_step(app, h, 'setup', 'accepted')
        return 200, {'ok': True, 'username': acc['id'], 'message': 'Your password is set. Sign in with it now.'}, None

    if path == '/api/account/sign-in' and method == 'POST':
        code, data, ck = sign_in(app, h, body)
        if code == 200:
            T.form_step(app, h, 'sign-in', 'signed-in')
        else:
            T.form_step(app, h, 'sign-in', 'rejected', data.pop('_why', 'error'))
        return code, data, ck

    acc = signed_in(app, h)
    if path == '/api/account/sign-out' and method == 'POST':
        st.end_session(session_token(h))
        return 200, {'ok': True}, cookie('')
    if path == '/api/account/me' and method == 'GET':
        waiting = [s for s in st.submissions('member-profile', 'waiting') if s.get('member_id') == acc['member_id']]
        prof = st.get_member(acc['member_id'])
        return 200, {'account': A.public_account(acc), 'profile': prof,
                     'waiting_for_review': bool(waiting), 'unread': st.unread(acc['id']),
                     'contact': {'on': I.contact_on(app),
                                 'requests': ((prof or {}).get('contact') or {}).get('requests') is True,
                                 'consent': st.contact_consented(acc['id'])},
                     'needs_two_step': acc['role'] in A.TWO_STEP_REQUIRED and not acc['totp_on']}, None
    if path == '/api/account/inbox' and method == 'GET':
        return 200, inbox_items(app, acc), None
    if path == '/api/account/inbox/read' and method == 'POST':
        ids = body.get('ids')
        if body.get('all') is True:
            ids = None
        elif not isinstance(ids, list) or not all(isinstance(i, int) for i in ids):
            return 422, {'error': 'Send the ids to mark as read, or all.'}, None
        st.mark_read(acc['id'], ids)
        return 200, {'ok': True, 'unread': st.unread(acc['id'])}, None
    if path == '/api/account/contact-settings' and method == 'POST':
        return contact_settings(app, acc, body) + (None,)
    m = re.match(r'^/api/account/contacts/([0-9]{1,12})/(reply-email|report|delete)$', path)
    if m:
        return own_contact(app, h, acc, int(m.group(1)), m.group(2), method) + (None,)
    if path == '/api/account/stats' and method == 'GET':
        if not T.is_on(app):
            return 200, {'on': False}, None
        return 200, dict(T.member_numbers(st, acc['member_id'], acc['id']), on=True), None
    if method != 'POST':
        return 404, {'error': 'Not found.'}, None
    if path == '/api/account/password':
        if not own_password(app, h, acc, body.get('current')):
            return 403, {'error': 'Your current password is not right.'}, None
        problem = A.password_problem(body.get('new'), acc['id'])
        if problem:
            return 422, {'error': problem, 'fields': {'new': problem}}, None
        st.change_password(acc['id'], A.hash_password(body['new']), keep_session=session_token(h))
        return 200, {'ok': True, 'message': 'Password changed. You were signed out everywhere else.'}, None
    if path == '/api/account/two-step/start':
        if acc['totp_on']:
            return 409, {'error': 'Two-step sign-in is already on.'}, None
        secret = A.new_totp_secret()
        st.set_totp(acc['id'], secret, False)
        return 200, {'secret': secret, 'uri': A.otpauth_uri(secret, acc['id'])}, None
    if path == '/api/account/two-step/confirm':
        if acc['totp_on'] or not acc['totp_secret']:
            return 409, {'error': 'Start two-step sign-in first.'}, None
        step = A.totp_match(acc['totp_secret'], body.get('code'))
        if step is None or not st.use_totp_step(acc['id'], step):
            return 422, {'error': 'That code is not right. Type the six digits your app shows now.'}, None
        st.set_totp(acc['id'], acc['totp_secret'], True)
        st.use_totp_step(acc['id'], step)
        return 200, {'ok': True, 'message': 'Two-step sign-in is on.'}, None
    if path == '/api/account/two-step/off':
        if acc['role'] in A.TWO_STEP_REQUIRED:
            return 403, {'error': 'Editors and admins must keep two-step sign-in on.'}, None
        if not own_password(app, h, acc, body.get('password')):
            return 403, {'error': 'Your password is not right.'}, None
        st.set_totp(acc['id'], None, False)
        return 200, {'ok': True}, None
    if path == '/api/account/profile':
        code, data = edit_profile(app, acc, body)
        T.form_step(app, h, 'profile-edit', ('live' if data.get('live') else 'waiting') if code == 200 else 'rejected',
                    ('' if data.get('live') else 'flagged') if code == 200 else ('consent' if 'consent' in (data.get('fields') or {}) else 'fields'))
        return code, data, None
    if path == '/api/account/photo':
        code, data = send_photo(app, acc, body)
        T.form_step(app, h, 'picture', 'waiting' if code == 200 else 'rejected', '' if code == 200 else 'image')
        return code, data, None
    return 404, {'error': 'Not found.'}, None


def inbox_items(app, acc):
    st = app.store
    items = st.inbox(acc['id'])
    for it in items:
        if it['kind'] == 'contact_request':
            c = st.contact(it['ref']) if it['ref'].isdigit() else None
            if c and c['member_id'] == acc['member_id'] and c['status'] == 'delivered':
                it['contact'] = {'id': c['id'], 'name': c['sender_name'], 'message': c['message'], 'sent': c['created']}
            else:
                it['contact'] = None
    return {'unread': st.unread(acc['id']), 'items': items}


def contact_settings(app, acc, body):
    st = app.store
    if not I.contact_on(app):
        return 404, {'error': 'Contact requests are switched off on this site.'}
    want = body.get('requests') is True
    if want and body.get('consent') is not True:
        return 422, {'error': 'Tick the box to consent before you switch contact requests on.',
                     'fields': {'consent': 'Please tick this box to consent.'}}
    mid = acc['member_id']
    old = st.get_member(mid)
    if not old or old.get('status') != 'published':
        return 409, {'error': 'Your profile must be on the team page first.'}
    contact = dict(old.get('contact') or {}, requests=want)
    st.put_member(mid, dict(old, contact=contact), {}, by=by(acc), action='contact-requests-' + ('on' if want else 'off'))
    st.set_contact_consent(acc['id'], want)
    ok, msg = app.rebuild()
    return 200, {'ok': True, 'requests': want,
                 'message': ('Visitors can now ask to contact you.' if want else 'Contact requests are off.') if ok else msg}


def own_contact(app, h, acc, rid, act, method):
    st = app.store
    c = st.contact(rid)
    if not c or c['member_id'] != acc['member_id'] or c['status'] != 'delivered':
        return 404, {'error': 'No such request.'}
    if act == 'reply-email' and method == 'GET':
        return 200, {'email': st.contact_reply_email(rid, acc['member_id'])}
    if method != 'POST':
        return 404, {'error': 'Not found.'}
    if act == 'report':
        st.set_contact_status(rid, 'reported', by(acc), expect=('delivered',))
        st.add_report('contact', str(rid), 'Reported by the member who received it.', app.ip_key(h))
        I.queue(app, 'A contact request was reported.')
        return 200, {'ok': True, 'message': 'Thank you. An editor will look at it. You do not need to reply.'}
    st.delete_contact(rid, acc['member_id'])
    return 200, {'ok': True, 'message': 'Deleted.'}


def own_password(app, h, acc, password):
    """Whether someone already signed in typed their own password. Wrong tries are limited as on the sign-in page, so
    a session left open on a shared computer cannot be used to guess it. Counted apart from signing in."""
    # nobody can use this name up from the sign-in page, which reads every username in small letters
    st, name = app.store, 'PASSWORD-CHECK:' + acc['id']
    refused, attempt = st.start_sign_in(name, app.ip_key(h))
    if refused:
        raise Stop(429, {'error': 'Too many wrong passwords. Wait 15 minutes, then try again.' if refused == 'locked' else
                         'Too many tries from this connection. Try again in an hour.'})
    ok = A.verify_password(password, acc['password_hash'])
    st.finish_sign_in(attempt, acc['id'], ok, event='password-check')
    return ok


def sign_in(app, h, body):
    st = app.store
    username = str(body.get('username') or '').strip().lower()[:61]
    ip = app.ip_key(h)
    refused, attempt = st.start_sign_in(username, ip)
    if refused == 'locked':
        return 429, {'error': 'Too many wrong passwords for this account. Wait 15 minutes, then try again.', '_why': 'locked'}, None
    if refused:
        return 429, {'error': 'Too many sign-in tries from this connection. Try again in an hour.', '_why': 'rate'}, None
    acc = st.get_account(username) if ID_RE.match(username) else None
    ok = A.verify_password(body.get('password'), acc['password_hash'] if acc else None)
    if not ok or acc['status'] != 'active':
        st.finish_sign_in(attempt, username, False)
        # one message for every reason, so it does not tell which usernames exist or are suspended
        return 401, {'error': 'That username and password do not match.', '_why': 'wrong'}, None
    if acc['totp_on']:
        code = body.get('code')
        if not code:
            st.finish_sign_in(attempt, username, None)
            return 401, {'error': 'Type the six-digit code from your authenticator app.', 'needs_code': True, '_why': 'needs-code'}, None
        step = A.totp_match(acc['totp_secret'], code)
        if step is None or not st.use_totp_step(acc['id'], step):
            st.finish_sign_in(attempt, username, False)
            return 401, {'error': 'That code is not right. Type the six digits your app shows now.', 'needs_code': True, '_why': 'wrong-code'}, None
    st.finish_sign_in(attempt, username, True)
    token = secrets.token_urlsafe(32)
    st.create_session(acc['id'], token)
    return 200, {'ok': True, 'account': A.public_account(acc),
                 'needs_two_step': acc['role'] in A.TWO_STEP_REQUIRED and not acc['totp_on']}, cookie(token)


# ---------------------------------------------------------------------------------------------- profiles
def edit_profile(app, acc, body):
    st = app.store
    clean, errors, flags = S.clean_profile(body.get('values'))
    if errors:
        return 422, {'error': 'Some answers need a change.', 'fields': errors}
    mid = acc['member_id']
    old = st.get_member(mid) or {}
    if not old.get('consent_recorded_on') and body.get('consent') is not True:
        return 422, {'error': 'Tick the box to agree that your profile can appear on the site. If you are under 18, '
                              'a parent or guardian agrees too.', 'fields': {'consent': 'Please tick this box.'}}
    if 'contact' in clean and ((old.get('contact') or {}).get('requests') is True):
        clean['contact'] = dict(clean['contact'], requests=True)
    if flags:
        # saved, but an editor looks before it goes live; the live profile stays as it is meanwhile
        keep_files = pending_files(st, mid)
        st.add_submission('member-profile', dict(clean, consent=True), keep_files, member_id=mid)
        st.log('profile-flagged', member=mid, account=acc['id'], reasons=len(flags))
        I.queue(app, 'A profile change waits for an editor.')
        return 200, {'ok': True, 'live': False,
                     'message': 'Saved. An editor will check it before it appears, because: %s.' % '; '.join(flags)}
    base = app.member_profile(mid) or {}
    new = {k: v for k, v in old.items() if k not in ('photo', 'photo_small')}
    new.update(clean)
    new.update({'id': mid, 'status': 'published', 'approved_on': datetime.date.today().isoformat(),
                'approved_by': by(acc), 'edited_by_member': True})
    if not new.get('consent_recorded_on'):
        new['consent_recorded_on'] = datetime.date.today().isoformat()
    if not old and not base:
        return 404, {'error': 'Your profile card could not be found. Ask the team.'}
    st.put_member(mid, new, {}, by=by(acc), action='member-edit')
    ok, msg = app.rebuild()
    if ok:
        shown = any(p['id'] == mid for p in app.team()[0])
        msg = 'Saved. Your profile is updated on the site.' if shown else 'Saved. Your profile is not on the team page now. Ask an admin to add it.'
    return 200, {'ok': True, 'live': True, 'message': msg}


def pending_files(st, mid):
    """Pictures still waiting for this member, carried into a newer waiting answer so they are not lost."""
    for s in st.submissions('member-profile', 'waiting'):
        if s.get('member_id') == mid and {'photo_full', 'photo_small'} <= set(s['files']):
            return {n: st.file(s['id'], n) for n in ('photo_full', 'photo_small')}
    return {}


def send_photo(app, acc, body):
    from .server import clean_photo
    st = app.store
    try:
        pics = clean_photo(body if isinstance(body, dict) else {})
    except (ImageError, ValueError) as e:
        return 422, {'error': 'The picture could not be used: %s.' % (str(e) if isinstance(e, ImageError) else 'it arrived damaged')}
    mid = acc['member_id']
    values = {}
    for s in st.submissions('member-profile', 'waiting'):
        if s.get('member_id') == mid:
            values = {k: v for k, v in s['values'].items()}     # a text edit still waiting stays with the picture
            break
    if not values:
        cur = st.get_member(mid) or {}
        values = {k: cur[k] for k in ('name', 'statement', 'bio', 'activities', 'contact') if k in cur}
    values['consent'] = True
    st.add_submission('member-profile', values, {'photo_full': pics['full'], 'photo_small': pics['small']}, member_id=mid)
    I.queue(app, 'A new picture waits for an editor.')
    return 200, {'ok': True, 'live': False, 'message': 'Thank you. An editor will check your new picture before it appears.'}


# ---------------------------------------------------------------------------------------------- listings
def countries(app):
    import os
    return {c['code']: c for c in load_json(os.path.join(app.content, 'countries.json'))['countries']}


def prepare(record, acc, verify):
    """The record as it will be saved: verified today by this account, or waiting for a member to verify it."""
    if not isinstance(record, dict):
        raise Stop(422, {'error': 'Send the listing as a record.'})
    rec = {k: v for k, v in record.items() if not k.startswith('_')}
    checks = dict(rec.get('checks') or {})
    t = today()
    checks.setdefault('research_checked_on', t.isoformat())
    checks.setdefault('research_method', 'Added by a team member.')
    if verify:
        checks['human_checked_on'] = t.isoformat()
        checks['human_checked_by'] = acc['id']
        nxt = R.parse_date(checks.get('next_check_by'))
        if not nxt or nxt <= t or nxt > t + datetime.timedelta(days=CHECK_DAYS):
            checks['next_check_by'] = (t + datetime.timedelta(days=CHECK_DAYS)).isoformat()
        rec['status'] = 'published'
    else:
        checks['human_checked_on'] = None
        checks['human_checked_by'] = None
        rec['status'] = 'review'
    rec['checks'] = checks
    rec.setdefault('editor_notes', '')
    return rec


def check_listing(app, rec):
    problems = R.validate_opportunity(rec, countries(app))
    if problems:
        raise Stop(422, {'error': 'The listing needs a change before it can be saved.', 'problems': problems})
    if rec['status'] == 'published':
        d = R.derive(rec, today())
        if d['status'] == 'closed':
            raise Stop(422, {'error': 'The deadline has passed, so it cannot be published.', 'problems': ['deadline passed']})


def confirmed(body, verify):
    if verify and body.get('confirm') is not True:
        raise Stop(422, {'error': 'Tick the box to confirm you opened the provider\'s own page today and it says what this listing says.'})


def publish_or_hold(app, lid, rec, acc, origin, action, **kw):
    """Save; a verified listing that a safety check flags waits for an editor instead of going live."""
    note = ''
    if rec['status'] == 'published':
        flags = S.listing_flags(rec)
        if flags:
            rec = dict(rec, status='review', checks=dict(rec['checks'], human_checked_on=None, human_checked_by=None))
            note = 'Waits for an editor: ' + '; '.join(flags)
    saved = app.store.put_listing(lid, rec, origin, by(acc), action, note=note, **kw)
    if saved is None:
        return None, note
    if note:
        I.queue(app, 'A listing waits for an editor.')
    if saved['status'] == 'published' or action != 'added':
        app.rebuild()
    return saved, note


def listings(app, h, method, path, body):
    acc = signed_in(app, h)
    if method != 'POST':
        return listings_inner(app, h, acc, method, path, body)
    verifying = path.endswith('/verify')
    try:
        code, data = listings_inner(app, h, acc, method, path, body)
    except Stop as e:
        T.form_step(app, h, 'listing', 'rejected', 'problems' if e.data.get('problems') else 'fields')
        raise
    if code == 200:
        st = data['listing']['status']
        T.form_step(app, h, 'listing', 'verified' if verifying and st == 'published' else
                    ('published' if st == 'published' else 'waiting'), 'flagged' if 'editor' in data.get('message', '') else '')
    else:
        T.form_step(app, h, 'listing', 'rejected', {409: 'conflict', 403: 'off', 404: 'not-found'}.get(code, 'fields'))
    return code, data


def listings_inner(app, h, acc, method, path, body):
    st = app.store
    if method == 'GET':
        if path == '/api/listings/mine':
            return 200, {'listings': st.listings(added_by=by(acc))}
        if path == '/api/listings/queue':
            return 200, {'listings': st.listings(status='review')}
        m = re.match(r'^/api/listings/([a-z0-9-]+)$', path)
        if m:
            got = st.get_listing(m.group(1))
            if got and got['status'] == 'archived' and got['added_by'] != by(acc) and not is_editor(acc):
                got = None
            return (200, {'listing': got}) if got else (404, {'error': 'No such listing.'})
        return 404, {'error': 'Not found.'}
    if path == '/api/listings':
        verify = body.get('verify') is True
        confirmed(body, verify)
        rec = prepare(body.get('record'), acc, verify)
        lid = rec.get('id')
        if not isinstance(lid, str) or not SLUG_RE.match(lid):
            return 422, {'error': 'Give the listing an id: lower-case words joined by hyphens.'}
        check_listing(app, rec)
        saved, note = publish_or_hold(app, lid, rec, acc, 'member', 'added', create_only=True)
        if saved is None:
            return 409, {'error': 'There is already a listing with this id. Choose another, or edit that one.'}
        return 200, {'ok': True, 'listing': saved, 'message': note or ('Published.' if saved['status'] == 'published'
                                                                        else 'Saved. It goes live once a member verifies it.')}
    m = re.match(r'^/api/listings/([a-z0-9-]+)(/verify)?$', path)
    if not m:
        return 404, {'error': 'Not found.'}
    lid, verifying = m.group(1), bool(m.group(2))
    cur = st.get_listing(lid)
    if not cur:
        return 404, {'error': 'No such listing.'}
    if cur['status'] == 'archived':
        return 409, {'error': 'This listing was archived by an editor.'}
    version = body.get('version')
    if not isinstance(version, int):
        return 422, {'error': 'Send the version of the listing you started from.'}
    if verifying:
        confirmed(body, True)
        rec = prepare(cur['record'], acc, True)
        action = 'verified'
    else:
        if cur['added_by'] != by(acc) and not is_editor(acc):
            return 403, {'error': 'Only the member who added this listing, or an editor, can change it. You can verify it.'}
        verify = body.get('verify') is True
        confirmed(body, verify)
        rec = prepare(dict(body.get('record') or {}, id=lid), acc, verify)
        action = 'edited'
    check_listing(app, rec)
    saved, note = publish_or_hold(app, lid, rec, acc, cur['origin'], action, expect_version=version)
    if saved is None:
        return 409, {'error': 'Someone changed this listing while you were working on it. Reload it and try again.'}
    return 200, {'ok': True, 'listing': saved, 'message': note or ('Published.' if saved['status'] == 'published' else
                                                                    'Saved. It goes live once a member verifies it.')}


def sweep_listings(store, when=None, notify=False):
    """Hide published listings whose deadline has passed or whose 90-day check is overdue. They go back to
    review with a note, so their owner (or any member) can check and verify them again. Returns how many."""
    t = when or today()
    n = 0
    for row in store.listings(status='published'):
        rec = row['record']
        nxt = R.parse_date((rec.get('checks') or {}).get('next_check_by'))
        why = None
        if R.derive(rec, t)['status'] == 'closed':
            why = 'The deadline passed. Check whether it opens again, then update and verify it.'
        elif nxt and nxt < t:
            why = 'The 90-day check is overdue. Open the provider\'s page, then verify it again.'
        if why:
            rec = dict(rec, status='review')
            if store.put_listing(row['id'], rec, row['origin'], 'daily check', 'hidden-by-check', note=why,
                                 expect_version=row['version']):
                n += 1
                if notify:
                    I.recheck(store, row['id'], row.get('added_by') or '', why)
    return n


# ---------------------------------------------------------------------------------------------- editors
def editor(app, h, method, path, body):
    st = app.store
    acc = signed_in(app, h, editor=True)
    if path == '/api/editor/queue' and method == 'GET':
        waiting = [s for s in st.submissions('member-profile', 'waiting') if s.get('member_id')]
        for s in waiting:
            s['current'] = st.get_member(s['member_id']) or {}
        from .manage import waiting_by_urgency
        archived = sorted(st.listings(status='archived'), key=lambda x: x['updated'], reverse=True)
        return 200, {'reports': st.reports('open'), 'profiles_waiting': waiting,
                     'listings_waiting': waiting_by_urgency(app), 'listings_archived': archived, 'cards': app.cards(),
                     'contacts': st.contacts(statuses=('screening', 'reported')) if I.contact_on(app) else None}
    m = re.match(r'^/api/editor/contacts/([0-9]{1,12})/(release|drop)$', path)
    if m and method == 'POST':
        rid, act = int(m.group(1)), m.group(2)
        if act == 'release':
            ok = I.release(app, rid, by(acc))
        else:
            ok = st.set_contact_status(rid, 'dropped', by(acc), expect=('screening', 'reported'))
        if ok:
            T.form_step(app, None, 'contact', 'approved' if act == 'release' else 'not-approved', visitor=False)
        return (200, {'ok': True, 'message': 'Passed on to the member.' if act == 'release' else 'Not passed on. It will be deleted.'}) \
            if ok else (409, {'error': 'This request was already decided.'})
    m = re.match(r'^/api/editor/submissions/([0-9a-f-]+)/file/(photo_full|photo_small)$', path)
    if m and method == 'GET':
        try:
            rec = st.get(m.group(1))
            if not rec.get('member_id'):
                raise KeyError
            ext, data = st.file(m.group(1), m.group(2))
        except (KeyError, OSError):
            return 404, {'error': 'No such picture.'}
        raise Picture(ext, data)
    m = re.match(r'^/api/editor/profiles/([a-z0-9-]+)/history$', path)
    if m and method == 'GET':
        return 200, {'current': st.get_member(m.group(1)), 'history': st.member_history(m.group(1))[:20]}
    m = re.match(r'^/api/editor/listings/([a-z0-9-]+)/history$', path)
    if m and method == 'GET':
        cur = st.get_listing(m.group(1))
        if not cur:
            return 404, {'error': 'No such listing.'}
        return 200, {'current': cur, 'history': st.listing_history(m.group(1))}
    if method != 'POST':
        return 404, {'error': 'Not found.'}
    m = re.match(r'^/api/editor/profiles/([a-z0-9-]+)/(hide|show|restore)$', path)
    if m:
        mid, act = m.groups()
        rec = st.get_member(mid)
        if not rec:
            return 404, {'error': 'No such profile.'}
        new = dict(rec)
        field = body.get('field')
        if act == 'restore':
            hist = {x['id']: x for x in st.member_history(mid)}.get(body.get('history_id'))
            if not hist:
                return 404, {'error': 'No such earlier version.'}
            # the words come back; the current picture stays (earlier pictures are not kept)
            new = {k: v for k, v in hist['record'].items() if k not in ('photo', 'photo_small')}
            for k in ('photo', 'photo_small'):
                if rec.get(k):
                    new[k] = rec[k]
        elif field is None:
            new['hidden'] = act == 'hide'
        elif field in HIDEABLE:
            hidden = set(new.get('hidden_fields') or [])
            hidden.add(field) if act == 'hide' else hidden.discard(field)
            new['hidden_fields'] = sorted(hidden)
            if field == 'photo':
                new['hidden_fields'] += ['photo_small'] if act == 'hide' else []
        else:
            return 422, {'error': 'Choose a field to hide: %s.' % ', '.join(HIDEABLE)}
        st.put_member(mid, new, {}, by=by(acc), action='editor-' + act)
        ok, msg = app.rebuild()
        return 200, {'ok': True, 'message': 'Done. The site was updated.' if ok else msg}
    m = re.match(r'^/api/editor/listings/([a-z0-9-]+)/(hide|archive|restore)$', path)
    if m:
        lid, act = m.groups()
        cur = st.get_listing(lid)
        if not cur:
            return 404, {'error': 'No such listing.'}
        detail = None
        if act == 'restore':
            hid = body.get('history_id')
            if not isinstance(hid, int) or isinstance(hid, bool) or not 0 < hid < 2 ** 63:
                return 422, {'error': 'Choose the earlier version to bring back.'}
            old = st.listing_version(lid, hid)
            if not old:
                return 404, {'error': 'No such earlier version.'}
            rec = prepare(old['record'], acc, False)
            try:
                check_listing(app, rec)
            except Stop as e:
                return 422, dict(e.data, error='This version does not pass the checks every listing must pass, so it was not '
                                               'brought back. Choose another version.')
            note = 'Version %d brought back by an editor. It goes live once a member verifies it.' % old['version']
            detail = {'restored_version': old['version']}
        else:
            if act == 'archive' and body.get('confirm') != lid:
                return 422, {'error': 'Confirm the archive first. The confirmation must name this listing.'}
            rec = dict(cur['record'], status='review' if act == 'hide' else 'archived')
            note = str(body.get('reason') or ('Hidden by an editor.' if act == 'hide' else 'Archived by an editor.'))[:300]
        st.put_listing(lid, rec, cur['origin'], by(acc), 'editor-' + act, note=note, detail=detail)
        ok, msg = app.rebuild()
        return 200, {'ok': True, 'message': 'Done. The site was updated.' if ok else msg}
    m = re.match(r'^/api/editor/submissions/([0-9a-f-]+)/(approve|reject)$', path)
    if m:
        sid, act = m.groups()
        try:
            rec = st.get(sid)
        except KeyError:
            return 404, {'error': 'No such answer.'}
        if not rec.get('member_id'):
            return 409, {'error': 'Answers from the shared link are decided in the admin area (Waiting answers), where a card is chosen.'
                         if _admin_area(app) else 'Answers from the shared link are reviewed on the review page, where a card is chosen.'}
        if act == 'reject':
            try:
                st.set_status(sid, 'rejected', by=by(acc), expect='waiting')
            except Conflict:
                return 409, {'error': 'These answers were already decided.'}
            T.form_step(app, None, app.funnel_of(rec), 'not-approved', visitor=False)
            I.decided(app, rec, False)
            return 200, {'ok': True, 'message': 'Not published. The live profile is unchanged.'}
        from .server import Refused
        try:
            ok, msg = app.approve(sid, by=by(acc))
        except Refused as e:
            return e.code, {'error': e.message}
        return (200 if ok else 500), {'ok': ok, 'message': msg}
    m = re.match(r'^/api/editor/reports/([0-9]+)/close$', path)
    if m:
        return (200, {'ok': True}) if st.close_report(int(m.group(1)), by(acc)) else (404, {'error': 'No open report with that number.'})
    return 404, {'error': 'Not found.'}


# ---------------------------------------------------------------------------------------------- review password
def _admin_area(app):
    from .manage import admin_area_on
    return admin_area_on(app)


def admin(app, h, method, path, body):
    body = body if isinstance(body, dict) else {}
    who = 'review password'
    if path == '/api/admin/accounts':
        if method == 'GET':
            return 200, {'accounts': [A.public_account(a) for a in app.store.accounts()], 'cards': app.cards()}
        return account_create(app, body, who)
    m = re.match(r'^/api/admin/accounts/([a-z0-9-]+)/(setup-link|suspend|restore|role|two-step-off)$', path)
    if m and method == 'POST':
        return account_action(app, m.group(1), m.group(2), body, who)
    if path == '/api/admin/listings/import-files' and method == 'POST':
        return 200, import_files(app)
    if path == '/api/admin/listings/import-ai' and method == 'POST':
        return 200, import_ai(app, body.get('records'), by=who)
    return 404, {'error': 'Not found.'}


def account_create(app, body, who):
    mid = str(body.get('member_id') or '')
    role = body.get('role') or 'member'
    if role not in A.ROLES:
        return 422, {'error': 'Role must be member, editor or admin.'}
    if not ID_RE.match(mid) or not any(c['id'] == mid for c in app.cards()):
        return 422, {'error': 'Choose a member card from the team list.'}
    try:
        app.store.create_account(mid, role, by=who)
    except ValueError as e:
        return 409, {'error': str(e)}
    return 200, setup_link(app.store, mid, who)


def account_action(app, aid, act, body, who):
    st = app.store
    if not st.get_account(aid):
        return 404, {'error': 'No such account.'}
    if act == 'setup-link':
        return 200, setup_link(st, aid, who)
    if act == 'suspend':
        st.suspend(aid, str(body.get('reason') or '')[:200], by=who)
        return 200, {'ok': True, 'message': 'Suspended. They were signed out everywhere.'}
    if act == 'restore':
        st.unsuspend(aid, by=who)
        return 200, {'ok': True, 'message': 'Restored. Make them a new setup link if they need one.'}
    if act == 'role':
        if body.get('role') not in A.ROLES:
            return 422, {'error': 'Role must be member, editor or admin.'}
        st.set_role(aid, body['role'], by=who)
        return 200, {'ok': True, 'message': 'Role changed to %s.' % body['role']}
    st.set_totp(aid, None, False)
    st.end_sessions(aid)
    return 200, {'ok': True, 'message': 'Two-step sign-in is off for this account. They must turn it on again.'}


def setup_link(st, account_id, who):
    token = secrets.token_urlsafe(32)
    expires = st.account_link(account_id, token, by=who)
    # shown once and never stored; send it to the member privately
    return {'ok': True, 'account': account_id, 'path': '/account/setup/#t=%s' % token, 'expires': expires}


def import_files(app, content=None):
    """Copy every listing file into the database once, exactly as it is. Files already imported are left alone."""
    import os
    folder = os.path.join(content or app.content, 'opportunities')
    done, skipped = [], []
    for rec in R.load_dir(folder):
        rec.pop('_file', None)
        if app.store.put_listing(rec['id'], rec, 'file', 'import from content/opportunities', 'imported', create_only=True):
            done.append(rec['id'])
        else:
            skipped.append(rec['id'])
    return {'imported': done, 'already_there': skipped}


def known_pages(app):
    pages = {}
    for x in app.store.listings():
        for k in ('apply_url', 'source_url'):
            if x['record'].get(k):
                pages.setdefault(x['record'][k].rstrip('/').lower(), x['id'])
    return pages


def plan_import(app, records, note, method_needed='checks.research_method must say how the AI read the source'):
    """Each record checked as the AI import checks it: waiting, never published, any human check removed, a possible
    copy of a listing already there (or earlier in the same batch) marked. Returns ([(id, record, note)], {id: problems})."""
    pages = known_pages(app)
    plan, refused = [], {}
    cmap = countries(app)
    for n, rec in enumerate(records):
        if not isinstance(rec, dict) or not isinstance(rec.get('id'), str):
            refused[str(n)] = ['not a record with an id']
            continue
        rec = {k: v for k, v in rec.items() if not k.startswith('_')}
        checks = dict(rec.get('checks') or {})
        if not str(checks.get('research_method') or '').strip():
            refused[rec['id']] = [method_needed]
            continue
        checks.update(human_checked_on=None, human_checked_by=None)
        rec.update(status='review', checks=checks)
        rec.setdefault('editor_notes', '')
        problems = R.validate_opportunity(rec, cmap)
        if problems:
            refused[rec['id']] = problems
            continue
        urls = [str(rec.get(k) or '').rstrip('/').lower() for k in ('apply_url', 'source_url')]
        dup = next((pages[u] for u in urls if u in pages), None)
        row_note = note + (' Possible copy of %s.' % dup if dup else '')
        for u in urls:
            if u:
                pages.setdefault(u, rec['id'])
        plan.append((rec['id'], rec, row_note))
    return plan, refused


def import_ai(app, records, by='import'):
    """Drafts an AI made from the shared doc. Each is checked like any listing and saved for review: an AI never
    publishes. A draft whose apply or source page matches a listing already there is marked as a possible copy."""
    if not isinstance(records, list) or not records:
        return {'error': 'Send records: a list of listings.'}
    plan, refused = plan_import(app, records, 'Imported by AI from the shared doc. A member must open the source page and verify it.')
    out = {'saved': [], 'refused': refused}
    for lid, rec, note in plan:
        if app.store.put_listing(lid, rec, 'ai-import', by, 'imported', note=note, create_only=True):
            out['saved'].append(lid)
        else:
            out['refused'][lid] = ['a listing with this id already exists']
    return out
