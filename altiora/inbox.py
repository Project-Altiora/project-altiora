import os
import re

from . import forms as F
from . import safety as S
from . import stats as T
from .util import load_json

POLICY = {'screening': 'editors-first', 'adults_only': True, 'per_connection_hour': 3, 'per_member_day': 10,
          'retention_days': 90, 'min_seconds': 8}
LINK_IN_TEXT = re.compile(r'https?://|www\.|\b[a-z0-9-]+\.(com|org|net|io|me|ly|gg|app|link)\b', re.I)


def module(app):
    try:
        mods = load_json(os.path.join(app.content, 'modules.json'))['modules']
    except (OSError, ValueError, KeyError):
        return {}
    return next((m for m in mods if m.get('id') == 'contact-requests'), {})


def policy(app):
    p = dict(POLICY)
    p.update((module(app).get('policy') or {}))
    return p


def inbox_on(app):
    return bool(app.store and getattr(app.store, 'kind', '') == 'database' and T.manifest_get(app.site, 'inbox'))


def contact_on(app):
    return inbox_on(app) and T.manifest_get(app.site, 'contact_requests')


def owner_account(app, kind, target):
    st = app.store
    if kind == 'profile':
        return st.account_for_member(target)
    if kind == 'listing':
        rec = st.get_listing(target) or {}
        by = rec.get('added_by') or ''
        return by.split(':', 1)[1] if by.startswith('account:') else None
    return None


def safe(fn, *a, **k):
    try:
        return fn(*a, **k)
    except Exception as e:
        import sys
        sys.stderr.write('notification skipped: %s\n' % type(e).__name__)
        return None


def decided(app, rec, approved):
    mid = rec.get('member_id')
    if not mid or not inbox_on(app):
        return
    picture = 'photo_full' in (rec.get('files') or {})
    kind = ('picture_' if picture else 'profile_') + ('approved' if approved else 'rejected')
    safe(lambda: app.store.notify(app.store.account_for_member(mid), kind))


def recheck(store, listing_id, added_by, why):
    if str(added_by).startswith('account:'):
        safe(store.notify, added_by.split(':', 1)[1], 'listing_recheck', listing_id, why)


def reported(app, kind, target):
    if not inbox_on(app):
        return
    if kind in ('profile', 'listing'):
        safe(lambda: app.store.notify(owner_account(app, kind, target), 'reported', '%s:%s' % (kind, target)))
    queue(app, 'A report waits in the editors\' queue.')


def queue(app, note):
    if inbox_on(app):
        safe(app.store.notify_editors, note)


def contact_open(app, member_id):
    rec = app.store.get_member(member_id) or {}
    if rec.get('status') != 'published' or rec.get('hidden') or 'contact' in (rec.get('hidden_fields') or []):
        return False
    if not ((rec.get('contact') or {}).get('requests') is True):
        return False
    acc = app.store.account_for_member(member_id)
    if not acc:
        return False
    if policy(app)['adults_only'] and not app.store.adult_confirmed(acc):
        return False
    return True


def contact_form(app, h, member_id):
    if not contact_on(app) or not contact_open(app, member_id):
        return 404, {'error': 'This member does not take contact requests.'}
    T.form_step(app, h, 'contact', 'opened')
    return 200, {'open': True, 'started': app.started_stamp(), 'screening': policy(app)['screening'] == 'editors-first'}


def contact_send(app, h, member_id, body):
    code, data, step, reason = contact_send_inner(app, h, member_id, body)
    T.form_step(app, h, 'contact', step, reason)
    return code, data


def contact_send_inner(app, h, member_id, body):
    if not contact_on(app) or not contact_open(app, member_id):
        return 404, {'error': 'This member does not take contact requests.'}, 'rejected', 'off'
    pol = policy(app)
    if not app.limits.allow('contact:' + app.ip_key(h), pol['per_connection_hour']):
        return 429, {'error': 'Too many requests from this connection. Try again later.'}, 'rejected', 'rate'
    age = app.started_age(body.get('started'))
    if body.get('website') or age is None or age < pol['min_seconds']:
        return 200, {'ok': True, 'message': 'Thank you. Your request was sent.'}, 'rejected', 'spam'
    if age > 6 * 3600:
        return 409, {'error': 'This page was open for a long time. Press Send once more.', 'started': app.started_stamp()}, 'rejected', 'stale'
    name = F._clean_text(body.get('name') or '', False)[:81]
    email = str(body.get('email') or '').strip()
    message = F._clean_text(body.get('message') or '', True)
    fields = {}
    if not 1 <= len(name) <= 80:
        fields['name'] = 'Give your name, up to 80 characters.'
    elif S.contact_in_text(name) or LINK_IN_TEXT.search(name):
        fields['name'] = 'Give only your name here.'
    if not F.EMAIL_RE.match(email) or len(email) > 200:
        fields['email'] = 'Give an email address the member can reply to.'
    if not 10 <= len(message) <= 1000:
        fields['message'] = 'Write 10 to 1000 characters.'
    elif S.contact_in_text(message) or LINK_IN_TEXT.search(message):
        fields['message'] = 'Leave out phone numbers, email addresses and links. The member can reply to the email address above.'
    if fields:
        return 422, {'error': 'Some answers need a change.', 'fields': fields}, 'rejected', 'fields'
    if app.store.contacts_today(member_id) >= pol['per_member_day']:
        return 429, {'error': 'This member has had many requests today. Try again tomorrow.'}, 'rejected', 'busy'
    flagged = S.flag_words(name + ' ' + message)
    screening = pol['screening'] == 'editors-first' or bool(flagged)
    rid = app.store.add_contact(member_id, name, email, message, 'screening' if screening else 'delivered', app.ip_key(h))
    if screening:
        queue(app, 'A contact request waits for an editor.')
    else:
        safe(app.store.notify, app.store.account_for_member(member_id), 'contact_request', str(rid))
    msg = ('Thank you. An editor reads every request first, then passes it on. The member decides whether to reply.'
           if screening else 'Thank you. The member decides whether to reply.')
    return 200, {'ok': True, 'message': msg}, 'sent', 'screening' if screening else ''


def release(app, rid, by):
    c = app.store.contact(rid)
    if not c or not app.store.set_contact_status(rid, 'delivered', by, expect=('screening',)):
        return False
    safe(app.store.notify, app.store.account_for_member(c['member_id']), 'contact_request', str(rid))
    return True
