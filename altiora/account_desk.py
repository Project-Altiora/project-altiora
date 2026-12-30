"""Accounts, setup links and usernames in the admin area: who has an account, what comes next for each member, and every
change an admin makes to an account."""
import datetime
import re
import unicodedata

from . import accounts as A
from . import profile_desk as P
from . import stats as T
from .forms import typed_line
from .store import Conflict, LastAdmin, Taken
from .team import works_in
from .util import human_date, western

USERNAME = re.compile(r'^[a-z0-9](?:[a-z0-9-]{0,28}[a-z0-9])?$')
RESERVED = {'new', 'main', 'page-data', 'h-intros', 'menu', 'nav', 'header', 'footer', 'top', 'search', 'team', 'person', 'dialog',
            'member', 'editor', 'admin', 'everyone'}
ARABIC = dict(zip('ابتجحدرزسصضطظعغفقكلمنهويىةپچژگکیأإآٱثخذشؤئ',
                  'a b t j h d r z s s d t z a gh f q k l m n h w y a a p ch zh g k y a i a a th kh dh sh w y'.split()))
CHANGED = 'The accounts changed after this page was opened, so nothing was made. Reload the page and look again.'


def two_step_on(app):
    return T.manifest_get(app.site, 'two_step')


def owes_two_step(app, acc):
    return two_step_on(app) and acc['role'] in A.TWO_STEP_REQUIRED and not acc['totp_on']


def last_admin(two_step):
    return ('This would leave nobody who can use the admin area. First give someone else the Admin role and wait until they have a password%s.'
            % (' and two-step sign-in' if two_step else ''))


def spelled(name):
    out = ''
    for word in western(name).split():
        if word.startswith('ال') and len(word) > 3:
            out, word = out + 'al-', word[2:]
        out += ''.join(ARABIC.get(ch, ch) for ch in word) + ' '
    plain = unicodedata.normalize('NFKD', out).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', plain).strip('-')[:26].strip('-')


def suggest(name, taken):
    base = spelled(name)
    if len(base) < 2:
        return ''
    out, n = base, 1
    while out in taken or out in RESERVED:
        n += 1
        out = '%s-%d' % (base, n)
    return out


def taken_names(app):
    return {c['id'] for c in app.cards()} | set(app.store.members())


def username_problem(username, taken):
    if not username:
        return 'Choose a username.'
    if not USERNAME.match(username) or '--' in username:
        return 'Use 1 to 30 small letters a to z, numbers and hyphens, with no hyphen at either end.'
    if sum(ch.isdigit() for ch in username) > 4:
        return 'Use at most 4 numbers, so that no phone number or date of birth ends up in it.'
    if username in RESERVED:
        return 'The site uses this word itself. Choose another username.'
    if username in taken:
        return 'Someone already has this username. Choose another.'
    return None


def clean(username):
    return ''.join(western(username).split()).lower()


def path_of(token):
    return '/account/setup/#t=%s' % token


def new_card(name, focus, by, today):
    return {'name': name, 'status': 'card', 'focus': focus, 'added_on': today.isoformat(), 'added_by': by}


def make_cards(app, rows, by):
    taken, wrong = taken_names(app), {}
    for r in rows:
        r['username'] = clean(r['username'])
        why = username_problem(r['username'], taken)
        if why:
            wrong[str(r.get('pending') or 'username')] = why
        taken.add(r['username'])
    if wrong:
        return 422, {'error': 'A username needs a change. Nobody was added.' if len(rows) > 1 else next(iter(wrong.values())), 'fields': wrong}
    today = datetime.date.today()
    for r in rows:
        r.update(token=A.new_token(), record=dict(new_card(r['name'], r['focus'], by, today), id=r['username']))
    try:
        expires = app.store.create_card_accounts(rows, A.SETUP_LINK_DAYS, by)
    except Taken as e:
        return 409, {'error': 'Someone took the username %s a moment ago. Nobody was added. Reload the page.' % e}
    except Conflict:
        return 409, {'error': 'This member was already decided, or their name was changed. Nobody was added. Reload the page.'}
    links = [{'account': r['username'], 'name': r['name'], 'path': path_of(r['token']), 'expires': expires} for r in rows]
    return 200, {'ok': True, 'links': links}


