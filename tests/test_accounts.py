import json
import os
import re
import threading
import time
import unittest

import tests.test_admin_area as TA
import tests.test_rebuild as RB
import tests.test_server as T
from tests.browser_kit import BrowserArea
from tests.test_members import _skip_inherited
from altiora import accounts as A

PASSWORD = TA.PASSWORD
LINK = re.compile(r'^/account/setup/#t=([A-Za-z0-9_-]{30,})$')


class People:

    def setUp(self):
        super().setUp()
        for table in ('altiora_sessions', 'altiora_account_links', 'altiora_accounts', 'altiora_login_attempts', 'altiora_submissions',
                      'altiora_member_media', 'altiora_members', 'altiora_member_history', 'altiora_pending_members', 'altiora_events',
                      'altiora_team_places'):
            self.db('delete from ' + table)
        self.app.limits.hits.clear()
        self.card('ada', 'Synthetic Ada')
        self.admin = self.make('ada', 'admin')

    def card(self, mid, name, **more):
        self.app.store.put_member(mid, dict({'id': mid, 'name': name, 'status': 'card', 'focus': []}, **more), {})

    def post(self, path, body=None, session=None):
        return self.call('POST', path, body or {}, session=session or self.admin)[:2]

    def row(self, mid, session=None):
        return {c['id']: c for c in self.call('GET', '/api/manage/roster', session=session or self.admin)[1]['cards']}[mid]

    def setup(self, path, password=PASSWORD):
        return self.call('POST', '/api/account/setup', {'password': password}, token=LINK.match(path).group(1))[:2]

    def works(self, path):
        return self.call('GET', '/api/account/setup', token=LINK.match(path).group(1))[0] == 200

    def count(self, table):
        return self.db('select count(*) from ' + table)[0][0]

    def log(self, **ask):
        st, j = self.post('/api/manage/log', ask)
        self.assertEqual(st, 200, j)
        return j['rows']

    def at_once(self, *calls):
        out, gate = [None] * len(calls), threading.Barrier(len(calls))

        def run(i, fn):
            gate.wait()
            out[i] = fn()
        threads = [threading.Thread(target=run, args=x) for x in enumerate(calls)]
        [t.start() for t in threads]
        [t.join() for t in threads]
        return out


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the account tests')
@_skip_inherited
class Accounts(People, TA.RoleLimits.__bases__[0]):

    def test_the_roster_shows_the_link_state_and_the_right_next_step(self):
        self.card('pat', 'Synthetic Pat')
        self.assertEqual((self.row('pat')['link_text'], self.row('pat')['next']), ('No link', 'account'))
        path = self.post('/api/manage/accounts', {'member_id': 'pat'})[1]['path']
        r = self.row('pat')
        self.assertEqual((r['link']['state'], r['next']), ('waiting', 'password'))
        self.assertRegex(r['link_text'], r'^Waiting until \d{1,2} [A-Z][a-z]+ \d{4}$')
        self.db("update altiora_account_links set expires = now() - interval '1 day' where account_id = 'pat'")
        r = self.row('pat')
        self.assertEqual((r['link']['state'], r['next']), ('expired', 'link'))
        self.assertIn('has expired', r['next_text'])
        path = self.post('/api/manage/accounts/pat/setup-link')[1]['path']
        self.assertEqual(self.setup(path)[0], 200)
        r = self.row('pat')
        self.assertEqual((r['link']['state'], r['next']), ('used', 'profile'))
        self.app.store.add_submission('member-profile', {'name': 'Synthetic Pat', 'statement': 'Words that wait for an editor.', 'bio': '', 'consent': True},
                                      {}, member_id='pat', part='words')
        r = self.row('pat')
        self.assertEqual((r['next'], r['waits']), ('waiting', ['words']))
        self.assertIn('New words wait for an editor', r['next_text'])
        self.assertEqual(self.post('/api/manage/accounts/pat/suspend', {'reason': 'Synthetic reason'})[0], 200)
        self.assertEqual(self.row('pat')['next'], 'suspended')
        self.assertEqual(self.post('/api/manage/accounts/pat/setup-link')[0], 409)

    def test_every_card_gets_an_account_and_a_link_in_one_action_or_none_does(self):
        for mid in ('pat', 'quinn', 'robin'):
            self.card(mid, 'Synthetic ' + mid.title())
        without = self.call('GET', '/api/manage/roster', session=self.admin)[1]['without']
        self.assertEqual(sorted(without), ['pat', 'quinn', 'robin'])
        self.assertEqual(self.post('/api/manage/accounts/everyone', {'members': ['pat']})[0], 409)
        self.assertEqual((self.count('altiora_accounts'), self.log(kind='accounts', person='pat')), (1, []))
        got = self.at_once(*[lambda: self.post('/api/manage/accounts/everyone', {'members': without})] * 3)
        self.assertEqual(sorted(st for st, _ in got), [200, 409, 409], got)
        links = next(j for st, j in got if st == 200)['links']
        self.assertEqual(sorted(x['account'] for x in links), ['pat', 'quinn', 'robin'])
        self.assertTrue(all(self.works(x['path']) for x in links))
        self.assertEqual((self.count('altiora_accounts'), self.count("altiora_account_links where account_id <> 'ada'")), (4, 3))

    def test_an_account_and_its_link_are_made_together_or_not_at_all(self):
        self.card('pat', 'Synthetic Pat')
        self.db("create function altiora_refuse() returns trigger language plpgsql as $$ begin raise exception 'synthetic'; end $$")
        self.db('create trigger altiora_refuse before insert on altiora_account_links for each row execute function altiora_refuse()')
        try:
            self.assertEqual(self.post('/api/manage/accounts', {'member_id': 'pat'})[0], 500)
        finally:
            self.db('drop function altiora_refuse cascade')
        self.assertIsNone(self.app.store.get_account('pat'))
        self.assertEqual(self.post('/api/manage/accounts', {'member_id': 'pat'})[0], 200)

    def test_pressing_twice_never_shows_a_link_that_is_already_off(self):
        self.card('pat', 'Synthetic Pat')
        got = self.at_once(*[lambda: self.post('/api/manage/accounts', {'member_id': 'pat'})] * 3)
        self.assertEqual(sorted(st for st, _ in got), [200, 409, 409])
        self.assertTrue(self.works(next(j for st, j in got if st == 200)['path']))
        seen = self.row('pat')['link']['ref']
        got = self.at_once(*[lambda: self.post('/api/manage/accounts/pat/setup-link', {'seen': seen})] * 3)
        self.assertEqual(sorted(st for st, _ in got), [200, 409, 409])
        self.assertTrue(self.works(next(j for st, j in got if st == 200)['path']))
        self.assertIn('that one still works', next(j for st, j in got if st == 409)['error'])
        body = {'name': 'Synthetic Sam', 'username': 'sam'}
        got = self.at_once(*[lambda: self.post('/api/manage/members', body)] * 3)
        self.assertEqual(sorted(st for st, _ in got)[0], 200)
        self.assertEqual([st for st, _ in got].count(200), 1, got)
        self.assertTrue(self.works(next(j for st, j in got if st == 200)['path']))
        self.assertEqual([m for m in self.app.store.members() if 'sam' in m], ['sam'])

    def test_the_admin_chooses_the_username(self):
        ask = lambda name: self.post('/api/manage/members/username', {'name': name})[1]['username']
        self.assertEqual([ask(n) for n in ('Synthetic Ada', 'Ada', 'Zoë Núñez', '王伟', '')], ['synthetic-ada', 'ada-2', 'zoe-nunez', '', ''])
        arabic = [ask(n) for n in ('محمد', 'فاطمة الزهراء', 'نور')]
        self.assertEqual(arabic, ['mhmd', 'fatma-al-zhra', 'nwr'])
        for username, why in (('', 'Choose a username'), ('Two Words!', 'small letters'), ('-a', 'small letters'), ('ada', 'already has'),
                              ('main', 'uses this word'), ('admin', 'uses this word'), ('sam-20090412', 'at most 4 numbers'), ('x' * 31, 'small letters')):
            st, j = self.post('/api/manage/members', {'name': 'Synthetic Sam', 'username': username})
            self.assertEqual(st, 422, username)
            self.assertIn(why, j['fields']['username'])
        self.assertEqual(self.post('/api/manage/members', {'name': '王伟'})[0], 422)
        st, j = self.post('/api/manage/members', {'name': 'محمد', 'username': ' Mohamed '})
        self.assertEqual((st, j['account'], j['name']), (200, 'mohamed', 'محمد'))
        self.assertEqual(self.setup(j['path'])[1]['username'], 'mohamed')

    def test_no_username_clashes_with_an_id_the_team_page_uses(self):
        from altiora.account_desk import RESERVED
        with open(os.path.join(self.app.site, 'team', 'index.html'), encoding='utf-8') as f:
            page = f.read()
        people = set(re.findall(r'<article class="member" id="([^"]+)"', page))
        used = {i for i in re.findall(r'\bid="([^"]+)"', page) if re.fullmatch(r'[a-z0-9-]{1,30}', i) and not i.startswith('name-')} - people
        self.assertEqual(used - RESERVED, set())

    def test_everyone_waiting_is_approved_together_or_nobody_is(self):
        st = self.app.store
        st.add_pending_members([('Synthetic Kim', []), ('سارة', []), ('Synthetic Lee', [])], 'sheet.xlsx', 'account:ada')
        rows = self.call('GET', '/api/manage/pending', session=self.admin)[1]['pending']
        self.assertEqual([r['username'] for r in rows], ['synthetic-kim', 'sara', 'synthetic-lee'])
        send = [{'id': r['id'], 'name': r['name'], 'username': r['username']} for r in rows]
        bad = [dict(send[0]), dict(send[1], username='ada'), dict(send[2], username=send[0]['username'])]
        code, j = self.post('/api/manage/pending/approve', {'rows': bad})
        self.assertEqual((code, sorted(j['fields'])), (422, sorted([str(send[1]['id']), str(send[2]['id'])])))
        st.edit_pending_member(rows[2]['id'], 'Synthetic Leigh', [], 'account:ada')
        self.assertEqual(self.post('/api/manage/pending/approve', {'rows': send})[0], 409)
        self.assertEqual((len(st.members()), self.count('altiora_accounts'), len(st.pending_members())), (1, 1, 3))
        send[2]['name'] = 'Synthetic Leigh'
        got = self.at_once(*[lambda: self.post('/api/manage/pending/approve', {'rows': send})] * 3)
        self.assertEqual([c for c, _ in got].count(200), 1, got)
        links = next(j for c, j in got if c == 200)['links']
        self.assertEqual([x['name'] for x in links], ['Synthetic Kim', 'سارة', 'Synthetic Leigh'])
        self.assertTrue(all(self.works(x['path']) for x in links))
        self.assertEqual((len(st.members()), self.count('altiora_accounts'), len(st.pending_members())), (4, 4, 0))

    def test_suspending_needs_a_reason_and_ends_every_session(self):
        self.card('pat', 'Synthetic Pat')
        first = self.make('pat', 'editor')
        self.assertEqual(self.post('/api/manage/accounts/pat/suspend', {'reason': '  '})[0], 422)
        self.assertEqual(self.call('GET', '/api/manage/roster', session=first)[0], 200)
        st, j = self.post('/api/manage/accounts/pat/suspend', {'reason': 'Left the team'})
        self.assertEqual(st, 200)
        self.assertIn('Synthetic Pat is suspended', j['message'])
        self.assertEqual(self.call('GET', '/api/account/me', session=first)[0], 401)
        self.assertEqual(self.sign_in('pat')[0], 401)
        self.assertEqual(self.row('pat')['account']['suspended_reason'], 'Left the team')
        self.card('quinn', 'Synthetic Quinn')
        self.assertNotIn('suspended_reason', self.row('pat', self.make('quinn', 'editor'))['account'])
        self.assertEqual(self.post('/api/manage/accounts/pat/restore')[0], 200)
        self.assertEqual(self.app.store.get_account('pat')['status'], 'active')

    def test_no_change_leaves_the_site_without_a_usable_admin(self):
        self.card('bob', 'Synthetic Bob')
        for act, body in (('suspend', {'reason': 'x'}), ('role', {'role': 'member'}), ('two-step-off', {})):
            for a in A.usable_admins(self.app.store.accounts(), True):
                self.app.store.unsuspend(a)
            self.app.store.unsuspend('ada'), self.app.store.unsuspend('bob')
            self.db('delete from altiora_login_attempts')
            one, two = self.make('ada', 'admin'), self.make('bob', 'admin')
            got = self.at_once(lambda: self.post('/api/manage/accounts/bob/' + act, body, one), lambda: self.post('/api/manage/accounts/ada/' + act, body, two))
            self.assertEqual(len(A.usable_admins(self.app.store.accounts(), True)), 1, (act, got))
            self.assertLessEqual([c for c, _ in got].count(200), 1, got)

    def test_an_admin_clears_a_lock_and_signs_everyone_out(self):
        self.card('pat', 'Synthetic Pat')
        pat = self.make('pat')
        for _ in range(5):
            self.assertEqual(self.sign_in('pat', 'wrong password here')[0], 401)
        self.assertEqual(self.sign_in('pat')[0], 429)
        self.assertRegex(self.row('pat')['locked_until'], r'^20\d\d-')
        st, j = self.post('/api/manage/accounts/pat/unlock')
        self.assertEqual((st, self.row('pat')['locked_until']), (200, ''))
        self.assertEqual(self.sign_in('pat')[0], 200)
        st, j = self.post('/api/manage/sign-out-everyone')
        self.assertEqual(st, 200)
        self.assertEqual([self.call('GET', '/api/account/me', session=s)[0] for s in (pat, self.admin)], [401, 200])

    def test_the_admin_also_clears_the_lock_on_the_password_a_member_types_while_signed_in(self):
        self.card('pat', 'Synthetic Pat')
        pat = self.make('pat')
        change = lambda now: self.post('/api/account/password', {'current': now, 'new': 'a second long password'}, session=pat)[0]
        self.assertEqual([change('wrong password here') for _ in range(5)], [403] * 5)
        self.assertEqual(change(PASSWORD), 429)
        self.assertEqual(self.row('pat')['locked_until'], '')
        self.assertEqual(self.post('/api/manage/accounts/pat/unlock')[0], 200)
        self.assertEqual(change(PASSWORD), 200)
        said = lambda kind: [r['what'] for r in self.log(kind=kind, person='pat')]
        self.assertEqual(said('sign-ins').count('Typed a wrong password while signed in.'), 5)
        self.assertEqual(said('sign-ins').count('Typed their password again before a change to their account.'), 1)
        self.assertFalse([s for s in said('changes') + said('accounts') if s.startswith('Typed ')])
        self.assertTrue(all(r['who'] == 'Synthetic Pat' for r in self.log(kind='sign-ins', person='pat') if r['what'].startswith('Typed ')))

    def test_every_change_by_an_admin_is_in_the_log_with_their_name(self):
        self.card('pat', 'Synthetic Pat')
        self.make('pat', 'editor')
        self.db('delete from altiora_events')
        for path, body in (('accounts/pat/two-step-off', {}), ('accounts/pat/role', {'role': 'member'}), ('accounts/pat/setup-link', {}),
                           ('accounts/pat/suspend', {'reason': 'x'}), ('accounts/pat/restore', {}), ('accounts/pat/unlock', {}),
                           ('site/rebuild', {}), ('sign-out-everyone', {}), ('members', {'name': 'Synthetic Sam', 'username': 'sam'})):
            self.assertEqual(self.post('/api/manage/' + path, body)[0], 200, path)
        sid = self.app.store.add_submission('member-profile', {'name': 'Synthetic Pat', 'statement': 'Words that wait.', 'consent': True}, {}, member_id='pat', part='words')
        sid = sid if isinstance(sid, str) else sid['id']
        self.assertEqual(self.post('/api/manage/answers/%s/delete' % sid)[0], 200)
        rows = [r for r in self.log(kind='all') if not r['what'].startswith('Sent ')]
        self.assertEqual({r['who'] for r in rows}, {'Synthetic Ada'}, rows)
        said = [r['what'] for r in rows]
        for text in ('Turned off two-step sign-in for Synthetic Pat.', 'Made Synthetic Pat a member.', 'Suspended the account of Synthetic Pat.',
                     'Cleared the sign-in lock of Synthetic Pat.', 'Pressed Rebuild site now.', 'Signed everyone out on every device.',
                     'Added a card for Synthetic Sam.', 'Deleted what Synthetic Pat had sent.'):
            self.assertIn(text, said)

    def test_the_log_can_be_filtered_and_never_shows_what_a_stranger_typed(self):
        self.card('pat', 'Synthetic Pat')
        self.make('pat')
        self.sign_in('my-secret-password', 'x' * 14)
        whole = json.dumps(self.log(kind='all')) + json.dumps(self.log(kind='sign-ins'))
        self.assertNotIn('my-secret-password', whole)
        self.assertIn('Someone typed a username that does not exist.', whole)
        self.assertTrue(all('igned in' in r['what'] or 'sign-in' in r['what'] or 'username' in r['what'] for r in self.log(kind='sign-ins')))
        self.assertTrue(self.log(kind='accounts', person='pat'))
        self.assertTrue(all('Pat' in r['what'] or r['who'] == 'Synthetic Pat' for r in self.log(kind='all', person='pat')))
        self.db("update altiora_events set at = '2026-01-05 23:30+00' where id = (select max(id) from altiora_events where event = 'account-created')")
        self.assertEqual(len(self.log(kind='all', **{'from': '2026-01-05', 'to': '2026-01-05'})), 1)
        self.assertEqual(self.log(kind='all', to='2026-01-04'), [])
        self.assertEqual(self.log(kind='all', to='9999-12-31'), self.log(kind='all'))
        for body in ({'kind': 'other'}, {'from': 'yesterday'}):
            self.assertEqual(self.post('/api/manage/log', body)[0], 422)
        for _ in range(60):
            self.app.store.log('site-rebuilt', by='account:ada')
        st, j = self.post('/api/manage/log', {'kind': 'site'})
        self.assertEqual((len(j['rows']), j['more']), (50, True))
        older = self.log(kind='site', before=j['rows'][-1]['id'])
        self.assertEqual(len(older), 10)
        self.card('quinn', 'Synthetic Quinn')
        self.assertEqual(self.post('/api/manage/log', {}, self.make('quinn', 'editor'))[0], 403)


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the account tests')
@_skip_inherited
class FromAddMemberToTheTeamPage(RB.Failing, People, TA.RoleLimits.__bases__[0]):

    def page(self):
        st, _, r = self.req('GET', '/team/')
        self.assertEqual(st, 200)
        with open(os.path.join(self.app.site, 'team', 'index.html'), encoding='utf-8') as f:
            return f.read()

    def test_a_new_member_reaches_the_built_team_page(self):
        st, j = self.post('/api/manage/members', {'name': 'Synthetic Newcomer', 'username': 'newcomer'})
        self.assertEqual(st, 200, j)
        first = j['path']
        self.assertEqual(self.post('/api/manage/site/rebuild')[1]['ok'], True)
        self.assertNotIn('Synthetic Newcomer', self.page())

        second = self.post('/api/manage/accounts/newcomer/setup-link')[1]['path']
        st, j = self.setup(first)
        self.assertEqual((st, j['reason']), (403, 'revoked'))
        self.assertEqual(j['error'], 'This setup link has been replaced or switched off. Ask the team for a new one.')
        self.db("update altiora_account_links set expires = now() - interval '1 minute' where account_id = 'newcomer' and not revoked")
        st, j = self.setup(second)
        self.assertEqual((st, j['reason'], j['error']), (403, 'expired', 'This setup link has expired. Ask the team for a new one.'))
        third = self.post('/api/manage/accounts/newcomer/setup-link')[1]['path']
        self.assertEqual(self.setup(third, 'short')[0], 422)
        st, j = self.setup(third)
        self.assertEqual((st, j['username']), (200, 'newcomer'))
        st, j = self.setup(third)
        self.assertEqual((st, j['reason']), (403, 'used'))
        self.assertIn('already been used', j['error'])

        st, j, member, _ = self.sign_in('newcomer')
        self.assertEqual(st, 200, j)
        values = {'name': 'Synthetic Newcomer', 'statement': 'A synthetic statement that is long enough.', 'bio': 'A synthetic introduction.',
                  'activities': ['Synthetic chess club']}
        st, j = self.post('/api/account/profile', {'values': values}, member)
        self.assertEqual((st, 'consent' in j['fields']), (422, True))
        self.assertNotIn('Synthetic Newcomer', self.page())
        st, j = self.post('/api/account/profile', {'values': values, 'consent': True}, member)
        self.assertEqual((st, j['message']), (200, 'Saved. Your profile is updated on the site.'))
        page = self.page()
        self.assertIn('<article class="member" id="newcomer">', page)
        for text in ('Synthetic Newcomer', values['statement'], 'Synthetic chess club'):
            self.assertIn(text, page)
        self.assertEqual(self.row('newcomer')['next'], 'programme')
        st, j = self.post('/api/manage/cards/newcomer/programmes', {'focus': [{'programme': 'health/mental-health-wellbeing'}]})
        self.assertEqual(st, 200, j)
        page = self.page()
        self.assertLess(page.index('id="group.mental-health-wellbeing"'), page.index('id="newcomer"'))
        self.assertEqual(self.row('newcomer')['next'], 'picture')


class AccountsInTheBrowser(People, BrowserArea):

    def test_accounts_usernames_links_and_the_log(self):
        for width in (390, 1440):
            with self.subTest(width=width):
                self.setUp()
                for mid in ('pat', 'quinn', 'robin', 'locked'):
                    self.card(mid, 'Synthetic ' + mid.title())
                self.make('locked')
                for _ in range(5):
                    self.sign_in('locked', 'wrong password here')
                self.app.store.add_pending_members([('Synthetic Kim', []), ('Synthetic Quinn', []), ('سارة تجريبية', [])], 'sheet.xlsx', 'account:ada')
                self.drive('accounts_admin.js', width=width, admin=self.admin, username='mohamed', rebuilt='The site was rebuilt from the newest records.')
                accounts = {a['id']: a for a in self.app.store.accounts()}
                self.assertEqual(sorted(accounts), ['ada', 'kim', 'locked', 'mohamed', 'pat', 'quinn', 'robin', 'sara-tjrybya'])
                self.assertEqual((accounts['pat']['role'], accounts['pat']['status']), ('editor', 'active'))
                self.assertEqual([p['name'] for p in self.app.store.pending_members()], ['Synthetic Quinn'])


if __name__ == '__main__':
    unittest.main()
