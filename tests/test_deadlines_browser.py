"""The deadlines module in a real browser, in English and in Arabic laid out right to left, at 390 and 1440 pixels:
the finder and a listing page in each state (far off, closing soon, closes today, closed, opens soon, dates not
announced), the saved tray, filtering, saving and downloading the saved calendar file by keyboard alone, axe (WCAG 2.1
A and AA) on every page, measured contrast for every new badge, and the same pages without JavaScript. The browser's
clock is held at midday UTC on 17 December 2026 in London. Needs Node.js with Playwright and Chromium, and axe-core
(ALTIORA_AXE). Screenshots go to $ALTIORA_SHOTS. Every listing is synthetic and exists only in the tests."""
import functools
import http.server
import json
import os
import subprocess
import tempfile
import threading
import unittest

from altiora.server import WebServer
from tests.helpers import REPO, TempContent
from tests.test_deadlines import STATES, fill
from tests.test_review_editor import browser_missing

SCRIPT = os.path.join(REPO, 'tests', 'deadlines_browser.js')
SHOTS = os.environ.get('ALTIORA_SHOTS') or tempfile.mkdtemp(prefix='altiora-shots-')
AXE = os.environ.get('ALTIORA_AXE') or '/tmp/axe/node_modules/axe-core/axe.min.js'
NOW = '2026-12-17T12:00:00Z'


def serve(folder):
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=folder)
    handler.log_message = lambda *a: None
    httpd = WebServer(('127.0.0.1', 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def run(base, mode, shots, lang, width, scale=1):
    cfg = {'base': base, 'mode': mode, 'shots': shots, 'axe': AXE, 'lang': lang, 'width': width, 'now': NOW,
           'timezone': 'Europe/London', 'states': list(STATES), 'scale': scale}
    p = subprocess.run(['node', SCRIPT, json.dumps(cfg)], capture_output=True, text=True, cwd=REPO, timeout=600)
    assert p.returncode == 0, p.stderr[-3000:]
    return json.loads(p.stdout)


@unittest.skipIf(browser_missing(), browser_missing())
@unittest.skipUnless(os.path.exists(AXE), 'set ALTIORA_AXE to the path of axe.min.js to run the deadlines browser test')
class DeadlinesBrowser(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        fill(cls.tc)
        p = cls.tc.build(env={'ALTIORA_ENABLE': 'deadlines'})
        assert p.returncode == 0, p.stdout + p.stderr
        cls.httpd = serve(cls.tc.out)

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tc.cleanup()

    def test_every_state_in_english_and_arabic_at_two_widths(self):
        base = 'http://127.0.0.1:%d' % self.httpd.server_address[1]
        result = {'problems': [], 'axe': {}, 'contrast': {}, 'keyboard': {}, 'badges': {}, 'ics': {}}
        for lang in ('en', 'ar'):
            for width in (390, 1440):
                got = run(base, 'after', SHOTS, lang, width)
                for k in ('axe', 'contrast', 'keyboard'):
                    result[k].update(got[k])
                result['problems'] += got['problems']
                result['badges']['%s-%d' % (lang, width)] = got.get('badges')
                result['ics']['%s-%d' % (lang, width)] = got.get('ics')
        with open(os.path.join(SHOTS, 'deadlines-browser.json'), 'w', encoding='utf-8') as f:
            json.dump(result, f, indent=1, ensure_ascii=False)
        self.assertEqual(result['problems'], [], json.dumps(result['problems'], indent=1, ensure_ascii=False))
        self.assertEqual([k for k, v in result['axe'].items() if v['violations']], [])
        self.assertEqual(len(result['axe']), 4 * 8)
        cards = {c['id']: c['badges'] for c in result['badges']['en-1440']}
        self.assertEqual(cards['synthetic-closing-soon'][:2], ['Closing soon [badge soon]', 'Closes in 9 days [badge]'])
        self.assertEqual(cards['synthetic-closes-today'][:2], ['Closing soon [badge soon]', 'Closes today [badge]'])
        self.assertEqual(cards['synthetic-far-off'][:2], ['Open now [badge ok]', 'Closes in 74 days [badge]'])
        self.assertEqual(cards['synthetic-closed'][0], 'Closed [badge bad]')
        self.assertEqual(cards['synthetic-opens-soon'][0], 'Opens 1 February 2027 [badge warn]')
        self.assertEqual(cards['synthetic-not-announced'][0], 'Dates not announced [badge warn]')
        self.assertNotIn('Closes', ' '.join(cards['synthetic-opens-soon'] + cards['synthetic-closed'] + cards['synthetic-not-announced']))
        self.assertEqual([c['id'] for c in result['badges']['en-1440']][:3],
                         ['synthetic-closes-today', 'synthetic-closing-soon', 'synthetic-far-off'])
        for v in result['contrast'].values():
            self.assertGreaterEqual(v['ratio'], 4.5, v)


if __name__ == '__main__':
    unittest.main()