def make_accounts(app, ids, role, by):
    cards = {c['id']: c['name'] for c in app.cards()}
    if not isinstance(ids, list) or not ids or not all(isinstance(i, str) and i in cards for i in ids) or len(set(ids)) != len(ids):
        return 422, {'error': 'Choose a member card from the team list.'}
    rows = [(mid, A.new_token()) for mid in ids]
    try:
        expires = app.store.create_accounts(rows, role, A.SETUP_LINK_DAYS, by)
    except Taken as e:
        return 409, {'error': '%s has an account already. %s' % (cards.get(str(e), e), CHANGED)}
    return 200, {'ok': True, 'links': [{'account': mid, 'name': cards[mid], 'path': path_of(token), 'expires': expires} for mid, token in rows]}


def account_create(app, body, by):
    role = body.get('role') or 'member'
    if role not in A.ROLES:
        return 422, {'error': 'Role must be member, editor or admin.'}
    code, out = make_accounts(app, [str(body.get('member_id') or '')], role, by)
    if code != 200:
        return code, out
    link = out['links'][0]
    return 200, dict(link, ok=True, links=out['links'], message='Account made for %s.' % link['name'])


def everyone_without(app, body, by):
    ids = body.get('members')
    have = {a['member_id'] for a in app.store.accounts()}
    if not isinstance(ids, list) or not all(isinstance(i, str) for i in ids) or set(ids) != {c['id'] for c in app.cards()} - have:
        return 409, {'error': CHANGED}
    code, out = make_accounts(app, ids, 'member', by)
    if code == 200:
        out['message'] = '%s made, each with a setup link.' % ('1 account' if len(ids) == 1 else '%d accounts' % len(ids))
    return code, out


def new_link(store, account_id, by, seen=None):
    token = A.new_token()
    expires = store.account_link(account_id, token, by=by, seen=seen)
    return {'ok': True, 'account': account_id, 'path': path_of(token), 'expires': expires}


def account_action(app, aid, act, body, by, reason_needed=True):
    st = app.store
    if act == 'two-step-off' and not two_step_on(app):
        return 404, {'error': 'Not found.'}
    acc = st.get_account(aid)
    if not acc:
        return 404, {'error': 'No such account.'}
    name = P.Names(app).of('account:' + aid)
    seen = body.get('seen')
    try:
        if act == 'setup-link':
            if acc['status'] != 'active':
                return 409, {'error': '%s is suspended, so a link would not work. Restore the account first.' % name}
            link = new_link(st, aid, by, seen if isinstance(seen, str) else None)
            return 200, dict(link, name=name, links=[{k: link[k] for k in ('account', 'path', 'expires')} | {'name': name}],
                             message='New setup link for %s. Any earlier link has stopped working.' % name)
        if act == 'suspend':
            reason = typed_line(body, 'reason', 200)
            if reason_needed and not reason:
                return 422, {'error': 'Write a reason first.', 'fields': {'reason': 'Write a reason.'}}
            if acc['status'] != 'active':
                return 409, {'error': '%s is already suspended.' % name}
            st.suspend(aid, reason, by=by)
            return 200, {'ok': True, 'message': '%s is suspended and was signed out everywhere. Their card stays as it is.' % name}
        if act == 'restore':
            st.unsuspend(aid, by=by)
            return 200, {'ok': True, 'message': '%s can sign in again%s.' % (name, '' if acc['has_password'] else ' once they have a new setup link')}
        if act == 'unlock':
            st.clear_sign_in_lock(aid, by)
            return 200, {'ok': True, 'message': '%s can try to sign in again now.' % name}
        if act == 'role':
            role = body.get('role')
            if role not in A.ROLES:
                return 422, {'error': 'Role must be member, editor or admin.'}
            st.set_role(aid, role, by=by)
            then = ' They must turn on two-step sign-in before they can use the tools.' if owes_two_step(app, dict(acc, role=role)) else ''
            return 200, {'ok': True, 'message': '%s is now %s.%s' % (name, {'member': 'a member', 'editor': 'an editor', 'admin': 'an admin'}[role], then)}
        st.set_totp(aid, None, False, by=by, keep_admin=True)
        st.end_sessions(aid)
        return 200, {'ok': True, 'message': 'Two-step sign-in is off for %s, who was signed out everywhere.%s' % (
            name, ' They must turn it on again.' if acc['role'] in A.TWO_STEP_REQUIRED else ' They can turn it on again.')}
    except LastAdmin:
        return 409, {'error': last_admin(two_step_on(app))}
    except Conflict:
        return 409, {'error': 'A newer setup link for %s was made a moment ago, so this one was not made and that one still works. If you '
                              'do not have it, reload the page and make a new one.' % name}


