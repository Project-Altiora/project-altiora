"""The V7 home page: its words, links and pictures in the built file, and the film in a real browser when available."""
import html
import http.server
import json
import os
import re
import shutil
import subprocess
import threading
import unittest
from urllib.parse import urljoin

from altiora.server import WebServer
from tests.helpers import REPO, TempContent, save, sign_as

SCENES = ('hero', 'health', 'knowledge', 'opportunity')
LINKS = {
    'health': [('Explore our programmes', 'programmes/#health'), ('Find local help', 'help/')],
    'knowledge': [('Explore the programme', 'programmes/financial-digital-literacy/')],
    'opportunity': [('Discover your next opportunity', 'opportunities/'), ('Our programme', 'programmes/youth-innovation-entrepreneurship/')],
}


def words(markup):
    markup = re.sub(r'<(script|style|svg)\b.*?</\1>', ' ', markup, flags=re.S)
    text = html.unescape(re.sub(r'<[^>]+>', ' ', markup))
    return re.sub(r'\s+([?.,])', r'\1', re.sub(r'\s+', ' ', text)).strip()


class HomePage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.site = TempContent()
        cls.addClassCleanup(cls.site.cleanup)
        result = cls.site.build()
        if result.returncode:
            raise AssertionError(result.stdout + result.stderr)
        with open(os.path.join(cls.site.out, 'index.html'), encoding='utf-8') as f:
            cls.page = f.read()
        with open(os.path.join(REPO, 'content', 'home.json'), encoding='utf-8') as f:
            cls.copy = json.load(f)
        cls.scenes = {n: re.search(r'<section class="scene %s".*?</section>' % n, cls.page, re.S).group(0) for n in SCENES}

    def test_every_scene_says_what_the_copy_file_says(self):
        for name, scene in self.scenes.items():
            said, copy = words(scene), self.copy[name]
            self.assertTrue(said.startswith('Project Altiora' if name == 'hero' else name.title()), said)
            self.assertIn(' '.join(copy['title' if name == 'hero' else 'question']).replace('*', ''), said)
            self.assertIn(copy['text'], said)
            self.assertEqual([words(x) for x in re.findall(r'<li>(.*?)</li>', scene)], copy.get('list', []), name)
            self.assertEqual(scene.count('<h3>%s</h3><ul role="list">' % self.copy['pillars']['list_title']), int('list' in copy), name)
        self.assertEqual(self.page.count('<h1'), 1)
        self.assertEqual([len(self.copy[n]['list']) for n in SCENES[1:]], [3, 3, 3])

    def test_search_results_and_shared_links_say_what_altiora_does(self):
        said = html.escape(self.copy['hero']['text'])
        self.assertIn('<meta name="description" content="%s">' % said, self.page)
        self.assertIn('<meta property="og:description" content="%s">' % said, self.page)

    def test_the_founders_letter_follows_the_film_and_is_the_same_on_about(self):
        letter = self.copy['letter']
        section = re.search(r'<section class="letter".*?</section>', self.page, re.S).group(0)
        self.assertLess(self.page.index('class="scene opportunity"'), self.page.index(section))
        self.assertLess(self.page.index(section), self.page.index('data-part="programmes"'))
        with open(os.path.join(self.site.out, 'about', 'index.html'), encoding='utf-8') as f:
            about = re.search(r'<section class="letter".*?</section>', f.read(), re.S).group(0)
        self.assertEqual(about.replace('src="../', 'src="').replace(' data-decoration', ''), section)
        said = [' '.join([s['opening'], *s['text']]) for s in letter['sheets']]
        said[-1] += ' %s %s %s' % (letter['close'], letter['name'], letter['role'])
        self.assertEqual([words(x) for x in section.split('<div class="leaf">')[1:]], said)
        self.assertEqual('class="blank"' in section, not letter['photo'])

    def test_the_first_screen_ends_with_the_motto(self):
        self.assertTrue(words(self.scenes['hero']).endswith('Ad Altiora, Towards higher'), words(self.scenes['hero']))
        self.assertNotIn('Yale', self.scenes['hero'])

    def test_the_letter_shows_the_founders_picture_once_there_is_one(self):
        from altiora import home
        shown = home.photo({'src': 'src'}, {'photo': 'founder.webp', 'photo_description': 'A "test"'}, lambda path: path.replace(os.sep, '/'))
        self.assertIn('src="src/media/home/founder.webp" alt="A &quot;test&quot;"', shown)
        self.assertNotIn('blank', shown)

    def test_buttons_lead_to_pages_that_exist(self):
        for name, expected in LINKS.items():
            found = [(words(label), href) for href, label in re.findall(r'<a [^>]*href="([^"]+)"[^>]*>(.*?)</a>', self.scenes[name], re.S)]
            self.assertEqual(found, expected)
        for href in re.findall(r'<a [^>]*href="([^"]+)"', self.page):
            path, _, mark = href.partition('#')
            if re.match(r'[a-z]+:', href):
                self.assertRegex(href, r'^(mailto:|https://)')
            elif path and path not in ('./', '/'):
                target = os.path.join(self.site.out, path.lstrip('/'), 'index.html' if path.endswith('/') else '')
                self.assertTrue(os.path.exists(target.rstrip('/')), href)
            elif mark:
                self.assertIn('id="%s"' % mark, self.page)

    def test_no_word_is_drawn_into_a_picture(self):
        for name, scene in self.scenes.items():
            for alt in re.findall(r'<img[^>]*\balt="([^"]*)"', scene):
                self.assertEqual(alt, '', name)

    def test_the_logo_of_every_page_leads_to_the_top_of_the_home_page(self):
        found = 0
        for folder, _, files in os.walk(self.site.out):
            for name in files:
                if not name.endswith('.html'):
                    continue
                at = os.path.relpath(os.path.join(folder, name), self.site.out)
                with open(os.path.join(folder, name), encoding='utf-8') as f:
                    links = re.findall(r'<a class="brand" href="([^"]*)"', f.read())
                code = at.split('/')[0]
                top = '/%s/' % code if os.path.exists(os.path.join(self.site.out, code, 'about')) else '/'
                for href in links:
                    found += 1
                    self.assertEqual(urljoin('/' + at, href), top, at)
        self.assertGreater(found, 200)

    def test_the_film_waits_for_the_first_picture(self):
        head = self.page.split('</head>')[0]
        self.assertEqual(len(re.findall(r'<link rel="preload"[^>]*as="image"', head)), 2)
        self.assertRegex(self.page, r'<script src="assets/film\.[0-9a-f]{10}\.js" defer')
        for name in ('person', 'mountain', 'deck', 'earth0'):
            self.assertNotRegex(self.page, r'assets/%s\.[0-9a-f]{10}\.webp' % name)

    def test_the_hair_is_one_replaceable_file(self):
        folder = os.path.join(REPO, 'src', 'media', 'home', 'film')
        self.assertEqual([n for n in os.listdir(folder) if 'person' in n or 'hair' in n], ['person.webp'])


