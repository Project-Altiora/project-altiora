import base64
import hashlib
import hmac
import http.client
import http.server
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import unittest

from tests.helpers import REPO, TempContent, gradient, png
from altiora.server import App, clean_photo, make_handler

ADMIN = 'test-admin-token-0123456789abcdef'
SCRIPT = os.path.join(REPO, 'tests', 'review_editor.js')


def browser_missing():
    if not shutil.which('node'):
        return 'Node.js is not installed'
    p = subprocess.run(['node', '-e', "const p = require('playwright').chromium.executablePath();"
                        "process.exit(require('fs').existsSync(p) ? 0 : 1)"], capture_output=True, cwd=REPO)
    return None if p.returncode == 0 else 'Playwright with Chromium is not installed for Node.js'


@unittest.skipIf(browser_missing(), browser_missing())
class ReviewEditor(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        p = cls.tc.build('--preview')
        assert p.returncode == 0, p.stdout + p.stderr
        cls.data = tempfile.mkdtemp(prefix='altiora-data-')
        cls.app = App(cls.tc.out, cls.data, cls.tc.content, admin_token=ADMIN, preview=True, build=True)
        handler = make_handler(cls.app)
        handler.log_message = lambda *a: None
        cls.httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()
        cls.base = 'http://127.0.0.1:%d' % cls.httpd.server_address[1]
        token, _ = cls.app.store.create_invite('member-profile', None, days=14, max_uses=500)
        cls.ids = {key: cls.send(token, name) for key, name in
                   (('edited', 'Synthetic Edited'), ('reset', 'Synthetic Reset'), ('open', 'Synthetic Open Editor'))}
        cls.sent = {key: {k: cls.app.store.file(sid, k) for k in ('photo_full', 'photo_small')} for key, sid in cls.ids.items()}
        wide = os.path.join(cls.data, 'wide-gradient.png')
        with open(wide, 'wb') as f:
            f.write(png(800, 600, lambda y: bytes(v for x in range(800) for v in (x * 255 // 799, y * 255 // 599, 128))))
        cfg = {'base': cls.base, 'link': '/forms/member-profile/#t=' + token, 'admin': ADMIN, 'wide': wide, 'ids': cls.ids}
        p = subprocess.run(['node', SCRIPT, json.dumps(cfg)], capture_output=True, text=True, cwd=REPO, timeout=900)
        assert p.returncode == 0, p.stdout[-2000:] + p.stderr[-4000:]
        cls.out = json.loads(p.stdout)

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tc.cleanup()
        shutil.rmtree(cls.data, ignore_errors=True)

    @classmethod
    def send(cls, token, name):
        t = str(int(time.time() - 30))
        body = {'values': {'name': name, 'statement': 'A synthetic statement written only for the tests.', 'bio': '', 'consent': True},
                'images': {'photo': {'full': base64.b64encode(gradient(512)).decode(), 'small': base64.b64encode(gradient(128)).decode()}},
                'started': t + '.' + hmac.new(cls.app.store.secret, t.encode(), hashlib.sha256).hexdigest()[:24], 'website': ''}
        c = http.client.HTTPConnection('127.0.0.1', cls.httpd.server_address[1], timeout=20)
        c.request('POST', '/api/forms/member-profile', body=json.dumps(body).encode(),
                  headers={'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token})
        assert c.getresponse().status == 200
        c.close()
        return [s for s in cls.app.store.submissions('member-profile', 'waiting') if s['values']['name'] == name][0]['id']

    def published(self, mid):
        m = self.app.store.get_member(mid)
        pics = {}
        for k in ('photo', 'photo_small'):
            with open(os.path.join(REPO, m[k]), 'rb') as f:
                pics[k] = f.read()
        return pics

    def check_moves(self, moves):
        self.assertLess(moves['ArrowRight'][0], 0)
        self.assertGreater(moves['ArrowLeft'][0], 0)
        self.assertLess(moves['ArrowDown'][1], 0)
        self.assertGreater(moves['ArrowUp'][1], 0)
        self.assertLess(moves['mouseRight'][0], 0)
        self.assertLess(moves['mouseDown'][1], 0)

    def test_nothing_went_wrong_in_the_browser(self):
        self.assertEqual(self.out['problems'], [])

    def test_the_arrow_keys_move_the_picture_the_way_they_point_on_both_pages(self):
        self.check_moves(self.out['member'])
        self.check_moves(self.out['admin'])
        self.assertLess(self.out['admin']['touchRight'][0], 0)

    def test_the_member_form_still_zooms_to_4(self):
        self.assertEqual(self.out['member']['zoomMax'], '4')

    def test_on_the_review_page_zoom_stops_at_2_so_the_512_copy_is_never_upscaled_more_than_2_times(self):
        z = self.out['admin']['zooms']
        self.assertEqual(z.pop('sliderMax'), '2')
        self.assertEqual(z, {'keys': 2, 'wheel': 2, 'slider': 2, 'pinch': 2, 'api': 2})
        draws = self.out['admin']['draws']
        self.assertEqual(sorted({d['canvas'] for d in draws}), [128, 512])
        self.assertTrue(all(d['source'] == 512 for d in draws))
        upscale = max(d['drawn'] / d['source'] for d in draws if d['canvas'] == 512)
        self.assertAlmostEqual(upscale, 2, places=9)
        self.assertLessEqual(max(d['drawn'] / d['source'] for d in draws if d['canvas'] == 128), 0.5)

    def test_the_editor_opens_ready_for_the_keyboard_and_gives_focus_back(self):
        self.assertTrue(self.out['admin']['focusOnOpen'])
        self.assertEqual(self.out['admin']['focusAfterUse'], 'Edit again')

    def test_back_to_the_sent_picture_brings_back_exactly_what_the_member_sent(self):
        self.assertEqual(self.out['admin']['resetView'], {'zoom': 1, 'x': 0, 'y': 0})
        self.assertTrue(self.out['admin']['resetSamePixels'])

    def test_an_edited_picture_publishes_exactly_what_the_reviewer_saw(self):
        e = self.out['edited']
        self.assertIn('rebuilt', e['message'])
        self.assertIn('Edited', e['note'])
        want = clean_photo(e['shown'])
        pics = self.published('synthetic-edited')
        self.assertEqual((pics['photo'], pics['photo_small']), (want['full'][1], want['small'][1]))
        self.assertNotEqual(pics['photo'], self.sent['edited']['photo_full'][1])
        with open(os.path.join(self.tc.out, 'team', 'index.html'), encoding='utf-8') as f:
            src = re.search(r'src="\.\./(assets/synthetic-edited-small-[^"]+)"', f.read()).group(1)
        with open(os.path.join(self.tc.out, src), 'rb') as f:
            self.assertEqual(f.read(), pics['photo_small'])

    def test_after_an_edited_approval_the_answer_keeps_the_sent_picture_and_says_the_team_page_differs(self):
        sent, d = self.sent['edited'], self.out['edited']['decided']
        self.assertEqual({k: self.app.store.file(self.ids['edited'], k) for k in ('photo_full', 'photo_small')}, sent)
        self.assertEqual(base64.b64decode(d['full']), sent['photo_full'][1])
        self.assertIn('The team page shows the edited picture', d['note'] or '')
        self.assertFalse(d['small'])
        self.assertEqual(d['buttons'], ['Delete'])

    def test_edit_then_back_to_the_sent_picture_then_approve_publishes_the_sent_picture(self):
        r = self.out['reset']
        self.assertIn('rebuilt', r['message'])
        self.assertIn('Edited', r['afterEdit'])
        self.assertGreater(r['reopenedView']['zoom'], 1)
        self.assertEqual(r['afterReset'], 'As the member sent it.')
        sent = self.sent['reset']
        self.assertEqual({k: base64.b64decode(v) for k, v in r['shown'].items()},
                         {'full': sent['photo_full'][1], 'small': sent['photo_small'][1]})
        pics = self.published('synthetic-reset')
        self.assertEqual((pics['photo'], pics['photo_small']), (sent['photo_full'][1], sent['photo_small'][1]))
        self.assertEqual({k: self.app.store.file(self.ids['reset'], k) for k in ('photo_full', 'photo_small')}, sent)
        d = r['decided']
        self.assertEqual((base64.b64decode(d['full']), d['note'], d['small']), (sent['photo_full'][1], None, True))

    def test_approve_waits_while_the_editor_is_open(self):
        o = self.out['open']
        self.assertIn('Finish the picture first', o['message'])
        self.assertEqual(o['focus'], 'Use this picture')
        self.assertEqual(o['afterCancel'], 'As the member sent it.')
        self.assertEqual(self.app.store.get(self.ids['open'])['status'], 'waiting')
        self.assertIsNone(self.app.store.get_member('synthetic-open-editor'))


if __name__ == '__main__':
    unittest.main()
