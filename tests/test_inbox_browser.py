"""The new member pages in a real browser, in English and in Arabic laid out right to left, at 390 and 1440 pixels:
the Ask to contact form on the team page (opened, filled and sent by keyboard), the account page's numbers, contact
settings and inbox button, the inbox, the editors' contact queue and the statistics dashboard on the review page.
Each page is checked with axe (WCAG 2.1 A and AA) and screenshots go to $ALTIORA_SHOTS. Needs PostgreSQL
(ALTIORA_TEST_DATABASE_URL), Node.js with Playwright and Chromium, and axe-core (ALTIORA_AXE, the path to
axe.min.js). The pages' own words are English; the Arabic run checks right-to-left layout with Arabic member text."""
import datetime
import json
import os
import subprocess
import tempfile
import time
import unittest

import tests.test_server as T
import tests.test_members as TM
from tests.helpers import REPO, load, save
from tests.test_members import _skip_inherited, _values
from tests.test_review_editor import browser_missing

SCRIPT = os.path.join(REPO, 'tests', 'inbox_browser.js')
SHOTS = os.environ.get('ALTIORA_SHOTS') or tempfile.mkdtemp(prefix='altiora-shots-')
AXE = os.environ.get('ALTIORA_AXE') or '/tmp/axe/node_modules/axe-core/axe.min.js'
ENABLE = 'accounts,inbox,contact-requests,analytics'
MEMBERS = {
    'en': {'id': 'kole', 'values': _values(), 'sender': 'Synthetic Visitor',
           'message': 'Hello, I read your statement and would like to ask about the robotics club.',
           'badMessage': 'Call me on +20 100 123 4567 any time.'},
    'ar': {'id': 'maven', 'values': _values(name='عضوة تجريبية', statement='بيان تجريبي طويل بما يكفي لاجتياز الفحوصات المطلوبة هنا.',
                                            bio='مقدمة تجريبية قصيرة.', activities=['نادي الروبوتات', 'فريق المناظرة']),
           'sender': 'زائر تجريبي', 'message': 'مرحبا، قرأت بيانك وأود أن أسأل عن نادي الروبوتات من فضلك.',
           'badMessage': 'اتصلي بي على +20 100 123 4567 في أي وقت.'},
}


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the inbox browser test')
@unittest.skipIf(browser_missing(), browser_missing())
@unittest.skipUnless(os.path.exists(AXE), 'set ALTIORA_AXE to the path of axe.min.js to run the inbox browser test')
@_skip_inherited
class InboxBrowser(TM.Accounts.__bases__[0]):

    @classmethod
    def setUpClass(cls):
        cls.env_before = os.environ.get('ALTIORA_ENABLE')
        os.environ['ALTIORA_ENABLE'] = ENABLE
        super().setUpClass()
        path = cls.tc.path('modules.json')
        mods = load(path)
        for m in mods['modules']:
            if m['id'] == 'contact-requests':
                m['policy'] = dict(m.get('policy') or {}, per_connection_hour=50)
        save(path, mods)
        p = cls.tc.build('--preview', env={'ALTIORA_ENABLE': ENABLE})
        assert p.returncode == 0, p.stdout + p.stderr

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        if cls.env_before is None:
            os.environ.pop('ALTIORA_ENABLE', None)
        else:
            os.environ['ALTIORA_ENABLE'] = cls.env_before

    def stamp(self, age=30):
        import hashlib
        import hmac
        t = str(int(time.time() - age))
        return t + '.' + hmac.new(self.app.secret, t.encode(), hashlib.sha256).hexdigest()[:24]

    def seed_numbers(self, mid):
        today = datetime.date.today()
        for w in range(6):
            day = today - datetime.timedelta(weeks=w)
            self.db("insert into altiora_stats_daily (day, kind, page, device, ref, dims, value, count) values "
                    "(%s, 'profile_view', '/team/', 'phone', '', %s::jsonb, null, %s), "
                    "(%s, 'email_shown', '/team/', 'desktop', '', %s::jsonb, null, %s), "
                    "(%s, 'member_link', '/team/', 'desktop', '', %s::jsonb, null, 2)",
                    (day, json.dumps({'member': mid}), 3 + w, day, json.dumps({'member': mid}), w % 2,
                     day, json.dumps({'member': mid, 'kind': 'LinkedIn'})))

    def seed_site(self):
        today = datetime.date.today()
        for d in range(10):
            day = today - datetime.timedelta(days=d)
            self.db("insert into altiora_stats_daily (day, kind, page, device, ref, dims, value, count) values "
                    "(%s, 'view', '/', 'phone', '', '{}'::jsonb, null, %s), (%s, 'view', '/team/', 'desktop', '', '{}'::jsonb, null, %s), "
                    "(%s, 'search', '/opportunities/', 'phone', '', '{\"where\": \"finder\", \"results\": \"1-5\"}'::jsonb, null, 4)",
                    (day, 20 + d, day, 5 + d, day))

    def test_the_new_pages_in_english_and_arabic_at_two_widths(self):
        es, secret = self.editor('sophia')
        used = int(time.time() // 30)
        for lang, m in MEMBERS.items():
            self.account(m['id'])
            s = self.sign_in(m['id'])[2]
            st, j, _ = self.call('POST', '/api/account/profile', {'consent': True, 'values': m['values']}, session=s)
            self.assertEqual(st, 200, j)
            st, j, _ = self.call('POST', '/api/account/contact-settings', {'requests': True, 'consent': True}, session=s)
            self.assertEqual(st, 200, j)
            self.seed_numbers(m['id'])
        self.seed_site()
        self.app.build_enabled = True
        ok, msg = self.app.rebuild()
        self.assertTrue(ok, msg)
        cfg = {'base': 'http://127.0.0.1:%d' % self.port, 'password': 'a long synthetic passphrase', 'shots': SHOTS, 'axe': AXE,
               'admin': T.ADMIN, 'editor': {'id': 'sophia', 'secret': secret, 'used': used},
               'members': {k: {'id': v['id'], 'sender': v['sender'], 'badMessage': v['badMessage']} for k, v in MEMBERS.items()}}
        result = {'problems': [], 'steps': [], 'axe': {}}
        for lang, m in MEMBERS.items():
            for width in (390, 1440):
                self.seed_inbox(m, es)
                cfg.update(lang=lang, width=width)
                p = subprocess.run(['node', SCRIPT, json.dumps(cfg)], capture_output=True, text=True, cwd=REPO, timeout=900)
                self.assertEqual(p.returncode, 0, p.stderr[-3000:])
                out = json.loads(p.stdout)
                cfg['editor']['used'] = out.get('used', cfg['editor']['used'])
                result['problems'] += out['problems']
                result['steps'] += out['steps']
                result['axe'].update(out['axe'])
        with open(os.path.join(SHOTS, 'axe-new-pages.json'), 'w', encoding='utf-8') as f:
            json.dump(result, f, indent=1, ensure_ascii=False)
        self.assertEqual(result['problems'], [], json.dumps(result, indent=1, ensure_ascii=False)[-4000:])
        self.assertEqual(len(result['axe']), 20)
        self.assertEqual([k for k, v in result['axe'].items() if v['violations']], [])

    def seed_inbox(self, m, es):
        self.app.limits.hits.clear()
        for _ in range(2):
            st, j, _ = self.call('POST', '/api/contact/%s' % m['id'], {'name': m['sender'], 'email': 'synthetic.visitor@example.org',
                                                                       'message': m['message'], 'started': self.stamp(), 'website': ''})
            self.assertEqual(st, 200, j)
        first = [c for c in self.app.store.contacts(member_id=m['id']) if c['status'] == 'screening'][-1]['id']
        self.assertEqual(self.call('POST', '/api/editor/contacts/%d/release' % first, session=es)[0], 200)
        acc = self.app.store.account_for_member(m['id'])
        self.app.store.notify(acc, 'picture_approved')
        self.app.store.notify(acc, 'listing_recheck', 'synthetic-listing', 'The 90-day check is overdue. Open the provider\'s page, then verify it again.')
        self.app.store.notify(acc, 'reported', 'profile:%s' % m['id'])