class Shots(unittest.TestCase):
    def test_no_shot_jumps_into_the_next(self):
        if not shutil.which('node'):
            self.skipTest('Node.js is needed for the browser checks')
        result = subprocess.run(['node', os.path.join(REPO, 'tests', 'handover_browser.js')], capture_output=True, text=True, cwd=REPO, timeout=240)
        if result.returncode == 77:
            self.skipTest('Playwright and Chromium are needed for the browser checks')
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


class Film(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        if not shutil.which('node'):
            raise unittest.SkipTest('Node.js is needed for the browser checks')
        site = TempContent()
        cls.addClassCleanup(site.cleanup)
        sign_as(site.content, 'Synthetic Founder')
        for name in ['Person %s' % x for x in 'ABCDEFGHIJK'] + ['Synthetic Founder']:
            mid = name.lower().replace(' ', '-')
            save(site.path('members', mid + '.json'), {'id': mid, 'name': name, 'status': 'published', 'statement': 'A synthetic statement by %s.' % mid})
        result = site.build()
        if result.returncode:
            raise AssertionError(result.stdout + result.stderr)

        class Handler(http.server.SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=site.out, **kwargs)

            def log_message(self, *args):
                pass

        server = WebServer(('127.0.0.1', 0), Handler)
        cls.addClassCleanup(server.server_close)
        cls.addClassCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        cls.base = ['node', os.path.join(REPO, 'tests', 'journey_browser.js'), 'http://127.0.0.1:%d/' % server.server_port]

    def together(self, *names, limit=120):
        runs = [(n, subprocess.Popen(self.base + [n], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, cwd=REPO)) for n in names]
        for name, run in runs:
            try:
                said = run.communicate(timeout=limit)[0]
            except subprocess.TimeoutExpired:
                run.kill()
                said = run.communicate()[0] + '\ntimed out'
            with self.subTest(name):
                if run.returncode == 77:
                    self.skipTest('Playwright and Chromium are needed for the browser checks')
                self.assertEqual(run.returncode, 0, said)
                self.assertIn(name + ' ok', said)

    def test_scrolling_and_trips(self):
        self.together('scrolling', 'travelling')

    def test_the_keyboard_and_the_still_versions(self):
        self.together('keyboard', 'quiet', 'tabbing', 'stills')

    def test_one_push_moves_one_stage(self):
        self.together('gestures', 'pace')

    def test_a_spin_into_the_page_and_back(self):
        self.together('through')

    def test_touch_and_scrollbar(self):
        self.together('swiping', 'outside')

    def test_every_size(self):
        self.together('fits', 'people', 'spaced', 'letter')

    def test_a_phone_that_is_turned(self):
        self.together('turning')

    def test_the_words_over_the_picture(self):
        self.together('legible', limit=400)

    def test_what_is_fetched_and_when(self):
        self.together('lighter', 'again', 'waiting')

    def test_pictures_that_are_not_ready_yet(self):
        self.together('below', 'blinking')


if __name__ == '__main__':
    unittest.main()
