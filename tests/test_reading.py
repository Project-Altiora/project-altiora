"""The part of tools/check.py that names long sentences and hard text (altiora/reading.py)."""
import hashlib
import json
import os
import shutil
import tempfile
import unittest

from altiora import reading
from tests.helpers import REPO, TODAY, TempContent, load, save
from tests.test_tools import run
from tools import check

EASY = 'We help you find a course. ' * 10
HARD = ('International organisations increasingly acknowledge interdisciplinary collaboration, encouraging comprehensive '
        'institutional responsibility throughout underrepresented communities. ') * 4


def words(n):
    return ' '.join(['Small'] + ['word'] * (n - 1)) + '.'


def digest(name):
    with open(os.path.join(REPO, name), 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


class Reading(unittest.TestCase):

    def setUp(self):
        self.tc = TempContent()
        self.addCleanup(self.tc.cleanup)

    def site(self, **pages):
        folder = tempfile.mkdtemp(prefix='altiora-reading-')
        self.addCleanup(shutil.rmtree, folder)
        files = {name + '/index.html': page for name, page in pages.items()}
        files['index.html'] = files.pop('home/index.html', '<h1>Home</h1>')
        for name, page in files.items():
            path = os.path.join(folder, name)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, 'w', encoding='utf-8') as f:
                f.write('<!doctype html><html lang="en"><head><title>%s</title></head><body>%s</body></html>' % (words(40), page))
        self.list_files(folder, json.dumps({'files': [n for n in files if n != 'index.html']}))
        return folder

    def list_files(self, folder, text):
        with open(os.path.join(folder, '.altiora-build.json'), 'w') as f:
            f.write(text)

    def set_level(self, value):
        save(self.tc.path('site.json'), dict(load(self.tc.path('site.json')), reading_level=value))

    def check(self, site, *args):
        return run('check.py', '--content', self.tc.content, '--today', TODAY, '--site', site, *args)

    def rep(self, site):
        p = self.check(site, '--json')
        self.assertEqual(p.returncode, 0, p.stderr)
        return json.loads(p.stdout)['reading']

    def test_a_sentence_over_25_words_is_named_with_its_page_and_nothing_fails(self):
        site = self.site(home='<h1>Home</h1><p>%s %s</p>' % (words(25), words(26)), about='<p>%s</p>' % words(26), team='<p>%s</p>' % words(25))
        rep = self.rep(site)
        self.assertEqual(rep['pages'], 3)
        self.assertEqual(rep['long_sentences'], [{'words': 26, 'sentence': words(26), 'pages': ['/', '/about/']}])
        p = self.check(site)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn('Sentences over 25 words (3 built pages read', p.stdout)
        self.assertIn('26 words on / and 1 more page: Small word word', p.stdout)

    def test_no_level_is_set_and_none_is_assumed(self):
        self.assertIsNone(load(os.path.join(REPO, 'content', 'site.json'))['reading_level'])
        site = self.site(about='<h2>Our aims</h2><p>%s</p>' % HARD)
        rep = self.rep(site)
        self.assertEqual((rep['level'], rep['above_level'], len(rep['levels'])), (None, [], 1))
        out = self.check(site).stdout
        self.assertIn('No level is set, so no text is compared with one.', out)
        self.assertIn('Reading level: not set. The project lead decides', out)

    def test_text_above_the_level_is_named_once_a_level_is_set(self):
        self.set_level(9)
        site = self.site(about='<h2>Our aims</h2><p>%s</p><h2>What we do</h2><p>%s</p>' % (HARD, EASY))
        rep = self.rep(site)
        self.assertEqual([(p['heading'], p['pages']) for p in rep['above_level']], [('Our aims', ['/about/'])])
        self.assertGreater(rep['above_level'][0]['level'], 9)
        p = self.check(site)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn('Text above reading level 9', p.stdout)
        self.assertIn('on /about/: Our aims', p.stdout)
        self.assertNotIn('Reading level: not set', p.stdout)

    def test_a_level_that_is_not_a_number_is_not_used_and_stops_nothing(self):
        site = self.site(about='<h2>Our aims</h2><p>%s</p>' % HARD)
        for wrong in ('nine', '9', True, 0, -3, 7.5, [9], {}):
            self.set_level(wrong)
            p = self.check(site)
            self.assertEqual(p.returncode, 0, (wrong, p.stderr))
            self.assertIn('Reading level: reading_level must be a whole number from 1, so it is not used', p.stdout, wrong)
            self.assertIn('No level is set', p.stdout, wrong)
        built = self.tc.build()
        self.assertEqual(built.returncode, 0, built.stdout + built.stderr)

    def test_pages_that_cannot_be_read_stop_nothing(self):
        site = self.site(about='<p>%s</p>' % words(30))
        os.remove(os.path.join(site, 'index.html'))
        self.assertEqual(self.rep(site)['pages'], 1)
        for listed in ('{', '[]', '{"files": 3}', '{"files": [3]}', '{}'):
            self.list_files(site, listed)
            self.assertEqual(self.rep(site)['pages'], 0, listed)
        out = self.check(os.path.join(site, 'nothing-here'))
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertIn('No built pages found here: run python3 build.py first.', out.stdout)

    def test_only_words_written_for_the_reader_are_measured(self):
        long, arabic = words(30), ' '.join(['\u0643\u0644\u0645\u0629'] * 30) + '.'
        site = self.site(home='<script>"%s"</script><style>/* %s */</style><textarea>%s</textarea><p aria-hidden="true">%s</p>'
                              '<p lang="ar" dir="rtl">%s</p><p lang="fr">%s</p>' % (long, long, long, long, arabic, long)
                         + '<ul><li>Cost: \u201c%s\u201d (<a href="https://a.example/">source</a>)</li></ul>' % long
                         + '<ul><li>%s</li><li>%s</li></ul>' % (words(20)[:-1], words(20)[:-1])
                         + '<h2><span>One</span>Two</h2><p>A <a href="/x/">link</a>, then <em>more</em>.</p>')
        self.assertEqual(self.rep(site)['long_sentences'], [])
        self.assertIn(('One Two', 'A link, then more.'), reading.blocks(reading.pages(site)['/']))

    def test_the_level_follows_the_published_formula(self):
        plain = ['Students compare several scholarships carefully before they apply.', 'Teachers answer questions.']
        letters, count = 57 + 24, 8 + 3
        self.assertEqual(sum(ch.isalpha() for s in plain for ch in s), letters)
        self.assertEqual(sum(len(s.split()) for s in plain), count)
        exact = 4.71 * letters / count + 0.5 * count / 2 - 21.43
        self.assertEqual(reading.level(plain), int(exact) + 1)
        self.assertEqual(reading.level(['The cat sat on the mat.']), 1)
        named = ['Students compare several scholarships carefully before they apply Massachusettsinstitute.', plain[1]]
        self.assertEqual(reading.level(named), reading.level(plain))

    def test_where_a_sentence_ends(self):
        self.assertEqual(reading.sentences('It costs USD 7,500. Is it free? \u201cYes.\u201d Then 3.5 km, e.g. by bus.'),
                         ['It costs USD 7,500.', 'Is it free?', '\u201cYes.\u201d', 'Then 3.5 km, e.g. by bus.'])
        self.assertEqual(reading.count('Write to help@altiora.example or see a.example/help: it\u2019s well-known, 7,500 people did.'), 11)

    def test_every_page_of_the_real_site_is_read_and_nothing_changes(self):
        listed = [n for n in load(os.path.join(REPO, '.altiora-build.json'))['files'] if n.endswith('.html')]
        names = listed + ['content/site.json', 'content/legal.json', 'content/home.json']
        before = [digest(n) for n in names]
        p = run('check.py', '--today', TODAY, '--json')
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        rep = json.loads(p.stdout)['reading']
        self.assertEqual(rep['pages'], len(set(listed) | {'index.html'}))
        self.assertGreater(len(rep['levels']), 30)
        self.assertEqual([digest(n) for n in names], before)


class Links(unittest.TestCase):

    def test_chat_video_and_sign_language_addresses_are_opened_too(self):
        routes = [{'type': 'web', 'value': 'https://a.example/'}, {'type': 'chat', 'value': 'https://b.example/chat'},
                  {'type': 'video', 'value': 'https://c.example/call'}, {'type': 'sign_language', 'value': 'https://d.example/sign'},
                  {'type': 'phone', 'value': '+974 1111 1111'}, {'type': 'email', 'value': 'help@a.example'}, 'broken', {'type': 'chat'}]
        self.assertEqual(check.record_links('help', {'source_url': 'https://a.example/about', 'contact_routes': routes}),
                         ['https://a.example/', 'https://a.example/about', 'https://b.example/chat', 'https://c.example/call', 'https://d.example/sign'])


if __name__ == '__main__':
    unittest.main()
