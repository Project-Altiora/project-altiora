"""The Climb (docs/CLIMB.md): it stays out of the site while it is switched off, arrives whole when it is on, cannot go live while the
Cookies page is silent about it, asks for nothing outside the site, and keeps its rules (climb_logic.test.js, climb_rocks.test.js, which need Node)."""
import json
import os
import re
import shutil
import subprocess
import unittest

from altiora.util import load_json
from tests.helpers import REPO, TempContent, load, save

SRC = os.path.join(REPO, 'src', 'climb')
FILES = sorted(os.path.relpath(os.path.join(d, f), SRC).replace(os.sep, '/') for d, _, names in os.walk(SRC) for f in names)


def built(tc):
    return [x for x in load_json(os.path.join(tc.out, '.altiora-build.json'))['files'] if x.startswith('climb/')]


class Climb(unittest.TestCase):

    def content(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        return tc

    def test_it_is_off_and_leaves_nothing_in_the_committed_site(self):
        module = {m['id']: m for m in load(os.path.join(REPO, 'content', 'modules.json'))['modules']}['climb']
        if module['enabled'] and module['status'] == 'published':
            return   # it is live now
        self.assertFalse(os.path.exists(os.path.join(REPO, 'climb')))
        self.assertEqual([x for x in load_json(os.path.join(REPO, '.altiora-build.json'))['files'] if x.startswith('climb/')], [])

    def test_switched_on_every_file_arrives_unchanged_and_goes_again_when_it_is_off(self):
        tc = self.content()
        p = tc.build('--preview', env={'ALTIORA_ENABLE': 'climb'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertEqual(sorted(built(tc)), ['climb/' + f for f in FILES])
        for f in FILES:
            with open(os.path.join(SRC, f), 'rb') as a, open(os.path.join(tc.out, 'climb', f), 'rb') as b:
                self.assertEqual(a.read(), b.read(), f)
        modules = load(tc.path('modules.json'))
        next(m for m in modules['modules'] if m['id'] == 'climb').update(enabled=False, status='review')
        save(tc.path('modules.json'), modules)
        self.assertEqual(tc.build().returncode, 0)
        self.assertEqual(built(tc), [])
        self.assertFalse(os.path.exists(os.path.join(tc.out, 'climb', 'index.html')))

    def test_it_cannot_go_live_until_the_cookies_page_mentions_it(self):
        tc = self.content()
        modules = load(tc.path('modules.json'))
        next(m for m in modules['modules'] if m['id'] == 'climb').update(enabled=True, status='published')
        save(tc.path('modules.json'), modules)
        legal = load(tc.path('legal.json'))
        legal['cookies'] = json.loads(json.dumps(legal['cookies']).replace('The Climb', 'The course'))
        save(tc.path('legal.json'), legal)
        p = tc.build()
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('the Cookies page does not say', p.stdout + p.stderr)
        legal['cookies']['sections'][0]['body'].append('The Climb saves your progress in your browser.')
        save(tc.path('legal.json'), legal)
        p = tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertIn('climb/index.html', built(tc))

    def test_it_never_counts_its_visitors(self):
        tc = self.content()
        p = tc.build('--preview', env={'ALTIORA_ENABLE': 'climb,analytics'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        with open(os.path.join(tc.out, 'climb', 'index.html'), encoding='utf-8') as f:
            self.assertNotIn('stats.', f.read())
        with open(os.path.join(tc.out, 'index.html'), encoding='utf-8') as f:
            self.assertIn('assets/stats.', f.read())

    def test_it_asks_for_nothing_outside_the_site(self):
        for f in FILES:
            if f.endswith(('.html', '.js', '.css')):
                with open(os.path.join(SRC, f), encoding='utf-8') as x:
                    found = [u for u in re.findall(r'(?:src=|url\(|fetch\(|import\()\s*["\']?(https?:|//)[^"\')\s]*', x.read())]
                self.assertEqual(found, [], f)

    def test_everything_the_page_names_is_there(self):
        with open(os.path.join(SRC, 'index.html'), encoding='utf-8') as x:
            for name in re.findall(r'(?:src|href)="([^"#:]+)"', x.read()):
                if name.startswith('../'):     # a page of the site, one level up
                    self.assertTrue(os.path.isfile(os.path.join(REPO, name[3:], 'index.html')), name)
                else:
                    self.assertIn(name, FILES)

    def test_the_search_in_other_languages_leads_to_the_english_course(self):
        tc = self.content()
        p = tc.build('--preview', env={'ALTIORA_ENABLE': 'climb'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        pages = tc.read_all()
        for rel, url in (('start/index.html', 'climb/'), ('es/start/index.html', '../climb/'), ('ar/start/index.html', '../climb/')):
            data = json.loads(re.search(r'id="page-data">(.*?)</script>', pages[rel], re.S).group(1))
            self.assertEqual([x['url'] for x in data['index'] if x['title'] == 'The Climb'], [url], rel)
        self.assertNotIn('es/climb/index.html', pages)

    @unittest.skipUnless(shutil.which('node'), 'needs Node')
    def test_the_rules_and_the_rocks(self):
        p = subprocess.run(['node', '--test', 'tests/climb_logic.test.js', 'tests/climb_rocks.test.js'], cwd=REPO, capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stdout[-4000:] + p.stderr[-2000:])


if __name__ == '__main__':
    unittest.main()
