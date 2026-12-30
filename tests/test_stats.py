"""Site statistics (the analytics module): one test for each privacy rule, the switch, the privacy page, the
dashboard and members' numbers. The server tests need PostgreSQL (ALTIORA_TEST_DATABASE_URL)."""
import datetime
import http.client
import json
import os
import re
import shutil
import tempfile
import threading
import time
import unittest

import tests.test_server as T
from tests.helpers import REPO, TODAY, TempContent, load, save, seed_cards
from altiora import accounts as A
from altiora import api
from altiora import stats as S
from altiora.server import App, WebServer, make_handler

CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
SHOTS = os.environ.get('ALTIORA_SHOTS')


class Build(unittest.TestCase):

    def setUp(self):
        self.tc = TempContent()

    def tearDown(self):
        self.tc.cleanup()

    def pages(self):
        return {k: v for k, v in self.tc.read_all().items() if k.endswith('.html')}

    def test_off_by_default_no_page_counts_and_the_privacy_page_says_so(self):
        p = self.tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        pages = self.pages()
        self.assertIn('Altiora runs no statistics of its own', pages['privacy/index.html'])
        for rel, html in pages.items():
            self.assertNotIn('stats.', html, rel)
        self.assertFalse([n for n in os.listdir(os.path.join(self.tc.out, 'assets')) if n.startswith('stats.')])
        self.assertFalse(load(os.path.join(self.tc.out, '.altiora-build.json'))['analytics'])

    def test_switched_on_to_try_every_page_counts_and_the_privacy_page_describes_it(self):
        self.tc.publish('help', 'qa-emergency-999')
        p = self.tc.build(env={'ALTIORA_ENABLE': 'analytics'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        pages = self.pages()
        self.assertNotIn('Altiora runs no statistics of its own', pages['privacy/index.html'])
        self.assertIn('Site statistics', pages['privacy/index.html'])
        self.assertIn('Global Privacy Control', pages['privacy/index.html'])
        for rel, html in pages.items():
            self.assertRegex(html, r'<script src="[^"]*assets/stats\.[0-9a-f]{10}\.js" defer>', rel)
        for old, new in load(self.tc.path('analytics-privacy.json'))['replace']:
            for rel, html in pages.items():
                self.assertNotIn(old, html, rel)
        self.assertIn('never who chose it', pages['help/index.html'])
        self.assertTrue(load(os.path.join(self.tc.out, '.altiora-build.json'))['analytics'])

    def test_statistics_cannot_be_switched_on_for_visitors_before_the_privacy_wording_is_approved(self):
        f = self.tc.path('modules.json')
        mods = load(f)
        for m in mods['modules']:
            if m['id'] == 'analytics':
                m.update(enabled=True, status='published')
        save(f, mods)
        p = self.tc.build()
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('analytics-privacy.json', p.stdout + p.stderr)
        w = load(self.tc.path('analytics-privacy.json'))
        w.update(status='published', approved_by='Synthetic Lead', approved_on=TODAY)
        save(self.tc.path('analytics-privacy.json'), w)
        p = self.tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertIn('Site statistics', self.pages()['privacy/index.html'])

    def test_the_build_refuses_a_site_that_counts_while_its_privacy_page_says_it_does_not(self):
        from altiora import site
        p = self.tc.build()
        self.assertEqual(p.returncode, 0)
        team = os.path.join(self.tc.out, 'team', 'index.html')
        with open(team, encoding='utf-8') as f:
            html = f.read()
        with open(team, 'w', encoding='utf-8') as f:
            f.write(html.replace('</body>', '<script src="../assets/stats.0123456789.js" defer></script></body>'))
        ctx = site.load(self.tc.content, os.path.join(REPO, 'src'), today=TODAY)
        problems = site.statistics_honesty(ctx, self.tc.out, ['team/index.html', 'privacy/index.html'])
        self.assertTrue(any('privacy page says the site runs no statistics' in p for p in problems), problems)

    def test_the_script_never_touches_cookies_storage_or_fingerprints(self):
        with open(os.path.join(REPO, 'static', 'stats.js'), encoding='utf-8') as f:
            js = f.read()
        for word in ('cookie', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'userAgent', 'navigator.plugins',
                     'screen.', 'hardwareConcurrency', 'deviceMemory', 'getContext', 'AudioContext', 'languages', 'timeZone',
                     'location.search', 'location.href,'):
            self.assertNotIn(word, js, word)
        self.assertLessEqual(set(re.findall(r'\w+\.value\b', js)), {'box.value', 'hc.value', 'hn.value', 'sort.value', 'en.value', 'e.value'})
        self.assertEqual(re.findall(r'box\.value[^;]*', js), ['box.value.trim()) return'])
        self.assertIn("navigator.globalPrivacyControl === true || navigator.webdriver", js)
        self.assertNotIn('http://', js.replace('http:', 'h:', 0))
        self.assertEqual(re.findall(r"'(/api/[^']*)'", js), ['/api/stats', '/api/stats'])


class Rules(unittest.TestCase):

    def test_only_listed_kinds_and_details_are_accepted(self):
        app = type('A', (), {'allowed_files': lambda self: {'team/index.html', 'help/index.html', 'opportunities/index.html'}})()
        ev = lambda **e: S.client_event(app, e)
        self.assertIsNotNone(ev(kind='view', page='/team/', dims={'ref': 'example.org'}))
        for bad in ({'kind': 'search', 'page': '/opportunities/', 'dims': {'q': 'what someone typed'}},
                    {'kind': 'search', 'page': '/opportunities/', 'dims': {'filters': ['words typed here']}},
                    {'kind': 'help_country', 'page': '/help/', 'dims': {'country': 'my street name'}},
                    {'kind': 'outbound', 'page': '/team/', 'dims': {'site': 'a sentence with spaces'}},
                    {'kind': 'start_path', 'page': '/team/', 'dims': {'to': '/anything typed/'}},
                    {'kind': 'app_open', 'page': '/team/'}, {'kind': 'health_entry', 'page': '/team/', 'dims': {'pain': 7}},
                    {'kind': 'view', 'page': '/not-a-page/'}, {'kind': 'view', 'page': '/team/', 'dims': {'account': 'ney'}}):
            self.assertIsNone(ev(**bad), bad)

    def test_query_strings_and_fragments_are_never_kept(self):
        app = type('A', (), {'allowed_files': lambda self: {'team/index.html'}})()
        row = S.client_event(app, {'kind': 'view', 'page': '/team/?q=secret#t=setupkey'})
        self.assertEqual(row['page'], '/team/')
        row = S.client_event(app, {'kind': 'view', 'page': '/account/setup/#t=setupkey', 'device': 'phone', 'dims': {'ref': 'x.org'}})
        self.assertEqual((row['page'], row['device'], row['ref'], row['dims']), ('/account/setup/', '', '', {}))
        self.assertNotIn('setupkey', json.dumps(row, default=str))

    def test_member_and_review_pages_are_only_counted(self):
        app = type('A', (), {'allowed_files': lambda self: set()})()
        for kind, dims in (('search', {'zero': True}), ('perf', {'metric': 'lcp'}), ('error', {'msg': 'x', 'where': ''}),
                           ('form', {'form': 'sign-in', 'step': 'started'})):
            for page in ('/account/', '/account/listings/', '/admin/'):
                self.assertIsNone(S.client_event(app, {'kind': kind, 'page': page, 'dims': dims, 'value': 5}))

    def test_error_messages_lose_addresses_emails_numbers_and_quoted_text(self):
        m = S.clean_message('Failed "my secret words" at https://x.org/a?k=1 for a@b.org id 123456')
        for gone in ('secret', 'x.org', 'a@b.org', '123456', 'k=1'):
            self.assertNotIn(gone, m)

    def test_routes_of_errors_never_keep_what_was_typed_in_an_address(self):
        app = type('A', (), {'allowed_files': lambda self: {'team/index.html'}})()
        self.assertEqual(S.route_of(app, '/api/profile/some-member/email'), '/api/profile/:id/email')
        self.assertEqual(S.route_of(app, '/what-someone-typed/secret'), 'unknown')
        self.assertEqual(S.route_of(app, '/team'), '/team/')

    def test_speed_is_kept_in_steps_not_exact_times(self):
        self.assertEqual(S.bucket(1234), 1250)
        self.assertEqual(S.bucket(70, 'cls'), 100)


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the statistics server tests')
class Server(unittest.TestCase):
    enable = 'analytics,accounts'

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        cls.tc.two_step(True)
        cls.tc.publish('help', 'qa-emergency-999')
        for rid in ('breakthrough-junior-challenge', 'cern-beamline-for-schools-2027', 'harvard-cs50x'):
            cls.tc.publish('opportunities', rid)
        cls.tc.no_deadline_has_passed()
        p = cls.tc.build(env={'ALTIORA_ENABLE': cls.enable})
        assert p.returncode == 0, p.stdout + p.stderr
        cls.schema = T.new_schema()
        cls.app = App(cls.tc.out, None, cls.tc.content, database_url=T.TEST_DB, schema=cls.schema, admin_token=T.ADMIN, build=False)
        seed_cards(cls.app.store)
        handler = make_handler(cls.app)
        handler.log_message = lambda *a: None
        cls.httpd = WebServer(('127.0.0.1', 0), handler)
        cls.port = cls.httpd.server_address[1]
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tc.cleanup()
        T.drop_schema(cls.schema)

    def setUp(self):
        self.app.limits.hits.clear()
        self.db('delete from altiora_stats_events')
        self.db('delete from altiora_stats_daily')

    def db(self, sql, args=()):
        import psycopg
        with psycopg.connect(T.TEST_DB, autocommit=True, options='-c search_path=%s' % self.schema) as c:
            cur = c.execute(sql, args)
            return cur.fetchall() if cur.description else None

    def req(self, method, path, body=None, headers=None):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=20)
        h = {'User-Agent': CHROME}
        h.update(headers or {})
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            h.setdefault('Content-Type', 'application/json')
        c.request(method, path, body=data, headers=h)
        r = c.getresponse()
        raw = r.read()
        c.close()
        try:
            return r.status, json.loads(raw), r
        except ValueError:
            return r.status, raw, r

    def beacon(self, events, **headers):
        return self.req('POST', '/api/stats', {'events': events}, headers)

    def rows(self):
        if self.app.stats:
            self.app.stats.flush()
        return self.db('select row_to_json(e)::text from altiora_stats_events e order by id')

    def everything(self):
        return json.dumps(self.rows() + self.db('select row_to_json(d)::text from altiora_stats_daily d'))

    def account(self, member_id, role='member'):
        st, j, _ = self.req('POST', '/api/admin/accounts', {'member_id': member_id, 'role': role}, {'X-Admin-Token': T.ADMIN})
        token = j['path'].split('#t=')[1]
        origin = {'Origin': 'http://127.0.0.1:%d' % self.port}
        self.req('POST', '/api/account/setup', {'password': 'a long synthetic passphrase'}, dict(origin, Authorization='Bearer ' + token))
        st, j, r = self.req('POST', '/api/account/sign-in', {'username': member_id, 'password': 'a long synthetic passphrase'}, origin)
        session = r.getheader('Set-Cookie').split(';')[0].split('=', 1)[1]
        if role != 'member':
            ck = {'Cookie': '%s=%s' % (api.COOKIE, session)}
            st, j, _ = self.req('POST', '/api/account/two-step/start', {}, dict(origin, **ck))
            self.req('POST', '/api/account/two-step/confirm', {'code': A.totp(j['secret'])}, dict(origin, **ck))
        return session

    def test_an_event_stores_only_these_columns(self):
        cols = [r[0] for r in self.db("select column_name from information_schema.columns where table_schema = %s and "
                                      "table_name = 'altiora_stats_events' order by ordinal_position", (self.schema,))]
        self.assertEqual(cols, ['id', 'day', 'hour', 'kind', 'page', 'device', 'ref', 'dims', 'value'])
        st, _, r = self.beacon([{'kind': 'view', 'page': '/team/', 'device': 'phone', 'dims': {'ref': 'www.example.org'}},
                                {'kind': 'search', 'page': '/opportunities/', 'device': 'phone', 'value': 0,
                                 'dims': {'zero': True, 'filters': ['q', 'type'], 'types': ['scholarship'], 'costs': [], 'live': 'EG', 'where': ''}},
                                {'kind': 'perf', 'page': '/', 'device': 'desktop', 'dims': {'metric': 'lcp'}, 'value': 2345}],
                               **{'X-Forwarded-For': '203.0.113.9'})
        self.assertEqual(st, 204)
        self.assertIsNone(r.getheader('Set-Cookie'))
        rows = [json.loads(r[0]) for r in self.rows()]
        self.assertEqual(len(rows), 3)
        self.assertEqual({k: rows[0][k] for k in ('kind', 'page', 'device', 'ref', 'dims', 'value')},
                         {'kind': 'view', 'page': '/team/', 'device': 'phone', 'ref': 'example.org', 'dims': {}, 'value': None})
        self.assertEqual(rows[2]['value'], 2500)
        if SHOTS:
            with open(os.path.join(SHOTS, 'what-an-event-stores.json'), 'w') as f:
                json.dump({'columns': cols, 'rows': rows}, f, indent=1)

    def test_no_ip_address_user_agent_account_or_session_is_stored(self):
        session = self.account('neer')
        self.beacon([{'kind': 'view', 'page': '/team/', 'device': 'desktop', 'dims': {'ref': ''}}],
                    **{'Cookie': '%s=%s' % (api.COOKIE, session), 'X-Real-IP': '198.51.100.7'})
        self.req('GET', '/no-such-page/', headers={'Cookie': '%s=%s' % (api.COOKIE, session)})
        everything = self.everything()
        self.assertIn('/team/', everything)
        for secret in ('127.0.0.1', '198.51.100.7', 'Chrome/131', 'Mozilla', 'neer', session, 'account:'):
            self.assertNotIn(secret, everything)

    def test_the_setup_link_key_in_an_address_is_never_captured(self):
        self.beacon([{'kind': 'view', 'page': '/account/setup/#t=SYNTHETICSETUPKEY', 'device': 'phone', 'dims': {'ref': 'x.org'}},
                     {'kind': 'view', 'page': '/team/?k=SYNTHETICQUERY#frag', 'device': 'phone'}])
        everything = self.everything()
        self.assertIn('/account/setup/', everything)
        self.assertNotIn('SYNTHETIC', everything)

    def test_free_text_from_search_boxes_and_forms_is_never_recorded(self):
        self.beacon([{'kind': 'search', 'page': '/start/', 'value': 3, 'dims': {'zero': False, 'q': 'SYNTHETICTYPED'}},
                     {'kind': 'error', 'page': '/team/', 'dims': {'msg': 'Cannot read "SYNTHETICTYPED"', 'where': '/assets/x.js:1:2'}},
                     {'kind': 'outbound', 'page': '/team/', 'dims': {'site': 'SYNTHETIC TYPED'}}])
        origin = {'Origin': 'http://127.0.0.1:%d' % self.port}
        self.req('POST', '/api/account/sign-in', {'username': 'SYNTHETICTYPED', 'password': 'SYNTHETICTYPED'}, origin)
        self.req('POST', '/api/report', {'kind': 'profile', 'target': 'ney', 'reason': 'SYNTHETICTYPED reason text'}, origin)
        everything = self.everything()
        self.assertNotIn('SYNTHETIC', everything)
        self.assertIn('sign-in', everything)

    def test_bots_and_automated_clients_are_not_counted(self):
        for ua in ('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'curl/8.5.0',
                   'Mozilla/5.0 HeadlessChrome/131.0', ''):
            self.beacon([{'kind': 'view', 'page': '/team/'}], **{'User-Agent': ua})
            self.req('GET', '/no-such-page/', headers={'User-Agent': ua})
        self.assertEqual(self.rows(), [])

    def test_global_privacy_control_is_honoured(self):
        self.beacon([{'kind': 'view', 'page': '/team/'}], **{'Sec-GPC': '1'})
        self.req('GET', '/no-such-page/', headers={'Sec-GPC': '1'})
        self.req('GET', '/api/forms/member-profile', headers={'Sec-GPC': '1'})
        self.assertEqual(self.rows(), [])

    def test_member_and_review_pages_record_counts_only(self):
        self.beacon([{'kind': 'view', 'page': '/account/', 'device': 'phone', 'dims': {'ref': 'example.org'}},
                     {'kind': 'perf', 'page': '/account/', 'dims': {'metric': 'lcp'}, 'value': 900},
                     {'kind': 'error', 'page': '/account/listings/', 'dims': {'msg': 'x', 'where': ''}}])
        self.req('GET', '/admin/')
        rows = sorted((json.loads(r[0])['page'], json.loads(r[0])['kind'], json.loads(r[0])['device'], json.loads(r[0])['ref'],
                       json.dumps(json.loads(r[0])['dims'])) for r in self.rows())
        self.assertEqual(rows, [('/account/', 'view', '', '', '{}'), ('/admin/', 'view', '', '', '{}')])

    def test_raw_events_are_deleted_after_14_days_and_only_daily_totals_stay(self):
        today = datetime.datetime.now(datetime.timezone.utc).date()
        old, recent = today - datetime.timedelta(days=20), today - datetime.timedelta(days=3)
        for d in (old, old, recent):
            self.db("insert into altiora_stats_events (day, hour, kind, page, device, ref, dims) values (%s, 9, 'view', '/team/', 'phone', '', '{}')", (d,))
        rolled, purged = S.daily(self.app)
        self.assertEqual((rolled, purged), (2, 2))
        self.assertEqual(self.db('select day from altiora_stats_events'), [(recent,)])
        self.assertEqual(sorted(self.db('select day, count from altiora_stats_daily')), [(old, 2), (recent, 1)])
        S.daily(self.app)
        self.assertEqual(sorted(self.db('select day, count from altiora_stats_daily')), [(old, 2), (recent, 1)])
        dash = S.dashboard(self.app.store, today)
        self.assertEqual(dash['totals']['last_30_days'], 3)

    def test_a_members_own_visits_and_editors_visits_do_not_count_toward_their_numbers(self):
        own = self.account('vidushi')
        editor = self.account('sophia', 'editor')
        visitor = [{'kind': 'profile_view', 'page': '/team/', 'dims': {'member': 'vidushi'}},
                   {'kind': 'member_link', 'page': '/team/', 'dims': {'member': 'vidushi', 'kind': 'github'}}]
        self.beacon(visitor)
        self.beacon(visitor, Cookie='%s=%s' % (api.COOKIE, own))
        self.beacon(visitor, Cookie='%s=%s' % (api.COOKIE, editor))
        self.beacon([{'kind': 'view', 'page': '/team/'}], Cookie='%s=%s' % (api.COOKIE, editor))
        self.app.stats.viewers.clear()
        kinds = sorted(json.loads(r[0])['kind'] for r in self.rows())
        self.assertEqual([k for k in kinds if k != 'form'], ['member_link', 'profile_view'])
        st, j, _ = self.req('GET', '/api/account/stats', headers={'Cookie': '%s=%s' % (api.COOKIE, own)})
        self.assertEqual(st, 200)
        self.assertTrue(j['on'])
        self.assertEqual(sum(w[1] for w in j['weeks']), 1)
        self.assertEqual(j['links'], [['github', 1]])

    def test_show_email_presses_are_counted_for_the_member_without_who_pressed(self):
        self.app.store.put_member('kimberly', {'id': 'kimberly', 'name': 'Kimberly', 'status': 'published',
                                               'contact': {'email': {'value': 'synthetic@example.org', 'show': True, 'mine': True}}}, {}, by='test', action='test')
        st, j, _ = self.req('GET', '/api/profile/kimberly/email')
        self.assertEqual(st, 200)
        rows = [json.loads(r[0]) for r in self.rows()]
        self.assertEqual([(r['kind'], r['dims']) for r in rows], [('email_shown', {'member': 'kimberly'})])
        self.assertNotIn('synthetic@example.org', self.everything())

    def test_forms_are_counted_as_funnels_with_reasons(self):
        origin = {'Origin': 'http://127.0.0.1:%d' % self.port}
        self.req('GET', '/api/forms/member-profile', headers={'Authorization': 'Bearer not-a-real-link'})
        self.req('POST', '/api/account/sign-in', {'username': 'nobody', 'password': 'wrong password here'}, origin)
        rows = [json.loads(r[0]) for r in self.rows()]
        steps = sorted((r['dims']['form'], r['dims']['step'], r['dims']['reason']) for r in rows if r['kind'] == 'form')
        self.assertEqual(steps, [('member-profile', 'rejected', 'link-unknown'), ('sign-in', 'rejected', 'wrong')])

    def test_server_errors_are_counted_by_route(self):
        self.req('GET', '/what-someone-typed-SYNTHETIC/')
        self.req('GET', '/api/listings/some-id')
        rows = sorted((json.loads(r[0])['page'], json.loads(r[0])['dims']['status']) for r in self.rows())
        self.assertEqual(rows, [('/api/listings/:id', 401), ('unknown', 404)])

    def test_the_site_works_exactly_as_before_when_statistics_cannot_be_saved(self):
        store = self.app.store

        def broken(*a, **k):
            raise ConnectionError('database down')
        real = (store.stats_insert, store.stats_viewer)
        store.stats_insert, store.stats_viewer = broken, broken
        try:
            for path in ('/', '/team/', '/privacy/', '/help/'):
                self.assertEqual(self.req('GET', path)[0], 200, path)
            self.assertEqual(self.beacon([{'kind': 'view', 'page': '/team/'}])[0], 204)
            self.assertEqual(self.req('GET', '/no-such-page/')[0], 404)
            self.app.stats.flush()
            self.assertTrue(self.app.stats.thread.is_alive())
        finally:
            store.stats_insert, store.stats_viewer = real
        self.beacon([{'kind': 'view', 'page': '/team/'}])
        self.assertEqual(len(self.rows()), 1)

    def test_the_review_page_dashboard_and_csv(self):
        self.beacon([{'kind': 'view', 'page': '/team/', 'device': 'phone'},
                     {'kind': 'search', 'page': '/start/', 'value': 0, 'dims': {'zero': True}},
                     {'kind': 'perf', 'page': '/', 'device': 'phone', 'dims': {'metric': 'lcp'}, 'value': 3100}])
        self.app.stats.flush()
        st, j, _ = self.req('GET', '/api/admin/stats', headers={'X-Admin-Token': T.ADMIN})
        self.assertEqual(st, 200)
        self.assertTrue(j['on'])
        self.assertEqual(j['totals']['today'], 1)
        self.assertEqual(j['searches'], [['/start/', 1, 1]])
        self.assertEqual(j['performance'], [['/', 'phone', 'lcp', 4000, 4000, 1]])
        self.assertEqual(len(j['by_day']), 30)
        st, body, r = self.req('GET', '/api/admin/stats/csv', headers={'X-Admin-Token': T.ADMIN})
        self.assertEqual((st, r.getheader('Content-Type')), (200, 'text/csv; charset=utf-8'))
        self.assertTrue(body.startswith(b'day,kind,page,device,referrer,details,value,count'))
        self.assertEqual(self.req('GET', '/api/admin/stats')[0], 401)
        st, j, _ = self.req('GET', '/api/admin/invites', headers={'X-Admin-Token': T.ADMIN})
        self.assertTrue(j['analytics'])


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the statistics server tests')
class ServerSwitchedOff(Server):
    enable = 'accounts'

    def test_nothing_is_recorded_while_the_module_is_off(self):
        self.assertEqual(self.beacon([{'kind': 'view', 'page': '/team/'}])[0], 204)
        self.req('GET', '/no-such-page/')
        self.req('GET', '/admin/')
        self.assertEqual(self.rows(), [])
        self.assertEqual(self.db('select count(*) from altiora_stats_events'), [(0,)])
        st, j, _ = self.req('GET', '/api/admin/stats', headers={'X-Admin-Token': T.ADMIN})
        self.assertEqual(j, {'on': False})


for name in dir(Server):
    if name.startswith('test_') and name != 'test_nothing_is_recorded_while_the_module_is_off':
        setattr(ServerSwitchedOff, name, None)


if __name__ == '__main__':
    unittest.main()


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the statistics browser test')
class Browser(Server):

    def visit(self, **cfg):
        import subprocess
        p = subprocess.run(['node', os.path.join(REPO, 'tests', 'stats_browser.js'), json.dumps(dict(cfg, base='http://127.0.0.1:%d' % self.port))],
                           capture_output=True, text=True, cwd=REPO, timeout=600)
        self.assertEqual(p.returncode, 0, p.stderr[-3000:])
        out = json.loads(p.stdout)
        self.assertEqual(out['problems'], [], out)
        self.assertEqual(out['storage'], [], 'the statistics must not leave cookies or stored data')
        time.sleep(1)

    def test_a_page_reached_without_a_load_is_counted_like_any_other(self):
        from tests.test_review_editor import browser_missing
        if browser_missing():
            self.skipTest(browser_missing())
        self.visit(mode='links')
        rows = [json.loads(r[0]) for r in self.rows()]
        self.assertEqual([r['page'] for r in rows if r['kind'] == 'view'],
                         ['/team/', '/programmes/', '/programmes/global-health-literacy/', '/programmes/', '/team/', '/opportunities/'])
        self.assertEqual({r['ref'] or '' for r in rows if r['kind'] == 'view'}, {''})
        self.assertEqual([r['page'] for r in rows if r['kind'] == 'search'], ['/opportunities/'])
        self.assertEqual({r['page'] for r in rows if r['kind'] == 'perf'}, {'/team/'}, 'only the first page was loaded, so only it has a speed')

    def test_in_a_real_browser_counts_arrive_and_nothing_private_does(self):
        from tests.test_review_editor import browser_missing
        if browser_missing():
            self.skipTest(browser_missing())
        st, j, _ = self.req('POST', '/api/admin/accounts', {'member_id': 'maven'}, {'X-Admin-Token': T.ADMIN})
        setup = j['path']
        secret = 'zqxsyntheticwordzqx'
        counts = {}
        for mode in ('gpc', 'automation', 'headless-ua', 'person'):
            self.visit(setup=setup, secret=secret, mode=mode)
            counts[mode] = len([r for r in self.rows() if mode == 'gpc' or json.loads(r[0])['kind'] != 'form'])
        self.assertEqual(counts['gpc'], 0, 'Global Privacy Control: nothing is counted')
        self.assertEqual(counts['automation'], 0, 'a browser driven by automation sends nothing')
        self.assertEqual(counts['headless-ua'], 0, 'a headless browser is a bot and is not counted')
        self.assertGreater(counts['person'], 0)
        rows = [json.loads(r[0]) for r in self.rows()]
        kinds = {r['kind'] for r in rows}
        for k in ('view', 'home_view', 'search', 'start_path', 'help_country', 'perf'):
            self.assertIn(k, kinds, sorted((r['kind'], r['page']) for r in rows))
        self.assertEqual({r['dims']['view'] for r in rows if r['kind'] == 'home_view'} >= {'health', 'knowledge', 'opportunity'}, True, rows)
        self.assertEqual({'/', '/start/', '/opportunities/', '/help/'} - {r['page'] for r in rows if r['kind'] == 'perf'}, set(), 'each page says how fast it was when somebody leaves it')
        self.assertIn('/account/setup/', {r['page'] for r in rows})
        everything = self.everything()
        self.assertNotIn(secret, everything)
        self.assertNotIn(setup.split('#t=')[1], everything)
        self.assertNotIn('HeadlessChrome', everything)
        if SHOTS:
            with open(os.path.join(SHOTS, 'browser-events.json'), 'w') as f:
                json.dump(rows, f, indent=1, default=str)


for name in dir(Server):
    if name.startswith('test_'):
        setattr(Browser, name, None)
