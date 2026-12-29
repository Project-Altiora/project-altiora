"""Switching on the admin area, listing drafts and the Input button safely: the way back in when nobody can open the
admin area, the first admin made from the command line without a team card, the server with no ADMIN_TOKEN, and the
listing files brought into the database once. Every account, name and listing here is synthetic and exists only in
the tests. Needs PostgreSQL (ALTIORA_TEST_DATABASE_URL)."""
import contextlib
import io
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.parse
import urllib.request

import tests.test_admin_area as TA
import tests.test_server as T
from tests.helpers import REPO, load, save, seed_cards
from tests.test_members import _skip_inherited
from altiora import accounts as A
from altiora import api
from altiora import server as SRV
from altiora import site

sys.path.insert(0, os.path.join(REPO, 'tools'))
import members as CLI  # noqa: E402

PASSWORD = TA.PASSWORD


def switched_on(content, ids=('admin-area', 'listing-drafts', 'input')):
    path = os.path.join(content, 'modules.json')
    cfg = load(path)
    for m in cfg['modules']:
        if m['id'] in ids:
            m.update(enabled=True, status='published')
    save(path, cfg)


@_skip_inherited
class WayBackIn(TA.RoleLimits.__bases__[0]):

    def url(self):
        return T.TEST_DB + ('&' if '?' in T.TEST_DB else '?') + urllib.parse.urlencode({'options': '-c search_path=%s' % self.schema}, quote_via=urllib.parse.quote)

    def cli(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            CLI.main(list(args) + ['--database-url', self.url(), '--content', self.tc.content])
        return out.getvalue()

    def link_token(self, printed):
        return re.search(r'#t=(\S+)', printed).group(1)

    def two_step(self, session):
        j = self.call('POST', '/api/account/two-step/start', session=session)[1]
        self.assertEqual(self.call('POST', '/api/account/two-step/confirm', {'code': A.totp(j['secret'])}, session=session)[0], 200)
        return j['secret']

    def clear_accounts(self):
        self.db('delete from altiora_sessions')
        self.db('delete from altiora_account_links')
        self.db('delete from altiora_accounts')
        self.db("delete from altiora_members where record->>'status' = 'card'")

    def test_locked_out_then_back_in_from_the_command_line_with_no_code_change(self):
        self.clear_accounts()
        self.make('sophia', 'editor')
        self.make('neer', 'admin', two_step=False)
        self.assertEqual(SRV.admin_warnings(self.app), [A.locked_out(True)])
        printed = self.cli('accounts')
        self.assertIn('Admins who can use the admin area now: none.', printed)
        self.assertIn('tools/members.py create', printed)
        for method, path in (('GET', '/api/admin/accounts'), ('POST', '/api/admin/accounts')):
            self.assertEqual(self.call(method, path, {} if method == 'POST' else None, admin=True)[0], 410)
        st, j, s, _ = self.sign_in('neer')
        self.assertEqual((self.call('GET', '/api/manage/pending', session=s)[0]), 403)
        printed = self.cli('create', 'synthetic-lead', '--role', 'admin', '--name', 'Synthetic Lead')
        token = self.link_token(printed)
        self.assertEqual(self.call('POST', '/api/account/setup', {'password': PASSWORD}, token=token)[0], 200)
        st, j, s, _ = self.sign_in('synthetic-lead')
        self.assertEqual(st, 200, j)
        self.assertEqual(self.call('GET', '/api/manage/pending', session=s)[1].get('needs_two_step'), True)
        self.two_step(s)
        self.assertEqual(self.call('GET', '/api/manage/pending', session=s)[0], 200)
        st, j, _ = self.call('GET', '/api/manage/roster', session=s)
        self.assertEqual(st, 200, j)
        self.assertEqual(SRV.admin_warnings(self.app), [])
        self.assertIn('Admins who can use the admin area now: synthetic-lead', self.cli('accounts'))

    def test_an_admin_who_cannot_sign_in_gets_back_in_with_the_existing_commands(self):
        self.clear_accounts()
        self.make('simon', 'admin')
        self.assertEqual(SRV.admin_warnings(self.app), [])

        self.app.store.set_totp('simon', A.new_totp_secret(), True)
        self.cli('two-step-off', 'simon')
        st, j, s, _ = self.sign_in('simon')
        self.assertEqual(st, 200, j)
        self.assertEqual(SRV.admin_warnings(self.app), [A.locked_out(True)])
        secret = self.two_step(s)
        self.assertEqual(self.call('GET', '/api/manage/pending', session=s)[0], 200)

        with self.assertRaises(SystemExit) as e:
            self.cli('suspend', 'simon', '--reason', 'test')
        self.assertIn('nobody who can use the admin area', str(e.exception))
        self.assertEqual(self.call('GET', '/api/manage/pending', session=s)[0], 200)
        self.make('sophia', 'admin')
        self.cli('suspend', 'simon', '--reason', 'test')
        self.app.store.set_totp('sophia', None, False)
        self.assertEqual(self.call('GET', '/api/manage/pending', session=s)[0], 401)
        self.assertEqual(SRV.admin_warnings(self.app), [A.locked_out(True)])
        self.cli('restore', 'simon')
        st, j, s, _ = self.sign_in('simon', code=A.totp(secret, at=time.time() + 30))
        self.assertEqual(st, 200, j)
        self.assertEqual(self.call('GET', '/api/manage/pending', session=s)[0], 200)

        token = self.link_token(self.cli('link', 'simon'))
        self.assertEqual(self.call('POST', '/api/account/setup', {'password': PASSWORD + ' again'}, token=token)[0], 200)
        self.assertNotIn('needs_code', self.sign_in('simon')[1])
        self.assertTrue(self.sign_in('simon', PASSWORD + ' again')[1].get('needs_code'))

        with self.assertRaises(SystemExit):
            self.cli('role', 'simon', 'member')
        self.app.store.set_totp('simon', None, False)
        self.cli('role', 'simon', 'member')
        self.assertEqual(SRV.admin_warnings(self.app), [A.locked_out(True)])
        self.app.store.set_totp('simon', secret, True)
        self.cli('role', 'simon', 'admin')
        self.assertEqual(SRV.admin_warnings(self.app), [])

    def test_the_first_admin_needs_no_team_card_and_is_not_on_the_team_page_until_profile_and_consent(self):
        self.clear_accounts()
        with self.assertRaises(SystemExit) as e:
            self.cli('create', 'synthetic-chair', '--role', 'admin')
        self.assertIn('--name', str(e.exception))
        seed_cards(self.app.store, ['amaroo'])
        with self.assertRaises(SystemExit):
            self.cli('create', 'amaroo', '--role', 'admin', '--name', 'Someone Else')
        with self.assertRaises(SystemExit):
            self.cli('create', 'Bad Id', '--role', 'admin', '--name', 'Synthetic Chair')
        printed = self.cli('create', 'synthetic-chair', '--role', 'admin', '--name', 'Synthetic Chair')
        self.assertIn('stays off the team page', printed)
        token = self.link_token(printed)
        dump = json.dumps(self.db('select row_to_json(t)::text from altiora_account_links t') +
                          self.db('select row_to_json(t)::text from altiora_events t'))
        self.assertNotIn(token, dump)
        card = self.app.store.get_member('synthetic-chair')
        self.assertEqual((card['name'], card['status'], card['focus']), ('Synthetic Chair', 'card', []))
        self.assertEqual(self.app.store.get_account('synthetic-chair')['role'], 'admin')
        with self.assertRaises(SystemExit):
            self.cli('create', 'synthetic-chair', '--role', 'admin', '--name', 'Synthetic Chair')

        def on_team_page():
            content, cleanup = self.app.store.materialize(self.tc.content)
            try:
                ctx = site.load(content, os.path.join(REPO, 'src'))
                return [p for p in ctx['team'] if p['id'] == 'synthetic-chair']
            finally:
                cleanup()
        self.assertEqual(on_team_page(), [])

        self.assertEqual(self.call('POST', '/api/account/setup', {'password': PASSWORD}, token=token)[0], 200)
        st, j, s, _ = self.sign_in('synthetic-chair')
        self.two_step(s)
        roster = {c['id']: c for c in self.call('GET', '/api/manage/roster', session=s)[1]['cards']}
        self.assertEqual((roster['synthetic-chair']['no_card'], roster['synthetic-chair']['profile']), (False, False))
        values = {'name': 'Synthetic Chair', 'statement': 'A synthetic statement for the test.', 'bio': ''}
        st, j, _ = self.call('POST', '/api/account/profile', {'values': values}, session=s)
        self.assertEqual(st, 422, j)
        self.assertIn('consent', j['fields'])
        self.assertEqual(on_team_page(), [])
        st, j, _ = self.call('POST', '/api/account/profile', {'values': values, 'consent': True}, session=s)
        self.assertEqual(st, 200, j)
        self.assertEqual([p['name'] for p in on_team_page()], ['Synthetic Chair'])

    def test_the_listing_files_come_in_once_and_each_appears_once(self):
        self.clear_accounts()
        self.db('delete from altiora_listing_history')
        self.db('delete from altiora_listings')
        admin = self.make('simon', 'admin')
        files = sorted(f[:-5] for f in os.listdir(os.path.join(self.tc.content, 'opportunities')) if f.endswith('.json'))
        self.assertGreaterEqual(len(files), 14)
        first = json.loads(self.cli('import-files'))
        self.assertEqual(sorted(first['imported']), files)
        snapshot = lambda: (self.db('select id, version, record::text, status, updated from altiora_listings order by id'),
                            self.db('select count(*) from altiora_listing_history'),
                            self.db("select count(*) from altiora_events where event like 'listing-%%'"))
        before = snapshot()
        second = json.loads(self.cli('import-files'))
        self.assertEqual((second['imported'], sorted(second['already_there'])), ([], files))
        st, j, _ = self.call('POST', '/api/manage/listings/import-files', {}, session=admin)
        self.assertEqual((st, j['imported']), (200, []))
        self.assertEqual(snapshot(), before)

        waiting = self.call('GET', '/api/drafts', session=admin)[1]['waiting']
        self.assertEqual(sorted(x['id'] for x in waiting), files)
        content, cleanup = self.app.store.materialize(self.tc.content)
        out = tempfile.mkdtemp(prefix='altiora-once-')
        try:
            p = subprocess.run([sys.executable, os.path.join(REPO, 'build.py'), '--content', content, '--out', out, '--preview'],
                               capture_output=True, text=True, env=dict(os.environ, ALTIORA_ENABLE=''), timeout=300)
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            with open(os.path.join(out, 'opportunities', 'index.html'), encoding='utf-8') as f:
                page = f.read()
            ids = re.findall(r'<article class="opp" id="o-([a-z0-9-]+)"', page)
            self.assertEqual(sorted(ids), files)
        finally:
            cleanup()

    def test_the_database_copy_counts_and_a_broken_one_never_brings_the_file_back(self):
        self.db('delete from altiora_listing_history')
        self.db('delete from altiora_listings')
        api.import_files(self.app)
        row = self.app.store.get_listing('harvard-cs50x')
        changed = dict(row['record'], title='Synthetic Changed Title')
        self.app.store.put_listing('harvard-cs50x', changed, 'file', 'test', 'edited')
        content, cleanup = self.app.store.materialize(self.tc.content)
        try:
            self.assertEqual(load(os.path.join(content, 'opportunities', 'harvard-cs50x.json'))['title'], 'Synthetic Changed Title')
        finally:
            cleanup()
        broken = dict(changed, source_url='not an address')
        self.db('update altiora_listings set record = %s where id = %s', (json.dumps(broken), 'harvard-cs50x'))
        content, cleanup = self.app.store.materialize(self.tc.content)
        try:
            self.assertFalse(os.path.exists(os.path.join(content, 'opportunities', 'harvard-cs50x.json')))
            ctx = site.load(content, os.path.join(REPO, 'src'), preview=True)
            self.assertNotIn('harvard-cs50x', [r['id'] for r in ctx['opps']])
        finally:
            cleanup()


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the server start-up test')
class NoAdminToken(unittest.TestCase):
    """The server as Railway starts it, with the admin area on and no ADMIN_TOKEN in its variables."""

    def test_the_server_starts_and_runs_without_admin_token_and_nothing_asks_for_it(self):
        from tests.helpers import TempContent
        tc = TempContent()
        schema = T.new_schema()
        site_dir = tempfile.mkdtemp(prefix='altiora-railway-')
        try:
            switched_on(tc.content)
            with socket.socket() as s:
                s.bind(('127.0.0.1', 0))
                port = s.getsockname()[1]
            url = T.TEST_DB + ('&' if '?' in T.TEST_DB else '?') + urllib.parse.urlencode({'options': '-c search_path=%s' % schema}, quote_via=urllib.parse.quote)
            env = {k: v for k, v in os.environ.items() if k not in ('ADMIN_TOKEN', 'ALTIORA_ENABLE')}
            env.update(DATABASE_URL=url, PORT=str(port), HOST='127.0.0.1', ALTIORA_SITE_DIR=site_dir, PYTHONUNBUFFERED='1')
            p = subprocess.Popen([sys.executable, '-m', 'altiora.server', '--railway', '--content', tc.content], cwd=REPO, env=env,
                                 stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
            try:
                deadline = time.time() + 240
                lines = []
                while time.time() < deadline:
                    line = p.stdout.readline()
                    if not line:
                        break
                    lines.append(line)
                    if line.startswith('Serving '):
                        break
                time.sleep(0.5)
                base = 'http://127.0.0.1:%d' % port
                self.assertEqual(urllib.request.urlopen(base + '/healthz', timeout=10).read(), b'ok')
                self.assertEqual(urllib.request.urlopen(base + '/account/admin/', timeout=10).status, 200)

                class NoRedirect(urllib.request.HTTPRedirectHandler):
                    def redirect_request(self, *a, **k):
                        return None
                try:
                    urllib.request.build_opener(NoRedirect).open(base + '/admin/', timeout=10)
                    self.fail('/admin/ should lead to the admin area')
                except urllib.error.HTTPError as e:
                    self.assertEqual((e.code, e.headers['Location']), (301, '/account/admin/'))
                try:
                    urllib.request.urlopen(urllib.request.Request(base + '/api/admin/submissions'), timeout=10)
                    self.fail('the review password API should be retired')
                except urllib.error.HTTPError as e:
                    self.assertEqual(e.code, 410)
                    self.assertNotIn('ADMIN_TOKEN', e.read().decode())
            finally:
                p.terminate()
                rest = p.communicate(timeout=30)[0]
            log = ''.join(lines) + (rest or '')
            self.assertIn('(admin area at /account/admin/)', log)
            self.assertIn('Nobody can use the admin area', log)
            for word in ('ADMIN_TOKEN', 'review password', 'review on', 'review off'):
                self.assertNotIn(word, log)
            for d, _, fs in os.walk(site_dir):
                for fn in fs:
                    if fn.endswith(('.html', '.js')):
                        with open(os.path.join(d, fn), encoding='utf-8', errors='ignore') as f:
                            self.assertNotIn('ADMIN_TOKEN', f.read(), fn)
        finally:
            tc.cleanup()
            T.drop_schema(schema)
            import shutil
            shutil.rmtree(site_dir, ignore_errors=True)


class Docs(unittest.TestCase):
    """The guides describe the site after the switch-on: nothing tells anyone to set ADMIN_TOKEN or to use the review
    page, its password or the shared profile link, except as history."""

    def test_the_guides_do_not_send_anyone_to_the_retired_tools(self):
        mods = {m['id']: m for m in load(os.path.join(REPO, 'content', 'modules.json'))['modules']}
        if not (mods['admin-area']['enabled'] and mods['admin-area']['status'] == 'published'):
            self.skipTest('the admin area is not switched on in content/modules.json')
        for name in ('README.md', 'EDITING.md'):
            with open(os.path.join(REPO, name), encoding='utf-8') as f:
                text = f.read()
            for line in text.splitlines():
                if re.search(r'ADMIN_TOKEN|review password|review page|(?<!account)/admin/|shared profile link|onboarding link|link in the group chat', line):
                    self.assertRegex(line, r'(?i)retired|until 2\d December 2026|history|no longer|used to|before the admin area',
                                     '%s still points to a retired tool: %s' % (name, line))
