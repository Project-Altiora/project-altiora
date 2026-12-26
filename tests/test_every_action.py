import datetime
import os
import unittest

import tests.test_accounts as TC
import tests.test_admin_area as TA
import tests.test_server as T
from tests.browser_kit import BrowserArea
from tests.test_members import _listing, _skip_inherited

FAR = (datetime.date.today() + datetime.timedelta(days=60)).isoformat()
PAST = (datetime.date.today() - datetime.timedelta(days=3)).isoformat()


def sheet():
    row = TA.opp_row()
    line = lambda cells: ','.join('"%s"' % str(c).replace('"', '""') for c in cells)
    return line(row) + '\n' + line(row.values()) + '\n'


class Desk(TC.People):

    def listing(self, lid, by, status='published', deadline=FAR, held=False):
        rec = _listing(lid, title='Synthetic ' + lid.replace('-', ' '), status=status,
                       dates={'opens': None, 'deadline': {'date': deadline, 'time': '23:59', 'tz': 'UTC'}, 'rolling': False, 'starts': None, 'ends': None, 'notes': ''})
        rec['checks']['next_check_by'] = FAR
        self.app.store.put_listing(lid, rec, 'member', by, by)
        if held:
            self.assertEqual(self.post('/api/editor/listings/%s/hide' % lid, {'reason': 'Synthetic reason'})[0], 200)


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the tests of what each page counts')
@_skip_inherited
class WhatWaits(Desk, TA.RoleLimits.__bases__[0]):

    def setUp(self):
        super().setUp()
        self.db('delete from altiora_listing_history')
        self.db('delete from altiora_listings')

    def test_your_account_counts_what_waits_for_an_editor(self):
        self.card('pat', 'Synthetic Pat')
        member = self.make('pat')
        self.listing('one', 'account:pat', status='review')
        self.app.store.add_submission('member-profile', {'name': 'Synthetic Pat', 'statement': 'Words that wait.', 'bio': '', 'consent': True}, {}, member_id='pat', part='words')
        self.app.store.add_pending_members([('Synthetic Kim', [])], 'sheet.csv', 'account:ada')
        me = lambda session: self.call('GET', '/api/account/me', session=session)[1]
        todo = me(self.admin)['to_do']
        self.assertEqual((todo['answers'], todo['listings'], todo['members']), (1, 1, 1))
        self.assertIsNone(me(member)['to_do'])

    def test_a_member_sees_the_listing_the_sweep_took_down_and_the_one_the_build_skipped(self):
        self.card('pat', 'Synthetic Pat')
        self.card('kim', 'Synthetic Kim')
        member, other = self.make('pat'), self.make('kim')
        self.listing('due', 'account:pat')
        self.listing('fine', 'account:pat')
        self.db("update altiora_listings set record = jsonb_set(record, '{checks,next_check_by}', '\"%s\"') where id = 'due'" % PAST)
        self.assertEqual(self.app.store.get_listing('due')['status'], 'published')
        self.app.sweep_listings()
        me = lambda session: self.call('GET', '/api/account/me', session=session)[1]['listings']
        self.assertEqual((me(member)['taken_down'], me(other)['taken_down']), (1, 0))
        self.app.builds.left_out = [{'record': 'opportunities/fine', 'why': 'synthetic reason'}]
        self.assertEqual((me(member)['left_out'], me(other)['left_out']), (1, 0))


class EveryAction(Desk, BrowserArea):

    def test_each_one_says_when_it_fails_and_cannot_be_sent_twice(self):
        self.db('delete from altiora_listing_history')
        self.db('delete from altiora_listings')
        for mid in ('pat', 'quinn', 'robin'):
            self.card(mid, 'Synthetic ' + mid.title())
        for mid in ('pat', 'robin'):
            self.make(mid)
        for _ in range(5):
            self.sign_in('robin', 'wrong password here')
        st = self.app.store
        st.add_pending_members([('Synthetic Kim', []), ('Synthetic Lee', [])], 'sheet.csv', 'account:ada')
        for text in ('Words that were decided.', 'Words that wait.'):
            sid = st.add_submission('member-profile', {'name': 'Synthetic Pat', 'statement': text, 'bio': '', 'consent': True}, {}, member_id='pat', part='words')['id']
            if 'decided' in text:
                self.assertEqual(self.post('/api/manage/answers/%s/reject' % sid)[0], 200)
        self.listing('live-one', 'account:ada')
        self.listing('waiting-one', 'account:pat', status='review')
        self.listing('closed-one', 'account:pat', status='review', deadline=PAST)
        self.listing('held-one', 'account:pat', held=True)
        self.listing('archived-one', 'account:pat')
        self.assertEqual(self.post('/api/editor/listings/archived-one/archive', {'confirm': 'archived-one'})[0], 200)
        self.db("insert into altiora_reports (kind, target, reason, ip_key) values ('profile', 'pat', 'Synthetic report', 'x')")
        area = {'name': 'admin area', 'url': '/account/admin/', 'ready': '#roster tbody tr'}
        got = self.drive('every_action.js', session=self.admin, sheet=sheet(), starts=[
            area, dict(area, name='import', file=True, only='input-preview'),
            {'name': 'queue', 'url': '/account/editor/', 'ready': '#listings .listing-row'},
            {'name': 'listings', 'url': '/account/listings/', 'ready': '#mine .listing-row'},
            {'name': 'account', 'url': '/account/', 'ready': '#me:not([hidden])'}])
        if os.environ.get('ALTIORA_SAY'):
            print('\n'.join(['SENT'] + sorted(got['data']['sent']) + ['QUIET'] + sorted(got['data']['quiet'])))
        self.assertGreater(len(got['data']['sent']), 40)

    def test_no_button_is_dead_while_the_lists_did_not_load(self):
        self.card('pat', 'Synthetic Pat')
        got = self.drive('lists_lost.js', session=self.admin, pages=['/account/admin/', '/account/editor/', '/account/listings/', '/account/'])
        self.assertGreater(len(got['data']['pressed']), 10)


if __name__ == '__main__':
    unittest.main()
