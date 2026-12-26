"""The editors' queue for listings in a real browser, at 390 and 1440 pixels: verify a waiting listing right there with
the same tick and the members' own verify address, archive only after a confirmation that names the listing, and bring
the listing archived on the live site (yale-young-global-scholars-2027) back to waiting, by keyboard. Each state is
checked with axe (WCAG 2.1 A and AA) and screenshots go to $ALTIORA_SHOTS. Needs PostgreSQL
(ALTIORA_TEST_DATABASE_URL), Node.js with Playwright and Chromium, and axe-core (ALTIORA_AXE, the path to axe.min.js)."""
import datetime
import json
import os
import subprocess
import tempfile
import time
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from tests.helpers import REPO
from tests.test_editor_listings import YALE, archive_as_before
from tests.test_members import _listing, _skip_inherited
from tests.test_review_editor import browser_missing
from altiora import accounts as A
from altiora import api

SCRIPT = os.path.join(REPO, 'tests', 'editor_queue_browser.js')
SHOTS = os.environ.get('ALTIORA_SHOTS') or tempfile.mkdtemp(prefix='altiora-shots-')
AXE = os.environ.get('ALTIORA_AXE') or '/tmp/axe/node_modules/axe-core/axe.min.js'
VERIFY = 'harvard-cs50x'
ARCHIVE = 'un-volunteers-online-volunteering'
CLOSED = 'synthetic-closed-listing'


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the editors\' queue browser test')
@unittest.skipIf(browser_missing(), browser_missing())
@unittest.skipUnless(os.path.exists(AXE), 'set ALTIORA_AXE to the path of axe.min.js to run the editors\' queue browser test')
@_skip_inherited
class EditorQueueBrowser(TA.RoleLimits.__bases__[0]):

    def seed(self):
        st = self.app.store
        self.db('delete from altiora_listing_history')
        self.db('delete from altiora_listings')
        self.db('delete from altiora_events')
        self.tc.no_deadline_has_passed()
        api.import_files(self.app)
        archive_as_before(st, YALE)
        past = (datetime.date.today() - datetime.timedelta(days=3)).isoformat()
        rec = _listing(CLOSED, title='Synthetic listing whose deadline passed', status='review',
                       dates={'opens': None, 'deadline': {'date': past, 'time': '23:59', 'tz': 'UTC'}, 'rolling': False,
                              'starts': None, 'ends': None, 'notes': ''})
        rec['checks'] = dict(rec['checks'], human_checked_on=None, human_checked_by=None)
        self.assertIsNotNone(st.put_listing(CLOSED, rec, 'member', 'test', 'test'))

    def test_verify_archive_and_bring_back_in_the_editors_queue(self):
        secret = A.new_totp_secret()
        self.make('simon', 'admin', two_step=False)
        self.app.store.set_totp('simon', secret, True)
        self.make('amaroo')
        result = {'problems': [], 'steps': [], 'axe': {}, 'posts': []}
        used = int(time.time() // 30)
        for width in (390, 1440):
            self.app.limits.hits.clear()
            self.seed()
            titles = {k: self.app.store.get_listing(k)['record']['title'] for k in (VERIFY, ARCHIVE, YALE)}
            cfg = {'base': 'http://127.0.0.1:%d' % self.port, 'password': TA.PASSWORD, 'shots': SHOTS, 'axe': AXE, 'width': width,
                   'used': used, 'admin': {'id': 'simon', 'secret': secret}, 'member': 'amaroo',
                   'verify': {'id': VERIFY, 'title': titles[VERIFY], 'quotes': len(self.app.store.get_listing(VERIFY)['record']['evidence'])}, 'archive': {'id': ARCHIVE, 'title': titles[ARCHIVE]},
                   'yale': {'id': YALE, 'title': titles[YALE]}, 'closed': {'id': CLOSED}}
            p = subprocess.run(['node', SCRIPT, json.dumps(cfg, ensure_ascii=False)], capture_output=True, text=True, cwd=REPO, timeout=900)
            self.assertEqual(p.returncode, 0, p.stderr[-3000:])
            got = json.loads(p.stdout)
            used = got['used']
            for k in ('problems', 'steps', 'posts'):
                result[k] += got[k]
            result['axe'].update(got['axe'])

            st = self.app.store
            verified = st.get_listing(VERIFY)
            self.assertEqual((verified['status'], verified['verified_by']), ('published', 'simon'), width)
            self.assertEqual(verified['record']['checks']['human_checked_on'], datetime.date.today().isoformat())
            self.assertEqual(st.get_listing(CLOSED)['status'], 'review', width)
            self.assertEqual(st.get_listing(ARCHIVE)['status'], 'archived', width)
            yale = st.get_listing(YALE)
            self.assertEqual((yale['status'], yale['record']['checks']['human_checked_on']), ('review', None), width)
            self.assertEqual([e['by'] for e in st.events() if e['event'] == 'listing-editor-restore' and e['listing'] == YALE],
                             ['account:simon'], width)
        with open(os.path.join(SHOTS, 'axe-editor-queue-listings.json'), 'w', encoding='utf-8') as f:
            json.dump(result, f, indent=1, ensure_ascii=False)
        self.assertEqual(result['problems'], [], json.dumps(result, indent=1, ensure_ascii=False)[-5000:])
        self.assertEqual([k for k, v in result['axe'].items() if v['violations']], [])
        self.assertEqual(len(result['axe']), 14)
        verifies = [p for p in result['posts'] if p.endswith('/verify')]
        self.assertEqual(sorted(set(verifies)), ['/api/listings/%s/verify' % VERIFY])
        self.assertFalse([p for p in result['posts'] if p.startswith('/api/editor/') and p.endswith('/verify')])


if __name__ == '__main__':
    unittest.main()
