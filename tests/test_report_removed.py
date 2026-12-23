import json
import os
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from altiora import stats
from tests.browser_kit import BrowserArea
from tests.helpers import REPO, TempContent, save
from tests.test_members import _skip_inherited

CARD = {'status': 'published', 'statement': 'A synthetic statement long enough.', 'activities': ['Synthetic club']}


def queue_member(area, mid='jerry'):
    area.app.store.put_member(mid, dict(CARD, id=mid, name='Synthetic ' + mid.title(), contact={'email': {'value': 'synthetic@example.org', 'show': True, 'mine': True}, 'links': []}), {})


class Pages(unittest.TestCase):

    def test_no_page_and_no_script_offers_report(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        tc.publish('opportunities', 'harvard-cs50x')
        save(tc.path('members', 'ney.json'), dict(CARD, id='ney', name='Synthetic Ney', email_shown=True))
        save(tc.path('members', 'sam.json'), dict(CARD, id='sam', name='Synthetic Sam'))
        p = tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        files = tc.read_all()
        self.assertIn('data-show-email="ney"', files['team/index.html'])
        self.assertEqual(files['team/index.html'].count('class="member-actions"'), 1)
        for rel, text in files.items():
            if rel.endswith('.html'):
                self.assertNotRegex(text, r'data-report|report-form|>\s*Report\s*<|What is wrong with this profile', rel)
        for name in ('member.js', 'account-more.js', 'site.css'):
            with open(os.path.join(REPO, 'static', name), encoding='utf-8') as f:
                self.assertNotRegex(f.read(), r'data-report|report-form|omeone reported|\'report\'', name)
        self.assertNotIn('report', stats.FORMS)


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the report tests')
@_skip_inherited
class Server(TA.RoleLimits.__bases__[0]):

    def test_the_route_is_gone_and_show_email_still_works(self):
        queue_member(self)
        before = self.db('select count(*) from altiora_reports')
        for kind, target in (('profile', 'jerry'), ('listing', 'x')):
            st, j, _ = self.call('POST', '/api/report', {'kind': kind, 'target': target, 'reason': 'This is a synthetic report.'})
            self.assertEqual(st, 404, j)
        self.assertEqual(self.db('select count(*) from altiora_reports'), before)
        st, j, _ = self.call('GET', '/api/profile/jerry/email')
        self.assertEqual((st, j['email']), (200, 'synthetic@example.org'))

    def test_a_stored_report_can_still_be_read_and_closed_and_is_kept(self):
        editor = self.make('sophia', 'editor')
        rid = self.app.store.add_report('profile', 'jerry', 'An old synthetic report.', 'k')
        q = self.call('GET', '/api/editor/queue', session=editor)[1]
        self.assertEqual([(r['id'], r['target'], r['reason']) for r in q['reports']], [(rid, 'jerry', 'An old synthetic report.')])
        self.assertEqual(self.call('POST', '/api/editor/reports/%d/close' % rid, {}, session=editor)[0], 200)
        self.assertEqual(self.call('GET', '/api/editor/queue', session=editor)[1]['reports'], [])
        self.assertEqual(self.db('select status, closed_by, reason from altiora_reports where id = %s', (rid,)), [('closed', 'account:sophia', 'An old synthetic report.')])


@_skip_inherited
class Browser(BrowserArea):

    def tearDown(self):
        self.app.preview, self.app.build_enabled = True, False
        self.tc.admin_area(False)
        super().tearDown()

    def test_the_team_page_and_the_editors_queue(self):
        queue_member(self)
        self.tc.admin_area(True)
        self.app.preview, self.app.build_enabled = False, True
        ok, message = self.app.rebuild()
        self.assertTrue(ok, message)
        editor = self.make('sophia', 'editor')
        self.app.store.add_report('profile', 'jerry', 'An old synthetic report.', 'k')
        self.app.store.add_report('listing', 'synthetic', 'Another old synthetic report.', 'k')
        self.drive('report_removed.js', editor=editor)
        self.assertEqual(self.db('select count(*) from altiora_reports where status = %s', ('closed',))[0][0], 2)


if __name__ == '__main__':
    unittest.main()
