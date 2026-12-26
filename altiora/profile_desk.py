"""The member's card as an editor and the member see it: what it says, where it shows, what waits and who changed what."""
import hashlib
import json

from . import safety as S
from .forms import typed_line
from .store import Conflict

WORDS = ('name', 'statement', 'bio', 'activities')
PART = {'name': 'name', 'statement': 'statement', 'bio': 'introduction', 'activities': 'activities', 'links': 'links',
        'email': 'email', 'photo': 'picture', 'contact': 'contact requests'}
FLAGGED = 'The safety check stopped on this. Read it again, and save it only if it is fine to show.'
CHANGED = 'This card changed after you opened it. Nothing was saved. Open the card again to see the newest words.'
ARRIVED = 'New words from this member arrived after you opened the card. Nothing was saved. Open the card again to read them.'


class Names:
    def __init__(self, app):
        self.cards = {c['id']: c['name'] for c in app.cards()}

    def of(self, by):
        if (by or '').startswith('account:'):
            mid = by.split(':', 1)[1]
            return self.cards.get(mid, mid)
        return {'import from content/opportunities': 'the listing files', 'daily check': 'the daily check', '': 'someone',
                'command line': 'the command line', 'review password': 'the old review page', 'admin': 'the old review page'}.get(by or '', by)


class Stale(Exception):
    pass


def words_of(rec):
    rec = rec or {}
    acts = rec.get('activities')
    return dict({k: rec[k] if isinstance(rec.get(k), str) else '' for k in ('name', 'statement', 'bio')},
                activities=[a for a in acts if isinstance(a, str)] if isinstance(acts, list) else [])


