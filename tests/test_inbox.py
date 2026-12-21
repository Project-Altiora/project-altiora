"""Members' inbox and contact requests: what creates a notification, the unread count, and every safeguard on
contact requests (off until the member switches it on and ticks I consent, at any age, screened by an editor first, no
contact details or links in the message, the honeypot and timing check, the limits, reporting, deleting and
retention). The server tests need PostgreSQL (ALTIORA_TEST_DATABASE_URL). Every name and message is synthetic."""
import base64
import datetime
import hashlib
import hmac
import json
import os
import time
import unittest

import tests.test_server as T
import tests.test_members as TM
from tests.helpers import REPO, TempContent, fixture, load, seed_cards
from tests.test_members import _listing, _skip_inherited, _values

SENDER = {'name': 'Synthetic Visitor', 'email': 'synthetic.visitor@example.org',
          'message': 'Hello, I read your statement and would like to ask about the robotics club.'}


class Build(unittest.TestCase):

    def setUp(self):
        self.tc = TempContent()

    def tearDown(self):
        self.tc.cleanup()

    def manifest(self):
        return load(os.path.join(self.tc.out, '.altiora-build.json'))

    def test_both_modules_are_off_by_default_and_leave_nothing_behind(self):
        mods = {m['id']: m for m in load(os.path.join(REPO, 'content', 'modules.json'))['modules']}
        for mid in ('inbox', 'contact-requests'):
            self.assertEqual((mods[mid]['enabled'], mods[mid]['status']), (False, 'review'))
        p = self.tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        m = self.manifest()
        self.assertEqual((m['inbox'], m['contact_requests']), (False, False))
        self.assertFalse(any(f.startswith(('assets/contact.', 'assets/account-more.')) for f in m['files']), m['files'])
        self.assertFalse(os.path.exists(os.path.join(self.tc.out, 'account', 'inbox')))
        self.assertNotIn('data-contact', open(os.path.join(self.tc.out, 'team', 'index.html'), encoding='utf-8').read())

    def test_contact_requests_need_the_inbox_and_the_inbox_needs_accounts(self):
        self.tc.disable_accounts()
        p = self.tc.build(env={'ALTIORA_ENABLE': 'contact-requests'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertEqual((self.manifest()['inbox'], self.manifest()['contact_requests']), (False, False))
        p = self.tc.build(env={'ALTIORA_ENABLE': 'inbox,contact-requests'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertEqual((self.manifest()['inbox'], self.manifest()['contact_requests']), (False, False))
        p = self.tc.build(env={'ALTIORA_ENABLE': 'accounts,inbox,contact-requests'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertEqual((self.manifest()['inbox'], self.manifest()['contact_requests']), (True, True))
        page = open(os.path.join(self.tc.out, 'account', 'index.html'), encoding='utf-8').read()
        self.assertIn('id="contact-settings"', page)
        self.assertIn('I consent to visitors asking to contact me', page)
        self.assertNotIn('18 or older', page)
        self.assertTrue(os.path.exists(os.path.join(self.tc.out, 'account', 'inbox', 'index.html')))


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the inbox and contact request tests')
@_skip_inherited
class Inbox(TM.Accounts.__bases__[0]):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        p = cls.tc.build('--preview', env={'ALTIORA_ENABLE': 'accounts,inbox,contact-requests'})
        assert p.returncode == 0, p.stdout + p.stderr
        cls.flags(inbox=True, contact_requests=True)

    @classmethod
    def flags(cls, **kw):
        path = os.path.join(cls.tc.out, '.altiora-build.json')
        m = load(path)
        m.update(kw)
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(m, f)

    def setUp(self):
        super().setUp()
        self.flags(inbox=True, contact_requests=True)
        for t in ('altiora_notifications', 'altiora_contact_requests', 'altiora_accounts', 'altiora_members', 'altiora_submissions',
                  'altiora_reports', 'altiora_listings', 'altiora_listing_history', 'altiora_member_history'):
            self.db('delete from %s' % t)
        seed_cards(self.app.store)

    # ------------------------------------------------------------------ helpers
    def stamp(self, age=30):
        t = str(int(time.time() - age))
        return t + '.' + hmac.new(self.app.secret, t.encode(), hashlib.sha256).hexdigest()[:24]

    def member(self, mid):
        self.account(mid)
        s = self.sign_in(mid)[2]
        st, j, _ = self.call('POST', '/api/account/profile', {'consent': True, 'values': _values()}, session=s)
        self.assertEqual(st, 200, j)
        return s

    def open_requests(self, mid):
        s = self.member(mid)
        st, j, _ = self.call('POST', '/api/account/contact-settings', {'requests': True, 'consent': True}, session=s)
        self.assertEqual(st, 200, j)
        return s

    def send(self, mid, **kw):
        body = dict(SENDER, started=self.stamp(), website='')
        body.update(kw)
        return self.call('POST', '/api/contact/%s' % mid, body)

    def inbox(self, s):
        st, j, _ = self.call('GET', '/api/account/inbox', session=s)
        self.assertEqual(st, 200, j)
        return j

    def kinds(self, s):
        return [x['kind'] for x in self.inbox(s)['items']]

    # ------------------------------------------------------------------ notifications
    def test_a_picture_approved_and_a_change_not_published_reach_the_members_inbox(self):
        s = self.member('simon')
        pics = {'full': base64.b64encode(fixture('avatar-512-exif.webp')).decode(),
                'small': base64.b64encode(fixture('avatar-128-exif.webp')).decode()}
        self.call('POST', '/api/account/photo', pics, session=s)
        es, _ = self.editor('sophia')
        sid = [x for x in self.call('GET', '/api/editor/queue', session=es)[1]['profiles_waiting'] if x['member_id'] == 'simon'][0]['id']
        self.assertEqual(self.call('POST', '/api/editor/submissions/%s/approve' % sid, session=es)[0], 200)
        self.call('POST', '/api/account/profile', {'values': _values(statement='This synthetic statement says shit to trigger the check.')}, session=s)
        sid = [x for x in self.call('GET', '/api/editor/queue', session=es)[1]['profiles_waiting'] if x['member_id'] == 'simon'][0]['id']
        self.assertEqual(self.call('POST', '/api/editor/submissions/%s/reject' % sid, session=es)[0], 200)
        self.assertEqual(self.kinds(s), ['profile_rejected', 'picture_approved'])
        self.assertEqual(self.call('GET', '/api/account/me', session=s)[1]['unread'], 2)

    def test_reading_the_inbox_clears_the_count_only_for_that_member(self):
        a, b = self.member('kole'), self.member('maven')
        for s, mid in ((a, 'kole'), (b, 'maven')):
            self.app.store.notify(self.app.store.account_for_member(mid), 'profile_approved')
        ids = [x['id'] for x in self.inbox(b)['items']]
        st, j, _ = self.call('POST', '/api/account/inbox/read', {'ids': ids}, session=a)
        self.assertEqual((st, j['unread']), (200, 1))
        self.assertEqual(self.call('GET', '/api/account/me', session=b)[1]['unread'], 1)
        st, j, _ = self.call('POST', '/api/account/inbox/read', {'all': True}, session=b)
        self.assertEqual(j['unread'], 0)
        self.assertEqual(self.call('POST', '/api/account/inbox/read', {'ids': 'all'}, session=b)[0], 422)
        self.assertEqual(self.call('GET', '/api/account/inbox')[0], 401)

    def test_editors_get_one_note_while_the_queue_waits_not_one_per_item(self):
        es, _ = self.editor('neer')
        self.member('jerry')
        for reason in ('First synthetic report.', 'Second synthetic report.'):
            self.call('POST', '/api/report', {'kind': 'profile', 'target': 'jerry', 'reason': reason})
        self.assertEqual(self.kinds(es).count('queue_waiting'), 1)
        self.call('POST', '/api/account/inbox/read', {'all': True}, session=es)
        self.call('POST', '/api/report', {'kind': 'profile', 'target': 'jerry', 'reason': 'Third synthetic report.'})
        self.assertEqual(self.kinds(es).count('queue_waiting'), 2)

    def test_a_report_tells_the_owner_without_saying_who_or_why(self):
        s = self.member('jerry')
        self.call('POST', '/api/report', {'kind': 'profile', 'target': 'jerry', 'reason': 'A synthetic reason the owner must not see.'})
        items = self.inbox(s)['items']
        self.assertEqual([x['kind'] for x in items], ['reported'])
        self.assertNotIn('must not see', json.dumps(items))

    def test_the_daily_check_tells_the_owner_their_listing_needs_a_check(self):
        s = self.member('agastya')
        self.call('POST', '/api/listings', {'record': _listing('inbox-listing'), 'verify': True, 'confirm': True}, session=s)
        self.assertGreaterEqual(self.app.sweep_listings(datetime.date.today() + datetime.timedelta(days=91)), 1)
        items = self.inbox(s)['items']
        self.assertEqual([(x['kind'], x['ref']) for x in items], [('listing_recheck', 'inbox-listing')])
        self.assertIn('overdue', items[0]['note'])

    def test_with_the_inbox_switched_off_nothing_is_stored(self):
        s = self.member('kimberly')
        self.flags(inbox=False, contact_requests=False)
        self.call('POST', '/api/report', {'kind': 'profile', 'target': 'kimberly', 'reason': 'A synthetic report.'})
        self.app.store.set_contact_consent(self.app.store.account_for_member('kimberly'), True)
        self.assertEqual(self.db('select count(*) from altiora_notifications')[0][0], 0)
        self.assertEqual(self.call('GET', '/api/contact/kimberly')[0], 404)
        self.assertEqual(self.call('POST', '/api/account/contact-settings', {'requests': True, 'consent': True}, session=s)[0], 404)

    # ------------------------------------------------------------------ contact requests: who can be contacted
    def test_contact_is_off_until_the_member_switches_it_on_and_ticks_i_consent(self):
        s = self.member('vidushi')
        self.assertEqual(self.call('GET', '/api/contact/vidushi')[0], 404)
        st, j, _ = self.call('POST', '/api/account/contact-settings', {'requests': True}, session=s)
        self.assertEqual((st, list(j['fields'])), (422, ['consent']))
        self.assertEqual(self.call('GET', '/api/contact/vidushi')[0], 404)
        st, j, _ = self.call('POST', '/api/account/contact-settings', {'requests': True, 'consent': True}, session=s)
        self.assertEqual(st, 200, j)
        st, j, _ = self.call('GET', '/api/contact/vidushi')
        self.assertEqual((st, j['screening']), (200, True))
        self.call('POST', '/api/account/profile', {'values': _values(bio='A changed synthetic introduction.')}, session=s)
        self.assertEqual(self.call('GET', '/api/contact/vidushi')[0], 200, 'editing the profile keeps the choice')
        self.call('POST', '/api/account/contact-settings', {'requests': False}, session=s)
        self.assertEqual(self.call('GET', '/api/contact/vidushi')[0], 404)
        self.assertFalse(self.call('GET', '/api/account/me', session=s)[1]['contact']['consent'])

    def test_an_editor_can_close_contact_for_a_member_and_suspended_accounts_take_none(self):
        self.open_requests('nidhi')
        es, _ = self.editor('ney')
        self.assertEqual(self.call('POST', '/api/editor/profiles/nidhi/hide', {'field': 'contact'}, session=es)[0], 200)
        self.assertEqual(self.call('GET', '/api/contact/nidhi')[0], 404)
        self.call('POST', '/api/editor/profiles/nidhi/show', {'field': 'contact'}, session=es)
        self.assertEqual(self.call('GET', '/api/contact/nidhi')[0], 200)
        self.db("update altiora_accounts set status = 'suspended' where member_id = 'nidhi'")
        self.assertEqual(self.call('GET', '/api/contact/nidhi')[0], 404)

    def test_the_built_team_page_gets_only_a_flag_never_an_address(self):
        self.open_requests('kole')
        self.send('kole')
        folder, cleanup = self.app.store.materialize(self.tc.content)
        try:
            text = ''.join(open(os.path.join(dp, f), encoding='utf-8', errors='ignore').read()
                           for dp, _, fs in os.walk(folder) for f in fs if f.endswith('.json'))
        finally:
            cleanup()
        self.assertIn('"contact_open": true', text)
        for secret in ('synthetic.visitor@example.org', 'synthetic.member@example.org', 'robotics club.'):
            self.assertNotIn(secret, text)

    # ------------------------------------------------------------------ contact requests: what is accepted
    def test_requests_wait_for_an_editor_then_reach_the_member_with_the_address_only_on_request(self):
        s = self.open_requests('maven')
        st, j, _ = self.send('maven')
        self.assertEqual(st, 200, j)
        self.assertIn('An editor reads every request first', j['message'])
        self.assertEqual(self.kinds(s), [])
        es, _ = self.editor('sophia')
        waiting = self.call('GET', '/api/editor/queue', session=es)[1]['contacts']
        self.assertEqual([(c['member_id'], c['status']) for c in waiting], [('maven', 'screening')])
        self.assertNotIn('synthetic.visitor@example.org', json.dumps(waiting))
        self.assertEqual(self.call('POST', '/api/editor/contacts/%d/release' % waiting[0]['id'], session=es)[0], 200)
        self.assertEqual(self.call('POST', '/api/editor/contacts/%d/release' % waiting[0]['id'], session=es)[0], 409)
        items = self.inbox(s)['items']
        self.assertEqual(items[0]['contact']['name'], 'Synthetic Visitor')
        self.assertNotIn('synthetic.visitor@example.org', json.dumps(items))
        rid = items[0]['contact']['id']
        st, j, _ = self.call('GET', '/api/account/contacts/%d/reply-email' % rid, session=s)
        self.assertEqual((st, j['email']), (200, 'synthetic.visitor@example.org'))
        other = self.member('michalina')
        self.assertEqual(self.call('GET', '/api/account/contacts/%d/reply-email' % rid, session=other)[0], 404)
        self.assertEqual(self.call('GET', '/api/account/contacts/%d/reply-email' % rid)[0], 401)

    def test_an_editor_can_decline_and_the_member_never_sees_it(self):
        s = self.open_requests('sam')
        self.send('sam')
        es, _ = self.editor('amaroo')
        rid = self.call('GET', '/api/editor/queue', session=es)[1]['contacts'][0]['id']
        self.assertEqual(self.call('POST', '/api/editor/contacts/%d/drop' % rid, session=es)[0], 200)
        self.assertEqual(self.kinds(s), [])
        self.assertEqual(self.call('GET', '/api/account/contacts/%d/reply-email' % rid, session=s)[0], 404)

    def test_phone_numbers_emails_and_links_in_the_message_are_refused(self):
        self.open_requests('kole')
        for bad in ({'message': 'Call me on +20 100 123 4567 any time you like.'},
                    {'message': 'Write to me at other.person@example.org about it.'},
                    {'message': 'Look at https://example.org for the details.'},
                    {'message': 'Look at example.com for the details please.'},
                    {'name': 'Synthetic https://example.org'},
                    {'email': 'not an address'},
                    {'message': 'Too short'}):
            self.app.limits.hits.clear()
            st, j, _ = self.send('kole', **bad)
            self.assertEqual(st, 422, (bad, j))
        self.assertEqual(self.db('select count(*) from altiora_contact_requests')[0][0], 0)

    def test_the_honeypot_and_a_form_sent_too_fast_store_nothing_but_look_the_same(self):
        self.open_requests('kole')
        for extra in ({'website': 'https://spam.example'}, {'started': self.stamp(age=1)}, {'started': 'forged.stamp'}):
            self.app.limits.hits.clear()
            st, j, _ = self.send('kole', **extra)
            self.assertEqual((st, j.get('ok')), (200, True), extra)
        self.assertEqual(self.db('select count(*) from altiora_contact_requests')[0][0], 0)
        self.app.limits.hits.clear()
        st, j, _ = self.send('kole', started=self.stamp(age=7 * 3600))
        self.assertEqual(st, 409)

    def test_one_connection_sends_three_an_hour_and_a_member_gets_ten_a_day(self):
        self.open_requests('kole')
        for _ in range(3):
            self.assertEqual(self.send('kole')[0], 200)
        self.assertEqual(self.send('kole')[0], 429)
        self.app.limits.hits.clear()
        self.db("insert into altiora_contact_requests (member_id, sender_name, reply_email, message, status, ip_key) "
                "select 'kole', 'Synthetic', 'synthetic.visitor@example.org', 'A synthetic message.', 'dropped', 'x' from generate_series(1, 7)")
        st, j, _ = self.send('kole')
        self.assertEqual(st, 429, j)
        self.assertIn('tomorrow', j['error'])

    def test_the_member_reports_or_deletes_a_request_and_old_ones_are_deleted(self):
        s = self.open_requests('jerry')
        es, _ = self.editor('victoria')
        for _ in range(2):
            self.send('jerry')
        for c in self.call('GET', '/api/editor/queue', session=es)[1]['contacts']:
            self.call('POST', '/api/editor/contacts/%d/release' % c['id'], session=es)
        a, b = [x['contact']['id'] for x in self.inbox(s)['items'] if x['kind'] == 'contact_request']
        st, j, _ = self.call('POST', '/api/account/contacts/%d/report' % a, session=s)
        self.assertEqual(st, 200, j)
        q = self.call('GET', '/api/editor/queue', session=es)[1]
        self.assertIn(('contact', str(a)), [(r['kind'], r['target']) for r in q['reports']])
        self.assertEqual([(c['id'], c['status']) for c in q['contacts']], [(a, 'reported')])
        self.assertEqual(self.call('POST', '/api/account/contacts/%d/delete' % b, session=s)[0], 200)
        self.assertEqual(self.db('select count(*) from altiora_contact_requests where id = %s', (b,))[0][0], 0)
        self.call('POST', '/api/editor/contacts/%d/drop' % a, session=es)
        self.db("update altiora_contact_requests set decided_on = now() - interval '2 days'")
        self.app.limits.hits.clear()
        self.send('jerry')
        self.db("update altiora_contact_requests set created = now() - interval '91 days' where status = 'screening'")
        self.send('jerry')
        self.assertEqual(self.app.store.purge_contacts(90), 2)
        self.assertEqual(self.db('select status from altiora_contact_requests'), [('screening',)])

    def test_a_request_without_screening_goes_straight_to_the_inbox_unless_it_has_flagged_words(self):
        s = self.open_requests('neer')
        path = os.path.join(self.tc.content, 'modules.json')
        before = open(path, encoding='utf-8').read()
        mods = json.loads(before)
        for m in mods['modules']:
            if m['id'] == 'contact-requests':
                m['policy'] = dict(m.get('policy') or {}, screening='flagged-only')
        try:
            with open(path, 'w', encoding='utf-8') as f:
                json.dump(mods, f)
            self.assertEqual(self.send('neer')[0], 200)
            self.assertEqual(self.kinds(s), ['contact_request'])
            self.send('neer', message='This synthetic message says shit to trigger the check.')
            self.assertEqual(self.db("select count(*) from altiora_contact_requests where status = 'screening'")[0][0], 1)
        finally:
            with open(path, 'w', encoding='utf-8') as f:
                f.write(before)

    def test_what_a_contact_request_stores(self):
        self.open_requests('kole')
        self.send('kole')
        cols = [r[0] for r in self.db("select column_name from information_schema.columns where table_schema = %s "
                                      "and table_name = 'altiora_contact_requests' order by ordinal_position", (self.schema,))]
        self.assertEqual(cols, ['id', 'member_id', 'sender_name', 'reply_email', 'message', 'status', 'ip_key', 'created',
                                'decided_by', 'decided_on'])
        ip = self.db('select ip_key from altiora_contact_requests')[0][0]
        self.assertNotIn('127.0.0.1', ip)
