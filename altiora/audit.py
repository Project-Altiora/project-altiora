"""The audit log as sentences: who did what, and when. Admins read it in the admin area."""
import datetime

from . import profile_desk as P
from .forms import typed_line
from .records import parse_date
from .util import western

PAGE = 50
KINDS = {
    'accounts': ('account-', 'setup-link-', 'two-step-', 'password-set', 'password-changed', 'sign-in-lock-', 'everyone-'),
    'members': ('card-', 'member', 'profile-', 'picture', 'programmes-', 'team-', 'submitted', 'decided', 'deleted', 'withdrawn'),
    'listings': ('listing', 'draft-'),
    'site': ('site-', 'purged', 'invite-', 'contact-', 'report', 'dropped'),
    'sign-ins': ('sign-in', 'sign-in-failed', 'password-check', 'password-check-failed'),
}
WHOLE = {'sign-ins'}
ROLE = {'member': 'a member', 'editor': 'an editor', 'admin': 'an admin', 'founder': 'the founder', 'executive': 'an Executive', 'head': 'a Head'}
OWN = {'sign-in', 'password-check', 'password-check-failed', 'password-set', 'password-changed', 'two-step-on', 'two-step-started', 'profile-flagged', 'draft-started', 'draft-deleted'}
SAYS = {
    'account-created': 'Made an account for {who}, as {role}.',
    'account-role': 'Made {who} {role}.',
    'account-suspended': 'Suspended the account of {who}.',
    'account-restored': 'Restored the account of {who}.',
    'setup-link-created': 'Made a setup link for {who}.',
    'two-step-started': 'Started to set up two-step sign-in.',
    'two-step-on': 'Turned on their two-step sign-in.',
    'two-step-off': 'Turned off two-step sign-in for {who}.',
    'password-set': 'Chose a password with their setup link.',
    'password-changed': 'Changed their password.',
    'sign-in': 'Signed in.',
    'sign-in-failed': 'A sign-in as {who} failed.',
    'password-check': 'Typed their password again before a change to their account.',
    'password-check-failed': 'Typed a wrong password while signed in.',
    'sign-in-lock-cleared': 'Cleared the sign-in lock of {who}.',
    'everyone-signed-out': 'Signed everyone out on every device.',
    'card-added': 'Added a card for {who}.',
    'members-imported': 'Brought in {count} from a file, to wait for approval.',
    'member-import-edited': 'Corrected a member who waits from an import.',
    'member-import-rejected': 'Did not add a member who waited from an import.',
    'member-skipped-at-build': 'Left the card of {who} out of the site: a field in it cannot be shown.',
    'programme-skipped-at-build': 'Left a programme of {who} out of the site: it is not on the list of programmes.',
    'profile-flagged': 'Sent words that the safety check stopped, so they wait for an editor.',
    'profile-corrected': 'Corrected the card of {who}: {parts}.',
    'profile-restored': 'Brought earlier words back on the card of {who}: {parts}.',
    'profile-hidden': 'Hid the {part} of {who}.',
    'profile-shown': 'Showed the {part} of {who} again.',
    'picture-removed': 'Removed the picture of {who}.',
    'picture_edited': 'Cropped the new picture of {who}.',
    'programmes-saved': 'Changed the programmes of {who}.',
    'team-arranged': 'Arranged the Team page: {shown} shown, {left_out} left out.',
    'team-role-given': 'Set {who} as {role} on the Team page.',
    'team-role-taken': 'Set that {who} is no longer {role} on the Team page.',
    'submitted': 'Sent a profile change or a picture for an editor to check.',
    'deleted': 'Deleted what {who} had sent.',
    'withdrawn': 'Deleted the card of {who} for good.',
    'listing-added': 'Added the listing {listing}.',
    'listing-edited': 'Edited the listing {listing}.',
    'listing-verified': 'Verified the listing {listing}.',
    'listing-imported': 'Brought in the listing {listing}.',
    'listing-updated': 'Corrected the listing {listing} from a file.',
    'listing-hidden-by-check': 'Took the listing {listing} off the site: it was due for a check, or its deadline passed.',
    'listing-editor-hide': 'Took the listing {listing} off the site.',
    'listing-editor-release': 'Released the listing {listing}, which an editor had taken off the site.',
    'listing-editor-archive': 'Archived the listing {listing}.',
    'listing-editor-restore': 'Brought the listing {listing} back to waiting.',
    'listing-skipped-at-build': 'Left the listing {listing} out of the site: a field in it cannot be shown.',
    'listing-files-imported': 'Brought the listing files in: {count}.',
    'draft-started': 'Started a listing draft.',
    'draft-deleted': 'Deleted a listing draft.',
    'site-rebuilt': 'Pressed Rebuild site now.',
    'purged': 'Deleted old answers that were past their time: {count}.',
    'dropped': 'Refused an answer to a form that looked automatic.',
    'invite-created': 'Made a link to a form.',
    'invite-revoked': 'Switched off a link to a form.',
    'contact-request': 'A contact request for {who} arrived.',
    'contact-deleted': 'Deleted a contact request.',
    'reported': 'A visitor reported something.',
    'report-closed': 'Closed a report.',
}
DECIDED = {'approved': 'Approved what {who} sent.', 'rejected': 'Did not publish what {who} sent.', 'replaced': 'What {who} sent was replaced by something newer.'}


