import base64
import json
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from tests.helpers import fixture
from tests.test_members import _skip_inherited
from altiora import api

EMAIL = {'value': 'victoria@example.org', 'mine': True}
PICTURE = {'full': base64.b64encode(fixture('avatar-512-exif.webp')).decode(), 'small': base64.b64encode(fixture('avatar-128-exif.webp')).decode()}


def words(statement, show=False, **kw):
    v = {'name': 'Victoria', 'statement': statement, 'bio': '', 'activities': [], 'contact': {'email': dict(EMAIL, show=show), 'links': []}}
    v.update(kw)
    return {'values': v, 'consent': True}


OLD, NEW = 'The first synthetic statement, long enough.', 'The second synthetic statement, long enough.'
FLAGGED = 'A synthetic statement that mentions crypto once.'


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the waiting answer tests')
@_skip_inherited
class WaitingAnswers(TA.RoleLimits.__bases__[0]):

    def setUp(self):
        super().setUp()
        for table in ('altiora_submissions', 'altiora_members', 'altiora_member_history'):
            self.db('delete from %s' % table)
        self.member = self.make('victoria')
        self.editor = self.make('sophia', 'editor')

    def edit(self, body):
        st, j, _ = self.call('POST', '/api/account/profile', body, session=self.member)
        self.assertEqual(st, 200, j)
        return j

    def send_picture(self):
        st, j, _ = self.call('POST', '/api/account/photo', PICTURE, session=self.member)
        self.assertEqual(st, 200, j)

    def waiting(self):
        return [s for s in self.app.store.submissions('member-profile', 'waiting') if s['member_id'] == 'victoria']

    def decide(self, sid, act='approve'):
        return self.call('POST', '/api/editor/submissions/%s/%s' % (sid, act), {}, session=self.editor)

    def live(self):
        return self.app.store.get_member('victoria')

    def test_picture_then_edit_then_approve(self):
        self.edit(words(OLD, show=True))
        self.send_picture()
        sent = self.waiting()
        self.assertEqual([(set(s['values']), sorted(s['files'])) for s in sent], [({'consent'}, ['photo_full', 'photo_small'])])
        self.edit(words(NEW, bio='A newer introduction.', activities=['Chess club'], show=False))
        self.assertEqual([s['id'] for s in self.waiting()], [sent[0]['id']])
        self.assertEqual(self.decide(sent[0]['id'])[0], 200)
        now = self.live()
        self.assertEqual((now['statement'], now['bio'], now['activities']), (NEW, 'A newer introduction.', ['Chess club']))
        self.assertIs(now['contact']['email']['show'], False)
        self.assertTrue(now['photo'] and now['photo_small'])

    def test_email_switched_off_then_an_old_answer_approved(self):
        self.edit(words(OLD, show=True))
        self.edit(words(FLAGGED, show=True))
        old = self.waiting()[0]['id']
        self.edit(words(NEW, show=False))
        self.assertEqual(self.waiting(), [])
        self.assertEqual(self.decide(old)[0], 409)
        self.assertEqual((self.live()['statement'], self.live()['contact']['email']['show']), (NEW, False))

    def test_a_flagged_edit_and_a_picture_wait_side_by_side_and_each_brings_only_its_own(self):
        self.edit(words(OLD))
        self.edit(words(FLAGGED))
        self.send_picture()
        text, picture = sorted(self.waiting(), key=lambda s: bool(s['files']))
        self.assertEqual((text['values']['statement'], text['files']), (FLAGGED, {}))
        self.assertNotIn('statement', picture['values'])
        self.assertEqual(self.decide(picture['id'])[0], 200)
        self.assertEqual(self.live()['statement'], OLD)
        self.assertEqual(self.decide(text['id'])[0], 200)
        self.assertEqual(self.live()['statement'], FLAGGED)
        self.assertTrue(self.live()['photo'])

    def test_a_newer_flagged_edit_keeps_the_waiting_picture(self):
        self.edit(words(OLD))
        self.send_picture()
        self.edit(words(FLAGGED))
        self.edit(words(FLAGGED + ' Twice.'))
        self.send_picture()
        got = sorted((s['values'].get('statement', ''), len(s['files'])) for s in self.waiting())
        self.assertEqual(got, [('', 2), (FLAGGED + ' Twice.', 0)])

    def stored_before_this_change(self, statement, files=True, received="now() - interval '1 hour'"):
        rec = self.app.store.add_submission('member-profile', dict(words(statement, show=True)['values'], consent=True),
                                            {'photo_full': ('webp', fixture('avatar-512-exif.webp')), 'photo_small': ('webp', fixture('avatar-128-exif.webp'))} if files else {},
                                            member_id='victoria')
        self.db('update altiora_submissions set received = %s where id = %%s' % received, (rec['id'],))
        self.db("update altiora_submissions set status = 'waiting' where id = %s", (rec['id'],))
        return rec['id']

    def test_answers_stored_with_a_full_copy_before_this_change_never_bring_old_words_back(self):
        self.edit(words(OLD, show=True))
        self.edit(words(NEW, show=False))
        with_picture = self.stored_before_this_change(OLD)
        self.assertEqual(self.decide(with_picture)[0], 200)
        self.assertEqual((self.live()['statement'], self.live()['contact']['email']['show']), (NEW, False))
        self.assertTrue(self.live()['photo'])
        only_words = self.stored_before_this_change(OLD, files=False)
        st, j, _ = self.decide(only_words)
        self.assertEqual(st, 409)
        self.assertIn('newer', j.get('message') or j.get('error'))
        self.assertEqual(self.live()['statement'], NEW)

    def test_the_first_live_edit_also_counts_as_newer(self):
        old = self.stored_before_this_change(OLD, files=False, received="now() - interval '2 days'")
        self.app.store.put_member('victoria', dict(words(NEW)['values'], id='victoria', status='published', edited_by_member=True,
                                                   approved_on=api.today().isoformat()), {}, by='account:victoria', action='member-edit')
        self.assertEqual(self.decide(old)[0], 409)
        self.assertEqual(self.live()['statement'], NEW)

    def test_restore_brings_back_words_and_keeps_todays_contact_and_visibility(self):
        self.edit(words(OLD, show=True, activities=['Debate']))
        self.edit(words(NEW, show=False))
        rec = self.live()
        self.app.store.put_member('victoria', dict(rec, hidden_fields=['activities'], focus=[{'programme': 'x'}]), {}, by='t', action='editor-hide')
        st, j, _ = self.call('GET', '/api/editor/profiles/victoria/history', session=self.editor)
        first = next(x for x in j['history'] if x['record']['statement'] == OLD)
        st, j, _ = self.call('POST', '/api/editor/profiles/victoria/restore', {'history_id': first['id']}, session=self.editor)
        self.assertEqual(st, 200, j)
        now = self.live()
        self.assertEqual((now['statement'], now['activities']), (OLD, ['Debate']))
        self.assertIs(now['contact']['email']['show'], False)
        self.assertEqual((now['hidden_fields'], now['focus']), (['activities'], [{'programme': 'x'}]))

    def test_an_approval_never_loses_an_edit_made_at_the_same_moment(self):
        self.edit(words(OLD))
        self.send_picture()
        sid = self.waiting()[0]['id']
        real, done = self.app.store.approve_member, []

        def late(*a, **kw):
            if not done:
                done.append(1)
                self.edit(words(NEW))
            return real(*a, **kw)
        self.app.store.approve_member = late
        try:
            self.assertEqual(self.decide(sid)[0], 200)
        finally:
            del self.app.store.approve_member
        self.assertEqual(self.live()['statement'], NEW)
        self.assertTrue(self.live()['photo'])

    def test_a_damaged_picture_is_refused_in_words(self):
        self.edit(words(OLD))
        bad = base64.b64encode(b'not a picture at all').decode()
        st, j, _ = self.call('POST', '/api/account/photo', {'full': bad, 'small': bad}, session=self.member)
        self.assertEqual(st, 422, j)
        self.assertIn('The picture could not be used', j['error'])

    def test_the_queue_names_a_picture_answer_by_the_members_card(self):
        self.edit(words(OLD))
        self.send_picture()
        q = self.call('GET', '/api/editor/queue', session=self.editor)[1]
        self.assertEqual((q['profiles_waiting'][0]['shown_name'], json.dumps(q['profiles_waiting'][0]['values'])), ('Victoria', '{"consent": true}'))
        a = self.call('GET', '/api/manage/answers', session=self.editor)[1]
        self.assertEqual(a['submissions'][0]['shown_name'], 'Victoria')


if __name__ == '__main__':
    unittest.main()
