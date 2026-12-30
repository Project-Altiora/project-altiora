import contextlib
import io
import json
import os
import re
import sys
import unittest
import urllib.parse
from unittest import mock

import tests.test_accounts as TC
import tests.test_admin_area as TA
import tests.test_server as T
from tests.browser_kit import BrowserArea
from tests.helpers import REPO, TempContent, load
from tests.test_members import _skip_inherited
from altiora import accounts as A
from altiora import manage
from altiora import server as SRV
from altiora.store import LastAdmin

sys.path.insert(0, os.path.join(REPO, 'tools'))
import members as CLI  # noqa: E402

PASSWORD = TA.PASSWORD
SAID = re.compile(r'two[\s-]?(step|factor)|2fa|authenticator|six[\s-]digit|one-time-code', re.I)
KEPT = 'If you use two-step sign-in, we keep its key.'


class ThePages(unittest.TestCase):

    def test_the_live_site_has_it_switched_off(self):
        two_step = next(m for m in load(os.path.join(REPO, 'content', 'modules.json'))['modules'] if m['id'] == 'two-step')
        self.assertEqual((two_step['enabled'], two_step['status']), (False, 'review'))
        built = load(os.path.join(REPO, '.altiora-build.json'))
        self.assertEqual((built['admin_area'], built['two_step']), (True, False))
        self.assertNotIn('two-step', built['modules'])

    def test_no_page_speaks_of_it_but_the_privacy_page_which_says_that_the_keys_are_kept(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        tc.admin_area(True)
        p = tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        pages = {k: v for k, v in tc.read_all().items() if k.endswith('.html')}
        self.assertIn(os.path.join('account', 'admin', 'index.html'), pages)
        for rel, html in pages.items():
            if rel.endswith(os.path.join('privacy', 'index.html')):
                self.assertIn(KEPT, html, rel)
                html = html.replace(KEPT, '')
            self.assertIsNone(SAID.search(html), rel)

    def test_switched_on_the_pages_have_it_again(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        tc.admin_area(True)
        p = tc.build(env={'ALTIORA_ENABLE': 'two-step'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertTrue(load(os.path.join(tc.out, '.altiora-build.json'))['two_step'])
        pages = tc.read_all()
        self.assertIn('id="code-field"', pages[os.path.join('account', 'index.html')])
        self.assertIn('id="two-step"', pages[os.path.join('account', 'index.html')])
        self.assertRegex(pages[os.path.join('account', 'admin', 'index.html')], SAID)


class Off(TC.People):
    two_step_on = False

    def secret(self, member_id):
        secret = A.new_totp_secret()
        self.app.store.set_totp(member_id, secret, True)
        return secret

    def stored(self):
        return self.db('select id, role, status, password_hash, password_set, totp_secret, totp_on, totp_last from altiora_accounts order by id')

    def add(self, mid, role='member', secret=False):
        self.card(mid, 'Synthetic ' + mid.title())
        session = self.make(mid, role)
        return session, self.secret(mid) if secret else None

    def switch(self, on):
        self.set_flags(two_step=on)

    def tearDown(self):
        self.switch(False)
        super().tearDown()


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the sign-in tests')
@_skip_inherited
class SwitchedOff(Off, TA.RoleLimits.__bases__[0]):

    def test_a_password_alone_signs_everyone_in_and_changes_nothing_that_is_stored(self):
        sessions = [self.add('pat')[0], self.add('quinn', secret=True)[0], self.add('eve', 'editor')[0], self.add('finn', 'editor', True)[0],
                    self.add('gail', 'admin', True)[0], self.admin]
        before = self.stored()
        for mid in ('pat', 'quinn', 'eve', 'finn', 'gail', 'ada'):
            st, j, session, _ = self.sign_in(mid)
            self.assertEqual((st, j.get('needs_code'), j['needs_two_step']), (200, None, False), (mid, j))
            st, j, _ = self.call('GET', '/api/account/me', session=session)
            self.assertEqual((st, j['account']['id'], j['needs_two_step']), (200, mid, False), mid)
        self.assertEqual(self.stored(), before)
        self.assertEqual([self.call('GET', '/api/account/me', session=s)[0] for s in sessions], [200] * len(sessions))

    def test_a_wrong_password_is_still_refused_and_five_still_lock(self):
        self.add('gail', 'admin', True)
        got = [self.sign_in('gail', 'a wrong synthetic password')[0] for _ in range(A.FAILS_PER_ACCOUNT)]
        self.assertEqual(got, [401] * A.FAILS_PER_ACCOUNT)
        self.assertEqual(self.sign_in('gail')[0], 429)

    def test_editors_and_admins_need_nothing_more_and_members_still_get_nothing(self):
        editor, member = self.add('eve', 'editor')[0], self.add('pat')[0]
        self.assertEqual([self.call('GET', '/api/editor/queue', session=s)[0] for s in (editor, self.admin, member)], [200, 200, 403])
        for method, pattern, role, module, _ in sorted(manage.ROUTES, key=lambda r: 'sign-out-everyone' in r[1]):
            if module == 'two_step':
                continue
            path, body = TA.sample_path(pattern), {} if method == 'POST' else None
            self.assertEqual(self.call(method, path, body)[0], 401, path)
            self.assertEqual(self.call(method, path, body, session=member)[0], 403, path)
            st, j, _ = self.call(method, path, body, session=editor)
            if role == 'admin':
                self.assertEqual((st, j['error']), (403, 'Only admins can do this.'), path)
            else:
                self.assertNotIn(st, (401, 403), (path, j))
            self.assertNotIn(self.call(method, path, body, session=self.admin)[0], (401, 403), path)

    def test_an_editor_changes_a_listing_somebody_else_added_and_a_member_does_not(self):
        editor, member, author = self.add('eve', 'editor')[0], self.add('pat')[0], self.add('quinn')[0]
        rec = load(os.path.join(REPO, 'content', 'opportunities', 'harvard-cs50x.json'))
        rec.pop('checks')
        self.db('delete from altiora_listings')
        st, j, _ = self.call('POST', '/api/listings', {'record': dict(rec, id='synthetic-course')}, session=author)
        self.assertEqual(st, 200, j)
        change = {'record': dict(rec, id='synthetic-course', title='Changed'), 'version': j['listing']['version']}
        self.assertEqual(self.call('POST', '/api/listings/synthetic-course', change, session=member)[0], 403)
        self.assertEqual(self.call('POST', '/api/listings/synthetic-course', change, session=editor)[0], 200)

    def test_its_own_addresses_are_not_there(self):
        pat = self.add('pat', secret=True)[0]
        before = self.stored()
        for session in (pat, self.admin):
            for path, body in (('start', {}), ('confirm', {'code': '123456'}), ('off', {'password': PASSWORD})):
                self.assertEqual(self.call('POST', '/api/account/two-step/' + path, body, session=session)[0], 404, path)
        for mid in ('pat', 'ada'):
            self.assertEqual(self.post('/api/manage/accounts/%s/two-step-off' % mid)[0], 404, mid)
        self.set_flags(admin_area=False)
        self.assertEqual(self.call('POST', '/api/admin/accounts/pat/two-step-off', admin=True)[0], 404)
        self.assertIs(self.call('GET', '/api/admin/accounts', admin=True)[1]['two_step'], False)
        self.assertEqual(self.stored(), before)

    def test_nothing_an_admin_reads_speaks_of_it(self):
        self.add('eve', 'editor'), self.add('finn', 'editor', True), self.add('pat')
        said = [self.call('GET', '/api/manage/roster', session=self.admin)[1], self.call('GET', '/api/manage/settings', session=self.admin)[1],
                self.post('/api/manage/accounts/pat/role', {'role': 'editor'})[1], self.post('/api/manage/accounts/pat/role', {'role': 'admin'})[1]]
        for answer in said:
            self.assertIsNone(SAID.search(json.dumps(answer, ensure_ascii=False)), answer)
        self.assertEqual(self.row('eve')['next'], self.row('finn')['next'])
        self.assertNotIn('two_step', self.row('finn'))

    def test_the_audit_log_keeps_what_happened_before(self):
        self.add('quinn', secret=True)
        self.assertIn('Turned on their two-step sign-in.', [r['what'] for r in self.log(kind='accounts', person='quinn')])

    def test_an_admin_with_a_password_counts_and_the_last_one_stays(self):
        self.assertEqual(A.usable_admins(self.app.store.accounts(), False), ['ada'])
        self.assertEqual(SRV.admin_warnings(self.app), [])
        self.card('bob', 'Synthetic Bob')
        self.assertEqual(self.post('/api/manage/accounts', {'member_id': 'bob', 'role': 'admin'})[0], 200)
        self.assertEqual(A.usable_admins(self.app.store.accounts(), False), ['ada'], 'bob has no password yet')
        eve = self.add('eve', 'admin')[0]
        self.assertEqual(self.post('/api/manage/accounts/ada/role', {'role': 'member'}, session=eve)[0], 200)
        with self.assertRaises(LastAdmin):
            self.app.store.set_role('eve', 'member')
        with self.assertRaises(LastAdmin):
            self.app.store.suspend('eve', 'x')
        self.assertEqual(A.usable_admins(self.app.store.accounts(), False), ['eve'])

    def test_two_admins_at_once_never_leave_the_site_without_one(self):
        self.card('bob', 'Synthetic Bob')
        for act, body in (('suspend', {'reason': 'x'}), ('role', {'role': 'member'})):
            self.app.store.unsuspend('ada'), self.app.store.unsuspend('bob')
            self.db('delete from altiora_login_attempts')
            one, two = self.make('ada', 'admin'), self.make('bob', 'admin')
            got = self.at_once(lambda: self.post('/api/manage/accounts/bob/' + act, body, one), lambda: self.post('/api/manage/accounts/ada/' + act, body, two))
            self.assertEqual(len(A.usable_admins(self.app.store.accounts(), False)), 1, (act, got))
            for st, j in got:
                self.assertIsNone(SAID.search(json.dumps(j)), j)

    def test_switched_on_again_it_works_with_what_everyone_set_up_before(self):
        secret = self.add('finn', 'editor', True)[1]
        weak = self.add('eve', 'editor')[0]
        self.assertEqual(self.sign_in('finn')[0], 200)
        self.switch(True)
        st, j, _, _ = self.sign_in('finn')
        self.assertEqual((st, j.get('needs_code')), (401, True))
        st, j, session, _ = self.sign_in('finn', PASSWORD, A.totp(secret))
        self.assertEqual((st, j['needs_two_step']), (200, False), j)
        self.assertEqual(self.call('GET', '/api/editor/queue', session=session)[0], 200)
        st, j, _ = self.call('GET', '/api/editor/queue', session=weak)
        self.assertEqual((st, j.get('needs_two_step')), (403, True))
        self.assertEqual(SRV.admin_warnings(self.app), [A.locked_out(True)])

    def cli(self, *args):
        url = T.TEST_DB + ('&' if '?' in T.TEST_DB else '?') + urllib.parse.urlencode({'options': '-c search_path=%s' % self.schema}, quote_via=urllib.parse.quote)
        out = io.StringIO()
        with contextlib.redirect_stdout(out), mock.patch.dict(os.environ, {'ALTIORA_ENABLE': ''}):
            CLI.main(list(args) + ['--database-url', url, '--content', self.tc.content])
        return out.getvalue()

    def test_the_command_line_leaves_it_out_and_gets_an_admin_back_in(self):
        self.add('finn', 'editor', True)
        self.db("delete from altiora_accounts where id = 'ada'")
        before = self.stored()
        self.assertEqual(SRV.admin_warnings(self.app), [A.locked_out(False)])
        printed = self.cli('accounts')
        self.assertIn('Admins who can use the admin area now: none.', printed)
        self.assertIsNone(SAID.search(printed), printed)
        with self.assertRaises(SystemExit) as e:
            self.cli('two-step-off', 'finn')
        self.assertIn('switched off', str(e.exception))
        self.assertEqual(self.stored(), before)
        link = re.search(r'#t=(\S+)', self.cli('create', 'synthetic-lead', '--role', 'admin', '--name', 'Synthetic Lead')).group(1)
        self.assertEqual(self.call('POST', '/api/account/setup', {'password': PASSWORD}, token=link)[0], 200)
        session = self.sign_in('synthetic-lead')[2]
        self.assertEqual(self.call('GET', '/api/manage/roster', session=session)[0], 200)
        self.assertEqual(SRV.admin_warnings(self.app), [])
        self.assertIn('Admins who can use the admin area now: synthetic-lead', self.cli('accounts'))
        with self.assertRaises(SystemExit) as e:
            self.cli('role', 'synthetic-lead', 'member')
        self.assertIsNone(SAID.search(str(e.exception)))


class SwitchedOffInTheBrowser(Off, BrowserArea):

    def test_signing_in_and_every_account_page_without_a_word_about_it(self):
        self.add('pat', secret=True), self.add('eve', 'editor')
        self.secret('ada')
        keys = 'select id, role, status, totp_secret, totp_on, totp_last from altiora_accounts order by id'
        before = self.db(keys)
        for width in (390, 1440):
            with self.subTest(width=width):
                self.db('delete from altiora_login_attempts')
                got = self.drive('two_step_off.js', width=width, password=PASSWORD, admin='ada', member='pat', editor='eve', said=SAID.pattern)
                self.assertEqual([p for p in got['posts'] if 'two-step' in p], [])
        self.assertEqual(self.db(keys), before)


if __name__ == '__main__':
    unittest.main()