def text_of(e, people, titles):
    d = e['detail'] if isinstance(e['detail'], dict) else {}
    target = d.get('account') or d.get('member')
    known = target in people
    event = e['event']
    if event == 'sign-in-failed' and not known:
        return 'Someone typed a username that does not exist.', ''
    say = DECIDED.get(d.get('status')) if event == 'decided' else SAYS.get(event)
    if not say:
        say = event.replace('-', ' ').replace('_', ' ').capitalize() + ('. About {who}.' if target else '. About {listing}.' if d.get('listing') else '.')
    parts = d.get('parts') if isinstance(d.get('parts'), list) else []
    words = {'who': people.get(target) or (str(target) if target else 'someone'), 'role': ROLE.get(d.get('role'), 'a member'),
             'listing': '\u201c%s\u201d' % (titles.get(d.get('listing')) or d.get('listing') or ''), 'part': str(d.get('part') or 'card'),
             'parts': P.listed([p for p in parts if p in P.PART]) or 'its words', 'shown': d.get('shown', 0), 'left_out': d.get('left_out', 0),
             'count': d.get('count', 0)}
    if event == 'members-imported':
        words['count'] = '1 member' if d.get('count') == 1 else '%s members' % d.get('count', 0)
    out = say.format(**words)
    if event == 'site-rebuilt' and d.get('ok') is False:
        out += ' The rebuild failed.'
    flags = d.get('flags_accepted')
    return out, 'Saved after the safety check asked twice: %s.' % '; '.join(map(str, flags)) if isinstance(flags, list) and flags else ''


def who_did(e, people, names):
    d = e['detail'] if isinstance(e['detail'], dict) else {}
    if d.get('by'):
        return names.of(d['by'])
    if e['event'] in OWN:
        return people.get(d.get('account'), 'A former member')
    if e['event'] == 'submitted':
        return people.get(d.get('member'), 'Someone with a form link')
    if e['event'] in ('sign-in-failed', 'dropped', 'contact-request', 'reported'):
        return 'A visitor'
    return 'The site' if e['event'].endswith('-at-build') or e['event'] == 'purged' else 'Not recorded'


def answer(app, body):
    kind = str(body.get('kind') or 'changes')
    if kind not in KINDS and kind not in ('changes', 'all'):
        return 422, {'error': 'Choose what to show from the list.'}
    person = western(typed_line(body, 'person', 61))
    days = {}
    for k in ('from', 'to'):
        days[k] = parse_date(western(body.get(k))) if body.get(k) else None
        if body.get(k) and not days[k]:
            return 422, {'error': 'Choose a full date.', 'fields': {k: 'Choose a full date.'}}
    before = body.get('before') if isinstance(body.get('before'), int) and not isinstance(body.get('before'), bool) else None
    until = days['to'] + datetime.timedelta(days=1) if days['to'] and days['to'] < datetime.date.max else None
    starts, exact, without = (), (), ()
    if kind in WHOLE:
        exact = KINDS[kind]
    elif kind in KINDS:
        starts = KINDS[kind]
    elif kind == 'changes':
        without = KINDS['sign-ins'] + ('dropped', 'member-skipped-at-build', 'programme-skipped-at-build', 'listing-skipped-at-build')
    rows = app.store.events_page(starts, exact, without, person, days['from'], until, before, PAGE + 1)
    names = P.Names(app)
    titles = {x['id']: x['record'].get('title') for x in app.store.listings()}
    out = []
    for e in rows[:PAGE]:
        what, more = text_of(e, names.cards, titles)
        out.append({'id': e['id'], 'at': e['at'], 'who': who_did(e, names.cards, names), 'what': what, 'more': more})
    return 200, {'rows': out, 'more': len(rows) > PAGE, 'people': [{'id': k, 'name': v} for k, v in sorted(names.cards.items(), key=lambda x: x[1].casefold())]}
