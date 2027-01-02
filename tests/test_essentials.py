"""Essentials of Entrepreneurship (docs/ESSENTIALS.md): it stays out of the site while it is switched off, arrives whole when it is on, cannot
go live while the Cookies page is silent about it, asks for nothing outside the site, and keeps its rules (essentials_logic.test.js, needs Node)."""
import os
import re
import shutil
import subprocess
import unittest

from altiora.util import load_json
from tests.helpers import REPO, TempContent, load, save

SRC = os.path.join(REPO, 'src', 'essentials')
FILES = sorted(os.path.relpath(os.path.join(d, f), SRC).replace(os.sep, '/') for d, _, names in os.walk(SRC) for f in names)


def built(out):
    return sorted(x for x in load_json(os.path.join(out, '.altiora-build.json'))['files'] if x.startswith('essentials/'))


class Essentials(unittest.TestCase):

    def content(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        return tc

    def test_off_it_leaves_nothing_in_the_committed_site(self):
        module = {m['id']: m for m in load(os.path.join(REPO, 'content', 'modules.json'))['modules']}['essentials']
        if module['enabled'] and module['status'] == 'published':
            return   # it is live now
        self.assertEqual(built(REPO), [])

    def test_on_every_file_arrives_unchanged(self):
        tc = self.content()
        p = tc.build('--preview', env={'ALTIORA_ENABLE': 'essentials'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertEqual(built(tc.out), ['essentials/' + f for f in FILES])
        for f in FILES:
            with open(os.path.join(SRC, f), 'rb') as a, open(os.path.join(tc.out, 'essentials', f), 'rb') as b:
                self.assertEqual(a.read(), b.read(), f)

    def test_it_cannot_go_live_until_the_cookies_page_mentions_it(self):
        tc = self.content()
        modules = load(tc.path('modules.json'))
        next(m for m in modules['modules'] if m['id'] == 'essentials').update(enabled=True, status='published')
        save(tc.path('modules.json'), modules)
        legal = load(tc.path('legal.json'))
        if 'Essentials of Entrepreneurship' not in str(legal['cookies']):
            p = tc.build()
            self.assertNotEqual(p.returncode, 0)
            self.assertIn('Essentials of Entrepreneurship is switched on', p.stdout + p.stderr)
            legal['cookies']['sections'][0]['body'].append('Essentials of Entrepreneurship saves your progress in your browser.')
            save(tc.path('legal.json'), legal)
        p = tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertIn('essentials/index.html', built(tc.out))

    def test_every_file_it_names_is_there_and_nothing_is_sent(self):
        words = {f: open(os.path.join(SRC, f), encoding='utf-8').read() for f in FILES if f.endswith(('.js', '.html', '.css'))}
        for name in re.findall(r'(?:src|href)="([\w./-]+\.(?:js|css|svg))"', words['index.html']):
            self.assertIn(name, FILES)
        for pic in ['wide-%d' % n for n in range(9)] + re.findall(r"pic: '(\w+)'", words['course.js']):
            self.assertIn('art/%s.webp' % pic, FILES)
        for f, text in words.items():
            self.assertIsNone(re.search(r'\b(fetch\(|XMLHttpRequest|sendBeacon|WebSocket)', text), f)
            self.assertIsNone(re.search(r'(?:src=|url\()["\']?https?:', text), f)

    def test_its_programme_page_opens_it_only_while_it_is_on(self):
        self.assertIn('art/stall.webp', FILES)
        tc = self.content()
        for env, there in (({'ALTIORA_ENABLE': 'essentials'}, True), ({}, False)):
            p = tc.build('--preview', env=env)
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            for lang, button, up in (('', 'Open the course', '../../'), ('es/', 'Abrir el curso', '../../../')):
                with open(os.path.join(tc.out, lang, 'programmes', 'youth-innovation-entrepreneurship', 'index.html'), encoding='utf-8') as f:
                    page = f.read()
                self.assertEqual('<a class="btn" href="%sessentials/">%s' % (up, button) in page, there, lang)
                self.assertEqual('%sessentials/art/stall.webp' % up in page, there, lang)
            with open(os.path.join(tc.out, 'programmes', 'mental-health-wellbeing', 'index.html'), encoding='utf-8') as f:
                self.assertNotIn('essentials/', f.read())

    def test_the_3d_market_is_whole(self):
        with open(os.path.join(SRC, 'market3d', 'world.js'), encoding='utf-8') as f:
            world = f.read()
        for name in ['world.js'] + re.findall(r"'([\w-]+\.js)'", world):
            self.assertIn('market3d/' + name, FILES)
        for look in ('real', 'low'):
            self.assertIn('art/look-%s.webp' % look, FILES)

    @unittest.skipUnless(shutil.which('node'), 'needs Node')
    def test_the_rules(self):
        p = subprocess.run(['node', os.path.join(REPO, 'tests', 'essentials_logic.test.js')], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)


if __name__ == '__main__':
    unittest.main()
