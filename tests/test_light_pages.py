"""Pages for slow and costly connections: text goes out compressed, every inner page stays under 150 KB on its first load, and with
Save-Data on no web font and no decorative picture is asked for. The browser part logs every request (requests.txt, beside the
screenshots) and needs Playwright and axe (ALTIORA_AXE). Every member here is synthetic."""
import gzip
import http.client
import json
import os
import re
import threading
import unittest

from altiora.server import App, WebServer, make_handler
from altiora.util import load_json
from tests.browser_kit import SHOTS, drive, missing
from tests.helpers import OWN_DESIGN, REPO, TempContent, png, save
from tests.test_every_page import LANGUAGES

LIMIT = 150_000
PICTURES = [10_000] * 7 + [3_400] * 6
OFF = [m['id'] for m in load_json(os.path.join(REPO, 'content', 'modules.json'))['modules'] if not m['enabled']]


def picture(side, size, shade):
    flat = lambda text: png(side, side, lambda y: bytes((shade, 110, 120)) * side, text)
    return flat(b'x' * (size - len(flat(b'x')) + 1))


class Served(unittest.TestCase):
    MODULES = 'admin-area,listing-drafts,input'

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        cls.addClassCleanup(cls.tc.cleanup)
        for i, size in enumerate(PICTURES):
            photo, small = (cls.tc.path('members', 'p%d-%d.png' % (i, side)) for side in (512, 128))
            for path, side, weight in ((photo, 512, 40_000), (small, 128, size)):
                with open(path, 'wb') as f:
                    f.write(picture(side, weight, 100 + 10 * i))
            save(cls.tc.path('members', 'synthetic-%d.json' % i), {'id': 'synthetic-%d' % i, 'status': 'published', 'name': 'Synthetic %s' % chr(65 + i),
                 'statement': 'A synthetic statement for the tests.', 'bio': 'A synthetic introduction.', 'photo': photo, 'photo_small': small})
        p = cls.tc.build('--preview', env={'ALTIORA_ENABLE': cls.MODULES})
        assert p.returncode == 0, p.stdout + p.stderr
        handler = make_handler(App(cls.tc.out, None, cls.tc.content, build=False))
        handler.log_message = lambda *a: None
        cls.httpd = WebServer(('127.0.0.1', 0), handler)
        cls.addClassCleanup(cls.httpd.server_close)
        cls.addClassCleanup(cls.httpd.shutdown)
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    def get(self, path, method='GET', **headers):
        c = http.client.HTTPConnection('127.0.0.1', self.httpd.server_port, timeout=20)
        c.request(method, path, headers={k.replace('_', '-'): v for k, v in headers.items()})
        r = c.getresponse()
        b = r.read()
        c.close()
        return r, b


class Compressed(Served):

    def test_text_is_compressed_and_the_same_text(self):
        home = self.get('/')[1].decode()
        css, js, mark = ('/' + re.search(r'assets/%s' % x, home + self.get('/start/')[1].decode()).group(0)
                         for x in (r'site\.\w+\.css', r'start\.\w+\.js', r'icon-48\.\w+\.png'))
        for path in ('/', '/start/', '/team/', css, js, '/search-index.json', '/sitemap.xml', '/no-such-page/'):
            plain, b = self.get(path)
            r, squeezed = self.get(path, Accept_Encoding='gzip, deflate, br')
            self.assertEqual((plain.getheader('Content-Encoding'), r.getheader('Content-Encoding'), r.status), (None, 'gzip', plain.status), path)
            self.assertIn('Accept-Encoding', r.getheader('Vary'), path)
            self.assertIn('Accept-Encoding', plain.getheader('Vary'), path)
            self.assertEqual(gzip.decompress(squeezed), b, path)
            self.assertLess(len(squeezed), len(b) * .75, path)
            self.assertEqual(int(r.getheader('Content-Length')), len(squeezed))
            head, nothing = self.get(path, 'HEAD', Accept_Encoding='gzip')
            self.assertEqual((head.getheader('Content-Encoding'), head.getheader('Content-Length'), nothing), ('gzip', str(len(squeezed)), b''), path)
        r, b = self.get(mark, Accept_Encoding='gzip')
        self.assertEqual((r.getheader('Content-Encoding'), r.getheader('Vary'), b[:4]), (None, None, b'\x89PNG'))

    def test_only_a_browser_that_takes_gzip_gets_it(self):
        for accept, wanted in (('gzip', True), ('br, gzip;q=0.5', True), ('GZIP', True), ('gzip;q=0', False), ('gzip; q=0.0', False), ('br', False), ('identity', False)):
            self.assertEqual(self.get('/start/', Accept_Encoding=accept)[0].getheader('Content-Encoding'), 'gzip' if wanted else None, accept)

    def test_private_answers_are_not_compressed(self):
        for path in ('/api/account/me', '/api/forms/member-profile', '/api/manage/overview'):
            self.assertIsNone(self.get(path, Accept_Encoding='gzip')[0].getheader('Content-Encoding'), path)


