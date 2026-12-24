import contextlib
import datetime
import hashlib
import io
import json
import os
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from tests.browser_kit import BrowserArea
from tests.helpers import load, save
from tests.test_members import _listing, _skip_inherited
from altiora import server

VALUES = {'name': 'Victoria', 'statement': 'A synthetic statement written only for the tests.', 'bio': 'A synthetic introduction for the tests.',
          'activities': []}


def approved(lid, **kw):
    today = datetime.date.today()
    rec = _listing(lid, status='published', **kw)
    rec['checks'] = dict(rec['checks'], human_checked_on=today.isoformat(), human_checked_by='kole',
                         next_check_by=(today + datetime.timedelta(days=60)).isoformat())
    return rec


def tree(folder):
    out = {}
    for d, _, files in os.walk(folder):
        for name in files:
            path = os.path.join(d, name)
            with open(path, 'rb') as f:
                out[os.path.relpath(path, folder)] = hashlib.sha256(f.read()).hexdigest()
    return out


class Failing:

    def setUp(self):
        super().setUp()
        self.db('delete from altiora_listing_history')
        self.db('delete from altiora_listings')
        self.tc.admin_area(True)
        self.home = self.tc.path('home.json')
        self.words = load(self.home)
        self.app.preview = False
        self.app.build_enabled = True

    def tearDown(self):
        save(self.home, self.words)
        self.tc.admin_area(False)
        self.app.preview = True
        self.app.build_enabled = False
        super().tearDown()

    def rebuild(self):
        log = io.StringIO()
        with contextlib.redirect_stderr(log):
            got = self.app.rebuild()
        return got + (log.getvalue(),)

    def break_the_build(self):
        words = json.loads(json.dumps(self.words))
        del words['letter']['opening']
        save(self.home, words)

    def break_a_check(self):
        path = self.tc.path('modules.json')
        config = load(path)
        self.addCleanup(save, path, json.loads(json.dumps(config)))
        next(m for m in config['modules'] if m['id'] == 'about')['route'] = 'nowhere/'
        save(path, config)


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the rebuild tests')
@_skip_inherited
class Rebuild(Failing, TA.RoleLimits.__bases__[0]):

    def test_a_failed_rebuild_changes_no_served_file_and_logs_why(self):
        ok, _, _ = self.rebuild()
        self.assertTrue(ok)
        before = tree(self.app.site)
        self.break_the_build()
        self.app.store.put_listing('new-one', approved('new-one'), 'member', 'account:kole', 'added')
        ok, msg, log = self.rebuild()
        self.assertFalse(ok)
        self.assertEqual(tree(self.app.site), before)
        self.assertIn('site build failed', log)
        self.assertIn('opening', log)
        self.assertNotIn('opening', msg)
        self.assertEqual(self.req('GET', '/healthz')[0], 200)
        self.assertEqual(self.req('GET', '/opportunities/new-one/')[0], 404)

    def test_a_build_that_fails_its_last_check_changes_no_served_file(self):
        self.assertTrue(self.rebuild()[0])
        before = tree(self.app.site)
        self.break_a_check()
        self.app.store.put_listing('new-one', approved('new-one'), 'member', 'account:kole', 'added')
        ok, _, log = self.rebuild()
        self.assertFalse(ok)
        self.assertEqual(tree(self.app.site), before)
        self.assertIn('site build failed: ', log)
        self.assertIn('nowhere/, which was not built', log)

    def test_the_first_good_build_after_a_failure_goes_live_and_clears_the_notice(self):
        self.break_the_build()
        self.rebuild()
        admin = self.make('simon', 'admin')
        st, j, _ = self.call('GET', '/api/manage/site', session=admin)
        self.assertEqual((st, j['updating']), (200, False), j)
        self.assertIn('opening', ' '.join(j['problems']))
        self.assertTrue(j['stopped_since'])
        save(self.home, self.words)
        self.assertTrue(self.rebuild()[0])
        self.assertEqual(self.call('GET', '/api/manage/site', session=admin)[1]['updating'], True)

    def test_a_page_that_leaves_the_site_and_an_old_picture_are_removed_only_by_a_good_build(self):
        rec = approved('short-lived')
        self.app.store.put_listing('short-lived', rec, 'member', 'account:kole', 'added')
        self.assertTrue(self.rebuild()[0])
        page = os.path.join(self.app.site, 'opportunities', 'short-lived')
        old = os.path.join(self.app.site, 'assets', 'old.0000000000.webp')
        with open(old, 'wb') as f:
            f.write(b'old')
        self.db('delete from altiora_listings')
        self.break_the_build()
        self.rebuild()
        self.assertTrue(os.path.exists(page) and os.path.exists(old))
        save(self.home, self.words)
        self.assertTrue(self.rebuild()[0])
        self.assertFalse(os.path.exists(page) or os.path.exists(old))
        self.assertEqual([n for n in os.listdir(self.app.site) if 'next' in n], [])

    def test_nobody_is_told_published_or_shown_build_output(self):
        member = self.make('victoria')
        editor = self.make('sophia', 'editor')
        self.break_the_build()
        with contextlib.redirect_stderr(io.StringIO()):
            replies = [
                self.call('POST', '/api/listings', {'record': _listing('third-one'), 'verify': True, 'confirm': True}, session=member),
                self.call('POST', '/api/listings/third-one/verify', {'confirm': True, 'version': 1}, session=member),
                self.call('POST', '/api/account/profile', {'values': VALUES, 'consent': True}, session=member),
                self.call('POST', '/api/editor/profiles/victoria/hide', {}, session=editor),
                self.call('POST', '/api/editor/listings/third-one/hide', {'reason': 'A reason.'}, session=editor),
                self.call('POST', '/api/manage/cards/victoria/programmes', {'focus': []}, session=editor)]
        for st, j, _ in replies:
            self.assertEqual(st, 200, j)
            self.assertIn('could not be updated', j['message'])
            for word in ('Published', 'PROBLEM', 'Traceback', 'KeyError', 'opening', 'The site was updated', 'updated on the site'):
                self.assertNotIn(word, j['message'])
        self.assertIs(replies[2][1]['live'], False)

    def test_a_good_rebuild_still_says_published(self):
        member = self.make('victoria')
        st, j, _ = self.call('POST', '/api/listings', {'record': _listing('fourth-one'), 'verify': True, 'confirm': True}, session=member)
        self.assertEqual((st, j['message']), (200, 'Published.'))
        self.assertEqual(self.req('GET', '/opportunities/fourth-one/')[0], 200)

    def test_the_daily_check_tries_again_after_a_failure(self):
        self.break_the_build()
        self.assertFalse(self.rebuild()[0])
        with contextlib.redirect_stderr(io.StringIO()) as log:
            server.daily(self.app)
        self.assertIn('site build failed', log.getvalue())
        save(self.home, self.words)
        server.daily(self.app)
        self.assertTrue(self.app.build_state()['updating'])

    def test_a_build_that_cannot_even_start_is_a_failure_and_not_a_crash(self):
        self.assertTrue(self.rebuild()[0])
        before = tree(self.app.site)
        real = self.app.store.materialize
        self.app.store.materialize = lambda *a, **k: 1 / 0
        try:
            ok, msg, log = self.rebuild()
        finally:
            self.app.store.materialize = real
        self.assertFalse(ok)
        self.assertIn('ZeroDivisionError', log)
        self.assertEqual(tree(self.app.site), before)


@_skip_inherited
class NoticeInTheAdminArea(Failing, BrowserArea):

    def test_the_admin_area_says_the_site_has_stopped_updating(self):
        admin = self.make('simon', 'admin')
        self.break_the_build()
        self.app.preview = True
        self.rebuild()
        self.drive('site_notice_browser.js', session=admin, box='site-stopped', words='The site has stopped updating', reason='opening')

    def test_the_admin_area_names_the_records_left_off_the_site(self):
        admin = self.make('simon', 'admin')
        self.db('insert into altiora_listings (id, record, status, origin, added_by) values (%s, %s::jsonb, %s, %s, %s)',
                ('odd-one', json.dumps(dict(approved('odd-one'), interests=[1])), 'published', 'member', 'account:kole'))
        self.app.preview = True
        self.rebuild()
        self.drive('site_notice_browser.js', session=admin, box='site-left-out', words='Some records are missing from the site',
                   reason='opportunities/odd-one: interests item 1 must be text')
