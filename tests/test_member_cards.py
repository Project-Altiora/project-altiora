import base64
import http.client
import json
import os
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from tests.browser_kit import SHOTS, BrowserArea
from tests.helpers import fixture, png
from tests.test_members import _skip_inherited
from altiora import api

PICTURE = {'full': base64.b64encode(fixture('avatar-512-exif.webp')).decode(), 'small': base64.b64encode(fixture('avatar-128-exif.webp')).decode()}
OLD = 'The first synthetic statement, long enough.'
NEW = 'The second synthetic statement, long enough.'
WORDS = {'name': 'Synthetic Victoria', 'statement': OLD, 'bio': 'A synthetic introduction.', 'activities': ['Chess club']}


class Cards:

    def setUp(self):
        super().setUp()
        for table in ('altiora_submissions', 'altiora_member_media', 'altiora_members', 'altiora_member_history', 'altiora_pending_members', 'altiora_events'):
            self.db('delete from %s' % table)
        self.member = self.make('victoria')
        self.editor = self.make('sophia', 'editor')
        self.admin = self.make('ada', 'admin')
        self.app.store.put_member('sophia', {'id': 'sophia', 'name': 'Synthetic Sophia', 'status': 'card'}, {})
        self.app.limits.hits.clear()

    def edit(self, consent=True, email=True, **words):
        contact = {'email': {'value': 'victoria@example.org', 'mine': True, 'show': email}, 'links': [{'url': 'https://www.linkedin.com/in/synthetic-victoria', 'show': True}]}
        st, j, _ = self.call('POST', '/api/account/profile', {'values': dict(WORDS, contact=contact, **words), 'consent': consent}, session=self.member)
        self.assertEqual(st, 200, j)
        return j

    def send_picture(self):
        st, j, _ = self.call('POST', '/api/account/photo', PICTURE, session=self.member)
        self.assertEqual(st, 200, j)

    def picture(self, which):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=30)
        c.request('GET', '/api/account/picture/' + which, headers={'Cookie': '%s=%s' % (api.COOKIE, self.member)})
        r = c.getresponse()
        data = r.read()
        c.close()
        return r.status, r.getheader('Cache-Control') or '', data[:4]

    def card(self, mid='victoria'):
        st, j, _ = self.call('GET', '/api/editor/profiles/' + mid, session=self.editor)
        self.assertEqual(st, 200, j)
        return j

    def correct(self, words, mid='victoria', session=None, **more):
        c = self.card(mid)
        return self.call('POST', '/api/editor/profiles/%s/edit' % mid, dict({'values': dict(c['words'], **words), 'mark': c['mark'], 'waiting': [w['id'] for w in c['waiting']]}, **more),
                         session=session or self.editor)[:2]

    def live(self, mid='victoria'):
        return self.app.store.get_member(mid)

    def mine(self):
        st, j, _ = self.call('GET', '/api/account/me', session=self.member)
        self.assertEqual(st, 200, j)
        return j['card']

    def post(self, path, body=None, session=None):
        return self.call('POST', path, body or {}, session=session or self.editor)[:2]

    def waiting(self):
        return [s for s in self.app.store.submissions('member-profile', 'waiting') if s['member_id'] == 'victoria']

    def logged(self, event):
        return [e for e in self.app.store.events() if e['event'] == event]


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the member card tests')
@_skip_inherited
class MemberCards(Cards, TA.RoleLimits.__bases__[0]):

    def test_an_editor_corrects_the_words_and_nothing_else(self):
        self.edit()
        before = self.live()
        st, j = self.correct({'statement': NEW, 'activities': ['Chess club', 'Robotics']})
        self.assertEqual((st, j['changed']), (200, ['statement', 'activities']), j)
        now = self.live()
        self.assertEqual((now['statement'], now['activities'], now['bio']), (NEW, ['Chess club', 'Robotics'], before['bio']))
        for k in ('contact', 'consent_recorded_on', 'approved_on', 'status'):
            self.assertEqual(now[k], before[k], k)
        self.assertEqual({k: v for k, v in self.logged('profile-corrected')[-1].items() if k != 'at'},
                         {'event': 'profile-corrected', 'member': 'victoria', 'by': 'account:sophia', 'parts': ['statement', 'activities']})
        st, j = self.correct({'contact': {'email': {'value': 'other@example.org', 'show': True}, 'links': []}, 'bio': 'Changed.'})
        self.assertEqual((st, self.live()['contact']), (200, before['contact']), 'an editor can never change the email or links')
        self.assertNotIn('victoria@example.org', json.dumps(self.card()))

    def test_only_editors_with_two_step_can_open_or_change_a_card(self):
        self.edit()
        weak = self.make('newed', 'editor', two_step=False)
        for session, code in ((None, 401), (self.member, 403), (weak, 403)):
            for method, path in (('GET', ''), ('GET', '/history'), ('GET', '/picture'), ('POST', '/edit'), ('POST', '/remove-picture'), ('POST', '/restore'), ('POST', '/hide')):
                self.assertEqual(self.call(method, '/api/editor/profiles/victoria' + path, {} if method == 'POST' else None, session=session)[0], code, (path, code))

    def test_the_members_own_checks_run_and_a_flag_needs_a_second_yes(self):
        self.edit()
        for words, field in (({'bio': 'Write to me at someone@example.org'}, 'bio'), ({'statement': 'Short'}, 'statement'), ({'name': ''}, 'name'), ({'activities': ['x' * 81]}, 'activities')):
            st, j = self.correct(words)
            self.assertEqual((st, list(j['fields'])), (422, [field]), j)
        st, j = self.correct({'bio': 'My Instagram is synthetic.v, say hello.'})
        self.assertEqual((st, len(j['flags']), self.live()['bio']), (422, 1, WORDS['bio']), j)
        st, k = self.correct({'bio': 'My Instagram is synthetic.v, say hello.'}, accept_flags=['something else'])
        self.assertEqual(st, 422, k)
        st, k = self.correct({'bio': 'My Instagram is synthetic.v, say hello.'}, accept_flags=j['flags'])
        self.assertEqual((st, self.live()['bio']), (200, 'My Instagram is synthetic.v, say hello.'), k)
        self.assertEqual(self.logged('profile-corrected')[-1]['flags_accepted'], j['flags'])
        st, j = self.correct({'bio': 'I write songs about zombies, a kind of nazi hunter story.'})
        self.assertEqual((st, j['flags']), (422, ['bio contains: nazi']), j)
        self.assertEqual(self.correct({'bio': 'I write songs about zombies, a kind of nazi hunter story.'}, accept_flags=j['flags'])[0], 200)
        self.assertEqual(self.logged('profile-corrected')[-1]['flags_accepted'], ['bio contains a word on the list'])
        self.assertFalse([e for e in self.app.store.events() if 'nazi' in json.dumps(e)], 'the privacy page says the log never holds the words of a profile')

    def test_a_correction_never_publishes_a_card_without_consent(self):
        self.app.store.put_member('victoria', {'id': 'victoria', 'name': 'Synthetic Victoria', 'status': 'card'}, {})
        st, j = self.correct({'statement': NEW})
        self.assertEqual((st, self.live()['status'], self.live().get('consent_recorded_on')), (200, 'card', None), j)
        self.assertIn('not on the site', j['message'])
        self.assertEqual([c['id'] for c in self.app.team()[0]], [])
        st, j = self.correct({'name': 'Synthetic Vee', 'statement': ''})
        self.assertEqual((st, self.live()['name']), (200, 'Synthetic Vee'), j)

    def test_two_people_at_once_never_overwrite_each_other(self):
        self.edit()
        c = self.card()
        body = {'values': dict(c['words'], statement=NEW), 'mark': c['mark'], 'waiting': []}
        self.assertEqual(self.correct({'bio': 'Changed by the first editor.'})[0], 200)
        st, j = self.post('/api/editor/profiles/victoria/edit', body, self.admin)
        self.assertEqual((st, self.live()['statement']), (409, OLD), j)
        self.edit(bio='A bio that mentions crypto once.')
        c = self.card()
        self.assertEqual([w['part'] for w in c['waiting']], ['words'])
        st, j = self.post('/api/editor/profiles/victoria/edit', {'values': dict(c['words'], statement=NEW), 'mark': c['mark'], 'waiting': []})
        self.assertEqual((st, len(self.waiting())), (409, 1), j)
        st, j = self.correct({'statement': NEW})
        self.assertEqual((st, self.waiting(), self.live()['statement']), (200, [], NEW), j)

    def test_a_members_page_opened_before_a_correction_cannot_undo_it(self):
        self.edit()
        seen = self.mine()['mark']
        self.assertEqual(self.correct({'statement': NEW})[0], 200)
        contact = {'email': {'value': '', 'show': False}, 'links': []}
        st, j, _ = self.call('POST', '/api/account/profile', {'values': dict(WORDS, contact=contact), 'mark': seen}, session=self.member)
        self.assertEqual((st, self.live()['statement']), (409, NEW), j)
        st, j, _ = self.call('POST', '/api/account/profile', {'values': dict(WORDS, contact=contact), 'mark': self.mine()['mark']}, session=self.member)
        self.assertEqual((st, self.live()['statement']), (200, OLD), j)

    def test_removing_a_picture_deletes_it_and_a_new_one_can_be_approved_with_a_new_crop(self):
        self.edit()
        self.send_picture()
        sub = self.waiting()[0]
        st, j = self.post('/api/editor/submissions/%s/approve' % sub['id'], {'images': {'full': PICTURE['full'], 'small': 'bm90IGEgcGljdHVyZQ=='}})
        self.assertEqual((st, len(self.waiting())), (400, 1), j)
        st, j = self.post('/api/editor/submissions/%s/approve' % sub['id'], {'images': PICTURE})
        self.assertEqual(st, 200, j)
        self.assertTrue([e for e in self.app.store.events() if e['event'] == 'picture_edited' and e['member'] == 'victoria' and e['by'] == 'account:sophia'])
        self.assertTrue(self.live()['photo'])
        self.assertEqual(self.post('/api/editor/profiles/victoria/hide', {'field': 'photo'})[0], 200)
        st, j = self.post('/api/editor/profiles/victoria/remove-picture')
        self.assertEqual(st, 200, j)
        now = self.live()
        self.assertEqual((now.get('photo'), now.get('photo_small'), now['hidden_fields'], now['statement']), (None, None, [], OLD))
        self.assertEqual(self.app.store.member_picture('victoria'), None)
        self.assertEqual(self.db('select count(*) from altiora_member_media')[0][0], 0)
        self.assertEqual(self.post('/api/editor/profiles/victoria/remove-picture')[0], 409)

    def test_bringing_words_back_keeps_programmes_and_runs_the_checks(self):
        self.edit()
        self.db("update altiora_members set record = record || %s::jsonb where id = 'victoria'", (json.dumps({'bio': 'Find me on Discord as synthetic#1234.'}),))
        self.edit(statement=NEW)
        focus = [{'programme': 'health/mental-health-wellbeing', 'interest': 'Listening', 'foundation': 'health'}]
        st, j = self.post('/api/manage/cards/victoria/programmes', {'focus': focus})
        self.assertEqual((st, j['message']), (200, 'Programmes saved. The site was updated.'), j)
        st, h, _ = self.call('GET', '/api/editor/profiles/victoria/history', session=self.editor)
        bad = next(x for x in h['history'] if 'Discord' in x['record']['bio'])
        st, j = self.post('/api/editor/profiles/victoria/restore', {'history_id': bad['id']})
        self.assertEqual((st, bool(j.get('flags')), self.live()['statement']), (422, True, NEW), j)
        st, j = self.post('/api/editor/profiles/victoria/restore', {'history_id': bad['id'], 'accept_flags': j['flags']})
        now = self.live()
        self.assertEqual((st, now['statement'], now['focus']), (200, OLD, focus), j)
        self.db("update altiora_member_history set record = record || %s::jsonb where id = %s", (json.dumps({'bio': 'Call +20 100 123 4567'}), bad['id']))
        st, j = self.post('/api/editor/profiles/victoria/restore', {'history_id': bad['id']})
        self.assertEqual((st, 'phone number' in j['error']), (422, True), j)

    def test_the_note_on_a_programme_goes_through_the_checks(self):
        self.edit()
        note = lambda text, **k: self.post('/api/manage/cards/victoria/programmes', dict({'focus': [{'programme': 'health/mental-health-wellbeing', 'interest': text}]}, **k))
        self.assertEqual(note('Write to me at someone@example.org')[0], 422)
        st, j = note('Add me on Snapchat')
        self.assertEqual((st, len(j['flags']), self.live().get('focus')), (422, 1, None), j)
        self.assertEqual(note('Add me on Snapchat', accept_flags=j['flags'])[0], 200)
        self.assertEqual(self.live()['focus'][0]['interest'], 'Add me on Snapchat')
        st, j = self.post('/api/manage/members', {'name': 'Synthetic New', 'programmes': [{'programme': 'health/mental-health-wellbeing', 'interest': 'Add me on Snapchat'}]}, self.admin)
        self.assertEqual(st, 422, j)

    def test_the_member_sees_what_waits_what_was_decided_and_who_changed_what(self):
        self.edit()
        got = self.mine()
        self.assertEqual((got['place'], got['waiting'], got['decisions'], got['changes'], got['hidden'], got['picture'], got['waiting_picture']), ('page', [], [], [], [], False, False))
        self.send_picture()
        self.edit(bio='A bio that mentions crypto once.')
        got = self.mine()
        self.assertEqual((sorted(w['part'] for w in got['waiting']), got['waiting_picture']), (['picture', 'words'], True))
        code, cache, head = self.picture('waiting')
        self.assertEqual((code, head, 'no-store' in cache), (200, b'RIFF', True), cache)
        self.assertEqual(self.picture('current')[0], 404)
        for s in self.waiting():
            picture = bool(s['files'])
            st, j = self.post('/api/editor/submissions/%s/%s' % (s['id'], 'approve' if picture else 'reject'), {} if picture else {'reason': '  Please leave out   the money part.  '})
            self.assertEqual(st, 200, j)
        self.assertEqual(self.correct({'statement': NEW})[0], 200)
        self.assertEqual(self.post('/api/editor/profiles/victoria/hide', {'field': 'bio'}, self.admin)[0], 200)
        got = self.mine()
        self.assertEqual([(d['part'], d['status'], d['reason']) for d in got['decisions'] if d['part'] == 'picture'], [('picture', 'approved', '')])
        self.assertEqual([(c['by_name'], c['hid'], [(w['part'], w['before'], w['after']) for w in c['words']]) for c in got['changes']],
                         [('ada', ['introduction'], []), ('Synthetic Sophia', [], [('statement', OLD, NEW)])])
        self.assertEqual([(x['part'], x['by_name'], bool(x['at'])) for x in got['hidden']], [('introduction', 'ada', True)])
        self.assertEqual(self.picture('current')[0], 200)

    def test_the_reason_reaches_the_member(self):
        self.edit()
        self.edit(bio='A bio that mentions crypto once.')
        sid = self.waiting()[0]['id']
        self.assertEqual(self.post('/api/editor/submissions/%s/reject' % sid, {'reason': '  Please leave out   the money part.  '})[0], 200)
        self.assertEqual([(d['part'], d['status'], d['reason']) for d in self.mine()['decisions']], [('words', 'rejected', 'Please leave out the money part.')])
        self.edit(bio='A bio that mentions crypto twice, crypto.')
        sid = self.waiting()[0]['id']
        self.assertEqual(self.post('/api/manage/answers/%s/reject' % sid, {'reason': 'Still about money.'}, self.admin)[0], 200)
        self.assertEqual(self.mine()['decisions'][0]['reason'], 'Still about money.')

    def test_updated_on_the_site_is_said_only_when_it_is_true_for_every_part(self):
        done = 'Saved. Your profile is updated on the site.'
        self.assertEqual(self.edit()['message'], done)
        self.assertEqual(self.post('/api/editor/profiles/victoria/hide', {'field': 'bio'})[0], 200)
        self.assertEqual(self.edit(statement=NEW)['message'], done)
        j = self.edit(statement=NEW, bio='Another introduction.')
        self.assertEqual((j['shown'], j['message']), (False, 'Saved. An editor has hidden your introduction, so that part is not on the site.'))
        j = self.edit(statement=OLD, bio='A third introduction.')
        self.assertEqual(j['message'], 'Saved. An editor has hidden your introduction, so that part is not on the site. Everything else is on the site.')
        self.assertEqual(self.post('/api/editor/profiles/victoria/hide')[0], 200)
        self.assertEqual(self.edit(statement=NEW)['message'], 'Saved. An editor has hidden your card, so nothing from it is on the site now.')
        st, j = self.post('/api/editor/profiles/victoria/show')
        self.assertEqual(j['message'], 'Shown again. The site was updated.')
        self.assertEqual(self.post('/api/manage/team', {'shown': [], 'left_out': ['victoria']}, self.admin)[0], 200)
        self.assertEqual(self.edit(statement=OLD)['message'], 'Saved. Your profile is not on the team page now. Ask an admin to add it.')
        st, j = self.correct({'statement': NEW})
        self.assertEqual(j['message'], 'Saved. The card is not on the Team page, so nothing from it is on the site.')

    def test_a_card_that_is_not_on_the_team_page_gives_no_email(self):
        ask = lambda mid='victoria': self.call('GET', '/api/profile/%s/email' % mid)[0]
        self.edit()
        self.assertEqual(ask(), 200)
        self.assertEqual(self.post('/api/manage/team', {'shown': [], 'left_out': ['victoria']}, self.admin)[0], 200)
        self.assertEqual(ask(), 404)
        self.assertEqual(self.post('/api/manage/team', {'shown': ['victoria'], 'left_out': []}, self.admin)[0], 200)
        self.assertEqual(ask(), 200)
        self.assertEqual(self.post('/api/editor/profiles/victoria/hide')[0], 200)
        self.assertEqual(ask(), 404)
        self.assertEqual(self.post('/api/editor/profiles/victoria/show')[0], 200)
        self.db('delete from altiora_team_places')
        twin = dict(self.live(), id='victoria-2', approved_on='2099-01-01')
        self.app.store.put_member('victoria-2', twin, {})
        self.assertEqual((ask(), ask('victoria-2')), (404, 200))

    def test_a_row_waiting_from_an_import_can_be_corrected_before_approval(self):
        self.app.store.add_pending_members([('Synthetik Row', [])], 'sheet.xlsx', 'account:ada')
        pid = self.call('GET', '/api/manage/pending', session=self.admin)[1]['pending'][0]['id']
        path = '/api/manage/pending/%d/' % pid
        self.assertEqual(self.post(path + 'edit', {'name': 'X', 'focus': []})[0], 403)
        self.assertEqual(self.post(path + 'edit', {'name': '', 'focus': []}, self.admin)[0], 422)
        self.assertEqual(self.post(path + 'edit', {'name': 'Synthetic Row', 'focus': [{'programme': 'no/such'}]}, self.admin)[0], 422)
        st, j = self.post(path + 'edit', {'name': 'Synthetic Row', 'focus': [{'programme': 'health/mental-health-wellbeing', 'interest': ''}]}, self.admin)
        self.assertEqual(st, 200, j)
        st, j = self.post(path + 'approve', {}, self.admin)
        rec = self.live(j['member_id'])
        self.assertEqual((rec['name'], [f['programme'] for f in rec['focus']], rec['status']), ('Synthetic Row', ['health/mental-health-wellbeing'], 'card'))
        self.assertEqual(self.post(path + 'edit', {'name': 'Late', 'focus': []}, self.admin)[0], 409)


