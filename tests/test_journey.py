"""The home page: its words, links and pictures in the built file, how the scroll engine feels, and the film in a real browser when available."""
import html
import http.server
import json
import os
import re
import shutil
import subprocess
import threading
import unittest

from altiora.server import WebServer
from tests.helpers import REPO, TempContent, save, sign_as

SCENES = ('hero', 'health', 'knowledge', 'opportunity')
LINKS = {
    'hero': [('Health', '#health'), ('Knowledge', '#knowledge'), ('Opportunity', '#opportunity')],
    'health': [('Read the plans', 'programmes/#health'), ('Need help now?', 'help/')],
    'knowledge': [('Read the course plan', 'programmes/financial-digital-literacy/')],
    'opportunity': [('Open the list', 'opportunities/')],
}


def words(markup):
    markup = re.sub(r'<(script|style|svg|template)\b.*?</\1>', ' ', markup, flags=re.S)
    text = html.unescape(re.sub(r'<[^>]+>', ' ', markup))
    return re.sub(r'\s+([?.,])', r'\1', re.sub(r'\s+', ' ', text)).strip()


def plain(text):
    return text.replace('*', '')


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

    def part(self, pattern):
        return re.search(pattern, self.page, re.S).group(0)

    def test_every_screen_says_what_the_copy_file_says_and_nothing_else(self):
        for name, scene in self.scenes.items():
            copy, said = self.copy[name], [] if name == 'hero' else [name.title()]
            said += copy['lines'] + [copy['text' if name == 'hero' else 'answer']]
            said += ['Health', 'Knowledge', 'Opportunity'] if name == 'hero' else [copy[k] for k in ('button', 'link') if k in copy]
            self.assertEqual(words(scene), plain(' '.join(said)), name)
        self.assertEqual(self.page.count('<h1'), 1)

    def test_the_four_screens_stay_short(self):
        self.assertLess(sum(len(words(scene).split()) for scene in self.scenes.values()), 100)

    def test_search_results_and_shared_links_say_what_the_opening_says(self):
        self.assertIn('<title>%s</title>' % html.escape(self.copy['page']['title']), self.page)
        self.assertIn('<meta name="description" content="%s">' % html.escape(self.copy['page']['description']), self.page)
        self.assertIn('<meta property="og:description" content="%s">' % html.escape(self.copy['page']['share']), self.page)

    def test_the_letter_follows_the_film_and_stands_whole_on_about(self):
        letter, section = self.copy['letter'], self.part(r'<section class="letter".*?</section>')
        few = letter['home']
        self.assertLess(self.page.index('class="scene opportunity"'), self.page.index(section))
        self.assertLess(self.page.index(section), self.page.index('<section class="work'))
        self.assertEqual(words(section), plain(' '.join([letter['title'], few['opening'], few['text'], few['large'], letter['close'], letter['name'], letter['role'], few['link']])))
        with open(os.path.join(self.site.out, 'about', 'index.html'), encoding='utf-8') as f:
            about = re.search(r'<section class="letter".*?</section>', f.read(), re.S).group(0)
        whole = [' '.join([s['opening'], *s['text']]) for s in letter['sheets']]
        self.assertEqual([words(x) for x in re.split(r'<div class="(?:leaf|last)">', about)[1:]], [*map(plain, whole), plain(' '.join([letter['close'], letter['name'], letter['role']]))])
        for said in (few['text'], few['large']):
            self.assertIn(said, ' '.join(whole), 'the short letter says something that the whole letter does not')

    def test_the_letter_shows_the_founders_picture_once_there_is_one(self):
        from altiora import home
        with open(os.path.join(REPO, 'content', 'home.json'), encoding='utf-8') as f:
            copy = json.load(f)
        self.assertNotIn('class="photo"', home.letter({'content_dir': os.path.join(REPO, 'content'), 'src': 'src'}, lambda path: path))
        copy['letter'].update(photo='founder.webp', photo_description='A "test"')
        site = TempContent()
        self.addCleanup(site.cleanup)
        save(site.path('home.json'), copy)
        shown = home.letter({'content_dir': site.content, 'src': 'src'}, lambda path: path.replace(os.sep, '/'))
        self.assertIn('<img class="photo" src="src/media/home/founder.webp" alt="A &quot;test&quot;"', shown)
        self.assertEqual(shown.count('class="photo"'), 1)

    def test_the_page_ends_with_the_motto(self):
        with open(os.path.join(REPO, 'content', 'site.json'), encoding='utf-8') as f:
            motto = json.load(f)['motto']
        self.assertIn(motto, words(self.part(r'<footer.*?</footer>')))
        self.assertNotIn('Yale', self.page)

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
        for alt in re.findall(r'<img[^>]*\balt="([^"]*)"', self.part(r'<main.*</main>')):
            self.assertEqual(alt, '')

    def test_the_words_come_before_the_film(self):
        self.assertRegex(self.page, r'<template class="film-script"><script src="assets/film\.[0-9a-f]{10}\.js"></script></template>')
        self.assertNotRegex(self.page.split('</head>')[0], r'<link rel="preload"[^>]*as="(?:image|script|fetch)"')
        for name in os.listdir(os.path.join(REPO, 'src', 'media', 'home', 'film')):
            stem, kind = name.rsplit('.', 1)
            if not stem.startswith(('still-', 'print-')):
                self.assertNotRegex(self.page, r'assets/%s\.[0-9a-f]{10}\.%s' % (stem, kind))

    def test_nobody_in_public_no_team_on_the_home_page(self):
        self.assertNotIn('class="faces"', self.page)


class Feel(unittest.TestCase):
    def test_one_gesture_is_one_stage_and_every_move_has_weight(self):
        if not shutil.which('node'):
            self.skipTest('Node.js is needed for the scroll engine')
        result = subprocess.run(['node', os.path.join(REPO, 'tests', 'film_feel.js')], capture_output=True, text=True, cwd=REPO, timeout=240)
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

    def together(self, *names, limit=300):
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

    def test_one_gesture_moves_one_stage(self):
        self.together('gestures', 'answers')

    def test_scrolling_through_the_film_into_the_page_and_back(self):
        self.together('scrolling', 'through')

    def test_touch_and_a_phone_that_is_turned(self):
        self.together('swiping', 'turning')

    def test_links_and_the_way_back(self):
        self.together('travelling', 'outside', 'sun')

    def test_the_keyboard(self):
        self.together('keyboard', 'tabbing')

    def test_every_size_in_every_language(self):
        self.together('fits', 'line', 'letter')

    def test_the_words_over_the_picture(self):
        self.together('legible', 'ring', 'summit', limit=600)

    def test_what_is_fetched_and_when(self):
        self.together('lighter', 'again', 'waiting')

    def test_a_picture_in_every_frame_and_the_landing_on_the_letter(self):
        self.together('whole', 'stamp')

    def test_the_first_light(self):
        self.together('night')

    def test_without_the_film(self):
        self.together('quiet', 'spaced', 'people', 'printed')


if __name__ == '__main__':
    unittest.main()