def day(iso):
    return human_date(iso[:10]) if iso else ''


def link_words(link):
    return {'none': 'No link', 'waiting': 'Waiting until %s' % day(link.get('at')), 'expired': 'Expired on %s' % day(link.get('at')),
            'used': 'Used on %s' % day(link.get('at'))}[link['state']]


def next_step(card, acc, link, waits, owes=False):
    if not acc:
        return 'account', 'Make their account and send them the setup link.'
    if acc['status'] != 'active':
        return 'suspended', 'Suspended. Restore the account when they may sign in again.'
    if not acc['has_password']:
        if link['state'] == 'waiting':
            return 'password', 'Waiting for them to open their setup link and choose a password. It works until %s.' % day(link['at'])
        return 'link', ('Their setup link has expired. ' if link['state'] == 'expired' else 'They have no setup link. ') + 'Make a new one and send it to them.'
    if waits:
        return 'waiting', '%s wait%s for an editor. Decide in the Editors\u2019 queue.' % ({'words': 'New words', 'picture': 'A new picture', 'words picture': 'New words and a new picture'}[' '.join(waits)], 's' if waits == ['picture'] else '')
    if owes:
        return 'two-step', 'They must turn on two-step sign-in before they can use the editors\u2019 tools.'
    if card['place'] == 'none':
        return 'profile', 'Waiting for them to sign in and write their profile.'
    if card['place'] == 'hidden':
        return 'hidden', 'An editor hid the card. Show it again under Edit the card when it is ready.'
    if card['no_programme']:
        return 'programme', 'They have no programme yet. Choose one with Programmes.'
    if not card['picture']:
        return 'picture', 'Waiting for their picture.'
    return 'done', 'Nothing to do.'


def roster(app, viewer, programmes):
    st = app.store
    members, accs = st.members(), {a['member_id']: a for a in st.accounts()}
    links, locks = st.link_states(), st.sign_in_locks()
    waits = {}
    for s in st.submissions('member-profile', 'waiting'):
        if s.get('member_id'):
            waits.setdefault(s['member_id'], set()).update(P.part_of(s).split(' and '))
    shown, doubles = app.team()
    on, two_step = {c['id'] for c in shown}, two_step_on(app)
    out = []
    for c in app.cards():
        rec, acc = members.get(c['id']) or {}, accs.get(c['id'])
        link = links.get(c['id']) or {'state': 'none', 'at': '', 'ref': ''}
        live = rec.get('status') == 'published'
        card = {'id': c['id'], 'name': c['name'], 'focus': rec['focus'] if isinstance(rec.get('focus'), list) else [], 'no_card': bool(c.get('no_card')),
                'profile': live and not rec.get('hidden'), 'picture': bool(rec.get('photo')) and live,
                'place': 'none' if not live else 'hidden' if rec.get('hidden') else 'page' if c['id'] in on else 'double' if doubles.get(c['id']) else 'left-out',
                'account': A.public_account(acc) if acc else None,
                'waits': [k for k in ('words', 'picture') if k in waits.get(c['id'], ())],
                'no_programme': c['id'] in on and not works_in(rec, [p['key'] for p in programmes]),
                'link': link if acc else None, 'link_text': link_words(link) if acc else 'No link', 'locked_until': locks.get(c['id'], '') if acc else ''}
        if two_step:
            card['two_step'] = bool(acc and acc['totp_on'])
        if acc and viewer['role'] != 'admin':
            card['account'].pop('suspended_reason')
        card['next'], card['next_text'] = next_step(card, acc, link, card['waits'], bool(acc) and owes_two_step(app, acc))
        out.append(card)
    return {'cards': out, 'programmes': programmes, 'without': [c['id'] for c in out if not c['account']]}