class SaveData(Served):

    def test_the_server_leaves_out_fonts_and_decoration(self):
        for path in ('/start/', '/programmes/', '/programmes/global-health-literacy/', '/team/', '/about/', '/no-such-page/'):
            r, full = self.get(path)
            light = self.get(path, Save_Data='on')[1]
            self.assertIn('Save-Data', r.getheader('Vary'))
            self.assertIn(b'rel="preload"', full)
            self.assertNotRegex(light, rb'rel="preload"|<img |data-decoration')
            self.assertIn(b'<html data-light ', light)
            words = lambda b: re.sub(rb'<[^>]*>', b'', b)
            self.assertEqual(words(light).split(), words(full).split(), path)
        for value in ('off', '', 'no'):
            self.assertEqual(self.get('/start/', Save_Data=value)[1], self.get('/start/')[1])

    def test_the_home_page_is_left_as_it_is(self):
        self.assertEqual(self.get('/', Save_Data='on')[1], self.get('/')[1])


class Pictures(unittest.TestCase):

    def test_every_page_picture_has_a_small_file_and_one_for_older_browsers(self):
        folder, found = os.path.join(REPO, 'src', 'media', 'pages'), {}
        for n in os.listdir(folder):
            name, kind = os.path.splitext(n)
            found.setdefault(name, {})[kind] = os.path.getsize(os.path.join(folder, n))
        for name, sizes in found.items():
            self.assertEqual(set(sizes), {'.avif', '.webp'}, name)
            self.assertLess(sizes['.avif'], sizes['.webp'], name)
            self.assertLess(sizes['.webp'], 50_000, name)
        for page in ('start', 'es/start', 'programmes', 'programmes/global-health-literacy', 'programmes/youth-innovation-entrepreneurship'):
            with open(os.path.join(REPO, page, 'index.html'), encoding='utf-8') as f:
                text = f.read()
            self.assertRegex(text, r'<picture><source srcset="[^"]+\.avif" type="image/avif" data-decoration><img [^>]*src="[^"]+\.webp"', page)
            self.assertEqual(text.count('type="image/avif"'), len(re.findall(r'<img [^>]*src="[^"]+\.webp"', text)), page)


class Styles(unittest.TestCase):

    def test_what_only_a_few_pages_show_has_its_own_stylesheet(self):
        with open(os.path.join(REPO, '.altiora-build.json'), encoding='utf-8') as f:
            pages = [x for x in json.load(f)['files'] if x.endswith('/index.html') and x[:-11] not in LANGUAGES and x not in OWN_DESIGN]
        found = {}
        for x in pages:
            with open(os.path.join(REPO, x), encoding='utf-8') as f:
                for name in re.findall(r'<link rel="stylesheet" href="[./]*assets/([\w-]+)\.\w+\.css">', f.read()):
                    found.setdefault(name, set()).add(x)
        self.assertEqual(found['site'], set(pages))
        self.assertEqual(found['letter'], {x for x in pages if x.endswith('about/index.html')})
        self.assertEqual(len(found['letter']), 1 + len(LANGUAGES))
        self.assertEqual(found['programmes'], {x for x in pages if 'programmes' in x.split('/')[:2]})
        self.assertEqual(len(found['programmes']), 5 * (1 + len(LANGUAGES)))


@unittest.skipIf(missing(), missing())
class EveryRequest(Served):
    SAVES = False

    def weigh(self, translated):
        with open(os.path.join(self.tc.out, '.altiora-build.json'), encoding='utf-8') as f:
            inner = [x[:-10] for x in json.load(f)['files'] if x.endswith('/index.html') and x[:-11] not in LANGUAGES]
        pages = ['/' + x for x in inner if (x.split('/')[0] in LANGUAGES) == translated] + ([] if translated else ['/no-such-page/'])
        if not self.SAVES:   # its mountain weighs about 2 MB on a phone (docs/CLIMB.md); with Save-Data on it keeps the rule like every other page
            pages = [x for x in pages if x != '/climb/']
        self.assertGreater(len(pages), 150 if translated else 30)
        self.assertEqual('/account/admin/' in pages, not translated)
        got = drive(self, 'light_pages.js', base='http://127.0.0.1:%d' % self.httpd.server_port, pages=pages, limit=LIMIT, people=len(PICTURES), saves=self.SAVES, more=not translated)
        with open(os.path.join(SHOTS, 'requests%s%s.txt' % ('-translated' if translated else '', '-save-data' if self.SAVES else '')), 'w', encoding='utf-8') as f:
            f.write('\n'.join(got['data']['log']) + '\n')

    def test_every_request_of_every_inner_page(self):
        self.weigh(False)

    def test_every_request_of_every_translated_page(self):
        self.weigh(True)


class EveryRequestSavingData(EveryRequest):
    MODULES = ','.join([Served.MODULES] + OFF)
    SAVES = True


if __name__ == '__main__':
    unittest.main()
