"""The admin area, the listing drafts and the Input button in a real browser, in English and in Arabic laid out right to
left, at 390 and 1440 pixels: add a member, add an opportunity and both Input routes, by keyboard alone, with axe
(WCAG 2.1 A and AA) on every page and state, and screenshots in $ALTIORA_SHOTS. Needs PostgreSQL
(ALTIORA_TEST_DATABASE_URL), Node.js with Playwright and Chromium, and axe-core (ALTIORA_AXE). The Google file is a
stand-in served from the test, never Google itself."""
import base64
import datetime
import json
import os
import subprocess
import tempfile
import time
import unittest
from unittest import mock

import tests.test_admin_area as TA
import tests.test_server as T
from tests.helpers import REPO, fixture
from tests.test_members import _skip_inherited
from tests.test_review_editor import browser_missing
from altiora import accounts as A
from altiora import api
from altiora import tables as X

SCRIPT = os.path.join(REPO, 'tests', 'admin_browser.js')
SHOTS = os.environ.get('ALTIORA_SHOTS') or tempfile.mkdtemp(prefix='altiora-shots-')
AXE = os.environ.get('ALTIORA_AXE') or '/tmp/axe/node_modules/axe-core/axe.min.js'
ENABLE = 'admin-area,listing-drafts,input,analytics'
TEAM = [('synthetic-a', 'Synthetic A', '2026-12-01'), ('synthetic-b', 'Synthetic B', '2026-12-01'), ('synthetic-b-2', 'Synthetic B', '2026-12-09'),
        ('synthetic-c', 'سارة', '2026-12-01'), ('synthetic-d', 'A synthetic person with a very long name to show', '2026-12-01')]
WORK = {'foundation': 'health', 'interest': '', 'programme': 'health/global-health-literacy'}
PEOPLE = {'en': {'member': 'Synthetic Keyboard Member', 'title': 'Synthetic Keyboard Programme', 'pending': 'Synthetic Waiting Member',
                 'answer': 'Synthetic Shared Link Answer'},
          'ar': {'member': 'عضو تجريبي بلوحة المفاتيح', 'title': 'برنامج تجريبي بلوحة المفاتيح', 'pending': 'عضو تجريبي ينتظر',
                 'answer': 'إجابة تجريبية من الرابط المشترك'}}


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the admin area browser test')
@unittest.skipIf(browser_missing(), browser_missing())
@unittest.skipUnless(os.path.exists(AXE), 'set ALTIORA_AXE to the path of axe.min.js to run the admin area browser test')
@_skip_inherited
class AdminBrowser(TA.RoleLimits.__bases__[0]):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        p = cls.tc.build('--preview', env={'ALTIORA_ENABLE': ENABLE})
        assert p.returncode == 0, p.stdout + p.stderr

    def seed(self, lang):
        st = self.app.store
        names = PEOPLE[lang]
        st.add_submission('member-profile', {'name': names['answer'], 'statement': 'A synthetic statement written only for the browser test.',
                                             'bio': '', 'consent': True},
                          {'photo_full': ('webp', fixture('avatar-512-exif.webp')), 'photo_small': ('webp', fixture('avatar-128-exif.webp'))})
        st.add_pending_members([(names['pending'], [WORK])],
                               'members.docx', 'test')
        day = datetime.date.today()
        self.db("delete from altiora_stats_daily")
        for d in range(5):
            self.db("insert into altiora_stats_daily (day, kind, page, device, ref, dims, value, count) values "
                    "(%s, 'view', '/', 'phone', '', '{}'::jsonb, null, %s)", (day - datetime.timedelta(days=d), 10 + d))

    @mock.patch.dict(os.environ, {'ALTIORA_ENABLE': ENABLE})
    def test_admin_area_drafts_and_input_by_keyboard_in_english_and_arabic(self):
        secret = A.new_totp_secret()
        self.make('simon', 'admin', two_step=False)
        self.app.store.set_totp('simon', secret, True)
        self.make('amaroo')
        self.app.build_enabled = True
        for mid, name, day in TEAM:
            self.app.store.put_member(mid, {'id': mid, 'name': name, 'status': 'published', 'statement': 'A synthetic statement by %s.' % mid,
                                            'approved_on': day, 'focus': [WORK] if mid == 'synthetic-a' else []}, {})
        result = {'problems': [], 'steps': [], 'axe': {}}
        used = int(time.time() // 30)
        for lang in ('en', 'ar'):
            names = PEOPLE[lang]
            for width in (390, 1440):
                self.app.limits.hits.clear()
                self.app.store.save_team([], [], 'test')
                self.db('delete from altiora_team_roles')
                self.seed(lang)
                stamp = '%s-%d' % (lang, width)
                rows = [TA.opp_row(Title='%s %s' % (names['title'], stamp), **{'Where to apply': 'https://example.org/apply-%s' % stamp,
                                                                                 'The page you checked': 'https://example.org/about-%s' % stamp}),
                        TA.opp_row(Title='Synthetic Broken Row', **{'Where to apply': 'not an address', 'Kind': 'Grant'})]
                sheet = TA.csv_bytes([{'Name': '%s %s' % (names['pending'], stamp), 'Programmes': 'Mental Health & Psychological Wellbeing'}])
                cfg = {'base': 'http://127.0.0.1:%d' % self.port, 'password': TA.PASSWORD, 'shots': SHOTS, 'axe': AXE, 'lang': lang,
                       'width': width, 'used': used, 'admin': {'id': 'simon', 'secret': secret}, 'member': 'amaroo',
                       'newMember': '%s %s' % (names['member'], stamp), 'csv': TA.csv_bytes(rows).decode('utf-8'),
                       'google': TA.SHEET, 'address': 'https://example.org/programme-%s' % stamp,
                       'listingTitle': '%s %s draft' % (names['title'], stamp),
                       'quote': 'Applications are open all year.', 'team': {'double': 'synthetic-b', 'instead': 'synthetic-b-2', 'programme': 'Global Health Literacy & Engagement'}}
                with mock.patch.object(X, 'open_url', lambda url, timeout: TA.FakeResponse(sheet, url)):
                    p = subprocess.run(['node', SCRIPT, json.dumps(cfg, ensure_ascii=False)], capture_output=True, text=True, cwd=REPO, timeout=900)
                self.assertEqual(p.returncode, 0, p.stderr[-3000:])
                got = json.loads(p.stdout)
                used = got['used']
                for k in ('problems', 'steps'):
                    result[k] += got[k]
                result['axe'].update(got['axe'])
        with open(os.path.join(SHOTS, 'axe-admin-area.json'), 'w', encoding='utf-8') as f:
            json.dump(result, f, indent=1, ensure_ascii=False)
        self.assertEqual(result['problems'], [], json.dumps(result, indent=1, ensure_ascii=False)[-5000:])
        self.assertEqual([k for k, v in result['axe'].items() if v['violations']], [])
        self.assertGreaterEqual(len(result['axe']), 40)
        published = [r for r in self.app.store.listings() if r['origin'] == 'input' and r['status'] != 'review']
        self.assertEqual(published, [])


if __name__ == '__main__':
    unittest.main()