def mark(rec):
    return hashlib.sha256(json.dumps(words_of(rec), sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:20]


def changed_words(before, after):
    a, b = words_of(before), words_of(after)
    return [k for k in WORDS if a[k] != b[k]]


def hidden_parts(rec):
    got = (rec or {}).get('hidden_fields')
    return [k for k in PART if k in (got if isinstance(got, list) else [])]


def listed(parts):
    names = [PART[p] for p in parts]
    return names[0] if len(names) == 1 else '%s and %s' % (', '.join(names[:-1]), names[-1]) if names else ''


def place(app, mid, rec=None):
    rec = rec or app.store.get_member(mid) or {}
    if rec.get('status') != 'published':
        return 'none'
    if rec.get('hidden'):
        return 'hidden'
    shown, doubles = app.team()
    return 'page' if any(c['id'] == mid for c in shown) else 'double' if mid in doubles else 'left-out'


OFF_PAGE = {
    'member': {'none': 'Your card is not on the site yet.',
               'hidden': 'An editor has hidden your card, so nothing from it is on the site now.',
               'double': 'Another card with your name is on the team page, so this one is not shown. Ask an admin which one is right.',
               'left-out': 'Your profile is not on the team page now. Ask an admin to add it.'},
    'editor': {'none': 'The card is not on the site: the member has not published a profile yet.',
               'hidden': 'The whole card is hidden, so nothing from it is on the site.',
               'double': 'Another card with this name is on the Team page, so this one is not shown.',
               'left-out': 'The card is not on the Team page, so nothing from it is on the site.'}}


def saved(app, mid, parts, built, reader='editor', done='Saved.'):
    ok, msg = built
    where = place(app, mid)
    if not ok and where != 'none':
        return False, msg
    if where != 'page':
        return False, '%s %s' % (done, OFF_PAGE[reader][where])
    hid = [p for p in parts if p in hidden_parts(app.store.get_member(mid))]
    if hid:
        rest = ' Everything else is on the site.' if len(hid) < len(parts) else ''
        one = len(hid) == 1
        what = 'An editor has hidden your %s' % listed(hid) if reader == 'member' else 'The %s of this card %s hidden' % (listed(hid), 'is' if one else 'are')
        return False, '%s %s, so %s not on the site.%s' % (done, what, 'that part is' if one else 'those parts are', rest)
    return True, '%s %s' % (done, 'Your profile is updated on the site.' if reader == 'member' else 'The site was updated.')


def waiting(app, mid):
    out = []
    for s in app.store.submissions('member-profile', 'waiting'):
        if s.get('member_id') == mid:
            out.append({'id': s['id'], 'received': s['received'], 'part': part_of(s), 'values': {k: v for k, v in s['values'].items() if k != 'consent'}})
    return out


def part_of(sub):
    words, picture = any(k in sub['values'] for k in WORDS), 'photo_full' in (sub.get('files') or {})
    return 'words and picture' if words and picture else 'picture' if picture else 'words'


def decisions(app, mid):
    out, own = {}, next((x['at'] for x in app.store.member_history(mid) if x['action'] == 'member-edit'), '')
    for s in app.store.submissions('member-profile'):
        if s.get('member_id') != mid or s['status'] not in ('approved', 'rejected') or not s.get('decided'):
            continue
        part = part_of(s)
        if s['status'] == 'rejected' and part == 'words' and own > s['decided']:
            continue
        if part not in out or out[part]['at'] < s['decided']:
            out[part] = {'part': part, 'status': s['status'], 'at': s['decided'], 'reason': s.get('reason') or ''}
    return sorted(out.values(), key=lambda d: d['at'], reverse=True)


def steps(app, mid, current):
    names, after = Names(app), current or {}
    for x in app.store.member_history(mid):
        before = x['record']
        old, new = words_of(before), words_of(after)
        yield {'id': x['id'], 'at': x['at'], 'by': x['by'], 'by_name': names.of(x['by']), 'action': x['action'], 'record': old,
               'words': [{'part': PART[k], 'before': old[k], 'after': new[k]} for k in changed_words(before, after)],
               'hid': [PART[k] for k in hidden_parts(after) if k not in hidden_parts(before)],
               'showed': [PART[k] for k in hidden_parts(before) if k not in hidden_parts(after)],
               'card': None if bool(before.get('hidden')) == bool(after.get('hidden')) else 'hidden' if after.get('hidden') else 'shown',
               'picture_removed': bool(before.get('photo')) and not after.get('photo'),
               'programmes': (before.get('focus') or []) != (after.get('focus') or [])}
        after = before


def differs(x):
    return bool((x['words'] and x['action'] != 'approved') or x['hid'] or x['showed'] or x['card'] or x['picture_removed'] or x['programmes'])


def by_the_team(app, mid, rec, most=10):
    me, out, hidden, whole = 'account:' + mid, [], {}, None
    for x in steps(app, mid, rec):
        for part in x['hid']:
            hidden.setdefault(part, {'part': part, 'at': x['at'], 'by_name': x['by_name']})
        if x['card'] == 'hidden' and whole is None:
            whole = {'at': x['at'], 'by_name': x['by_name']}
        if x['by'] != me and differs(x) and len(out) < most:
            out.append(dict({k: x[k] for k in ('at', 'by_name', 'hid', 'showed', 'card', 'picture_removed', 'programmes')},
                            words=[] if x['action'] == 'approved' else x['words']))
    now = [PART[k] for k in hidden_parts(rec)]
    return {'changes': out, 'hidden': [hidden.get(p, {'part': p, 'at': None, 'by_name': ''}) for p in now],
            'card_hidden': (whole or {'at': None, 'by_name': ''}) if rec.get('hidden') else None}


def for_member(app, acc):
    mid = acc['member_id']
    rec = app.store.get_member(mid) or {}
    wait = waiting(app, mid)
    return dict(by_the_team(app, mid, rec), place=place(app, mid, rec), mark=mark(rec), waiting=wait, decisions=decisions(app, mid),
                picture=bool(rec.get('photo')), waiting_picture=any('picture' in w['part'] for w in wait))


def known(app, mid):
    return next((c for c in app.cards() if c['id'] == mid), None)


def for_editor(app, mid):
    card = known(app, mid)
    if not card:
        return 404, {'error': 'No such card.'}
    rec = app.store.get_member(mid) or {}
    contact = rec.get('contact') if isinstance(rec.get('contact'), dict) else {}
    return 200, {'id': mid, 'shown_name': card['name'], 'words': words_of(rec), 'mark': mark(rec), 'place': place(app, mid, rec),
                 'published': rec.get('status') == 'published', 'consent': rec.get('consent_recorded_on'),
                 'hidden': bool(rec.get('hidden')), 'hidden_fields': hidden_parts(rec), 'picture': bool(rec.get('photo')),
                 'links': [{'url': x.get('url'), 'show': x.get('show') is True} for x in contact.get('links') or [] if isinstance(x, dict)],
                 'email': 'shown' if (contact.get('email') or {}).get('show') else 'kept' if (contact.get('email') or {}).get('value') else 'none',
                 'waiting': [{k: w[k] for k in ('id', 'part', 'received')} for w in waiting(app, mid)]}


def history(app, mid):
    rec = app.store.get_member(mid) or {}
    return 200, {'current': words_of(rec), 'history': [x for x in steps(app, mid, rec) if x['words']][:20]}


def refused(mid, clean, errors, flags, accepted, whole='Some answers need a change.'):
    if errors:
        return 422, {'error': whole, 'fields': errors}
    if not set(flags) <= set(accepted):
        return 422, {'error': FLAGGED, 'flags': flags}
    return None


def edit(app, who, mid, body, accepted):
    st = app.store
    if not known(app, mid):
        return 404, {'error': 'No such card.'}
    old = st.get_member(mid) or {}
    clean, errors, flags = S.clean_words(body.get('values'), unfinished=old.get('status') != 'published')
    stop = refused(mid, clean, errors, flags, accepted)
    if stop:
        return stop
    parts = changed_words(old, clean)
    seen = body.get('waiting') if isinstance(body.get('waiting'), list) else []

    def change(now):
        if mark(now) != body.get('mark'):
            raise Stale(CHANGED)
        if {w['id'] for w in waiting(app, mid) if w['part'] != 'picture'} - set(x for x in seen if isinstance(x, str)):
            raise Stale(ARRIVED)
        return dict(dict({'id': mid, 'status': 'card'}, **now), **clean)
    if mark(old) == body.get('mark') and not parts:
        return 200, {'ok': True, 'message': 'Nothing was different, so nothing was saved.', 'changed': []}
    try:
        st.change_member(mid, change, who, 'editor-edit', replaces_waiting_words=True)
    except Stale as e:
        return 409, {'error': str(e)}
    st.log('profile-corrected', member=mid, by=who, parts=parts, **({'flags_accepted': S.for_log(flags)} if flags else {}))
    return 200, {'ok': True, 'changed': parts, 'message': saved(app, mid, parts, app.rebuild())[1]}


def restore(app, who, mid, body, accepted, fields):
    old = {x['id']: x for x in app.store.member_history(mid)}.get(body.get('history_id'))
    if not old:
        return 404, {'error': 'No such earlier version.'}
    rec = app.store.get_member(mid) or {}
    back = {k: old['record'][k] for k in fields if k in old['record']}
    clean, errors, flags = S.clean_words(dict(words_of(rec), **back), unfinished=rec.get('status') != 'published')
    stop = refused(mid, clean, errors, flags, accepted, 'This version does not pass the checks every profile must pass, so it was not brought back.')
    if stop:
        if errors:
            stop[1]['error'] += ' ' + ' '.join('%s: %s' % (PART.get(k, k).capitalize(), v) for k, v in sorted(errors.items()))
        return stop
    parts = [k for k in changed_words(rec, clean) if k in back]
    app.store.change_member(mid, lambda now: dict(now, **{k: clean[k] for k in back}), who, 'editor-restore', replaces_waiting_words=True)
    app.store.log('profile-restored', member=mid, by=who, parts=parts, **({'flags_accepted': S.for_log(flags)} if flags else {}))
    return 200, {'ok': True, 'message': saved(app, mid, parts, app.rebuild())[1]}


def show_or_hide(app, who, mid, act, field):
    def change(now):
        if field is None:
            return dict(now, hidden=act == 'hide')
        parts = {field, 'photo_small'} if field == 'photo' else {field}
        hidden = set(now.get('hidden_fields') or [])
        return dict(now, hidden_fields=sorted(hidden | parts if act == 'hide' else hidden - parts))
    app.store.change_member(mid, change, who, 'editor-' + act)
    app.store.log('profile-hidden' if act == 'hide' else 'profile-shown', member=mid, by=who, part=PART.get(field) or 'whole card')
    built = app.rebuild()
    if act == 'show':
        return 200, {'ok': True, 'message': saved(app, mid, [field] if field else [], built, done='Shown again.')[1]}
    return 200, {'ok': True, 'message': 'Hidden. The site was updated.' if built[0] else built[1]}


def remove_picture(app, who, mid):
    if not (app.store.get_member(mid) or {}).get('photo'):
        return 409, {'error': 'This card has no picture. Open the card again.'}

    def change(now):
        return dict(now, hidden_fields=[f for f in now.get('hidden_fields') or [] if f not in ('photo', 'photo_small')])
    app.store.change_member(mid, change, who, 'picture-removed', pictures={'photo': None, 'photo_small': None})
    app.store.log('picture-removed', member=mid, by=who)
    ok, msg = app.rebuild()
    return 200, {'ok': True, 'message': 'The picture was removed. The member sees this on their account page.' if ok else msg}


def approved(app, sub, built):
    mid = sub.get('member_id')
    if not mid or not built[0] or app.store.kind != 'database':
        return built[1]
    parts = [k for k in WORDS if k in sub['values']] + (['photo'] if 'photo_full' in (sub.get('files') or {}) else [])
    return saved(app, mid, parts, built, done='Approved.')[1]


def decide_reason(body):
    return typed_line(body, 'reason', 300)


def picture(app, mid, which):
    if which == 'current':
        got = app.store.member_picture(mid)
    else:
        sub = next((s for s in app.store.submissions('member-profile', 'waiting')
                    if s.get('member_id') == mid and 'photo_full' in (s.get('files') or {})), None)
        try:
            got = app.store.file(sub['id'], 'photo_full') if sub else None
        except (KeyError, Conflict):
            got = None
    return got