class PictureByTaps(Cards, BrowserArea):

    def test_a_member_and_an_editor_place_a_picture_with_taps_alone(self):
        photo = os.path.join(SHOTS, 'wide-gradient.png')
        with open(photo, 'wb') as f:
            f.write(png(800, 600, lambda y: bytes(v for x in range(800) for v in (x * 255 // 799, y * 255 // 599, 128))))
        for width in (390, 1440):
            with self.subTest(width=width):
                self.setUp()
                self.edit()
                sent = self.drive('picture_taps.js', part='member', width=width, member=self.member, photo=photo)['data']['sent']
                self.assertEqual(len(self.waiting()), 1)
                self.drive('picture_taps.js', part='queue', width=width, editor=self.editor, sent=sent)
                self.assertEqual(self.waiting(), [])
                self.assertTrue(self.live()['photo'])


class MemberCardsInTheBrowser(Cards, BrowserArea):

    def test_the_queue_the_members_page_and_the_admin_area(self):
        for width in (390, 1440):
            with self.subTest(width=width):
                self.setUpAgain(width)

    def setUpAgain(self, width):
        self.setUp()
        self.edit()
        self.send_picture()
        self.edit(bio='A bio that mentions crypto once.')
        subs = {'picture' if s['files'] else 'words': s['id'] for s in self.waiting()}
        self.drive('member_cards.js', part='queue', width=width, editor=self.editor, id='victoria', **subs)
        now = self.live()
        self.assertEqual((now['statement'], now['bio'], now.get('photo'), now['hidden_fields']), (OLD, WORDS['bio'], None, ['activities']))
        self.assertTrue(self.logged('picture_edited'))
        self.send_picture()
        self.drive('member_cards.js', part='own', width=width, member=self.member, id='victoria', password=TA.PASSWORD)
        self.app.store.add_pending_members([('Synthetik Row %d' % width, [])], 'sheet-%d.xlsx' % width, 'account:ada')
        self.drive('member_cards.js', part='area', width=width, admin=self.admin)
        self.assertEqual([r['name'] for r in self.app.store.pending_members()], ['Synthetic Row %d' % width])
        self.assertEqual(self.live()['hidden_fields'], [])
