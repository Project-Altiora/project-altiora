"""The legal pages: they exist, every page leads to them, and what they say matches what the code does."""
import datetime
import os
import re
import shutil
import subprocess
import unittest

from altiora import accounts, api
from tests.helpers import REPO, TempContent, load, save
from tests.test_review_editor import browser_missing

LEGAL = ('privacy', 'terms', 'cookies')


def source(*parts):
    with open(os.path.join(REPO, *parts), encoding='utf-8') as f:
        return f.read()


class LegalPages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        cls.addClassCleanup(cls.tc.cleanup)
        p = cls.tc.build()
        if p.returncode:
            raise AssertionError(p.stdout + p.stderr)
        cls.files = cls.tc.read_all()

    def test_every_page_links_to_the_three_legal_pages(self):
        for rel, page in self.files.items():
            if rel.endswith('.html'):
                for name in LEGAL:
                    self.assertRegex(page, r'href="(\.\./)*/?%s/"' % name, rel)

    def test_no_markup_is_left_in_the_words_and_every_section_has_text(self):
        for name in LEGAL:
            main = re.search(r'<main.*?</main>', self.files[name + '/index.html'], re.S).group(0)
            for left in ('**', '](', '{', '&lt;'):
                self.assertNotIn(left, main, name)
            self.assertNotRegex(main, r'<(p|li)>\s*</')
            self.assertIn('Last updated on', main)

    def test_the_cookies_page_names_everything_the_scripts_store(self):
        page = self.files['cookies/index.html']
        self.assertIn(api.COOKIE, page)
        self.assertIn('up to %d days' % accounts.SESSION_DAYS, page)
        keys = set()
        scripts = [os.path.join(folder, fn) for top in ('static', 'src') for folder, _, files in os.walk(os.path.join(REPO, top)) for fn in files
                   if fn.endswith(('.js', '.html')) and not folder.startswith(os.path.join(REPO, 'src', 'climb'))]
        self.assertGreater(len(scripts), 40)
        for path in scripts:
            js = source(path)
            if re.search(r'(local|session)Storage|document\.cookie|indexedDB|caches\.', js):
                self.assertTrue(path.startswith(os.path.join(REPO, 'static') + os.sep), path)
                keys |= {k.rstrip('-') for k in re.findall(r"KEY = '(altiora-[a-z-]+)'", js)}
        self.assertEqual(keys, {'altiora-saved', 'altiora-setup', 'altiora-form'})
        for k in keys:
            self.assertIn(k, page)

    def test_the_privacy_page_gives_the_real_periods(self):
        page = self.files['privacy/index.html']
        self.assertIn("interval '30 days'", source('altiora', 'pg_accounts.py'))
        self.assertIn('deleted after about 30 days', page)
        self.assertIn('deleted after %d days' % load(self.tc.path('forms/member-profile.json'))['retention_days'], page)

    def test_the_cloudflare_switch_changes_both_pages(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        self.assertIn('Cloudflare Web Analytics', self.files['privacy/index.html'])
        legal = load(tc.path('legal.json'))
        legal['cloudflare_measurement'] = False
        save(tc.path('legal.json'), legal)
        p = tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        files = tc.read_all()
        self.assertNotIn('Cloudflare Web Analytics', files['privacy/index.html'])
        self.assertIn('Altiora runs no statistics of its own', files['privacy/index.html'])
        self.assertNotIn('measures how pages load', files['cookies/index.html'])

    def test_the_date_is_a_real_day(self):
        datetime.date.fromisoformat(load(self.tc.path('legal.json'))['updated'])

    def test_the_forms_say_what_happens_before_anything_is_sent(self):
        self.assertIn('you agree to the <a href="../../terms/">terms</a>', self.files['account/setup/index.html'])
        self.assertIn('Signing in stores one cookie', self.files['account/index.html'])
        self.assertIn('href="../privacy/#under-18"', self.files['account/index.html'])
        self.assertIn('id="under-18"', self.files['privacy/index.html'])

    def built_with(self, address):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        site = load(tc.path('site.json'))
        site['contact']['email'] = address
        save(tc.path('site.json'), site)
        p = tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        return tc.read_all()

    def test_the_words_follow_whether_there_is_an_address(self):
        reached, unreached = self.built_with('team@example.org'), self.built_with('')
        for name in LEGAL:
            self.assertNotIn('contact page', unreached[name + '/index.html'], name)
        self.assertEqual([reached[n + '/index.html'].count('<a href="../contact/">contact page</a>') for n in LEGAL], [2, 2, 0])
        self.assertIn('Altiora has not published a contact address yet', unreached['privacy/index.html'])
        self.assertIn('id="copyright"', reached['terms/index.html'])
        for page in (reached['privacy/index.html'], unreached['terms/index.html'], reached['index.html']):
            self.assertNotIn('has not published a contact address', page)
        self.assertEqual(['href="contact/"' in x['index.html'] for x in (reached, unreached)], [True, False])

    def test_the_words_say_that_reports_are_no_longer_taken(self):
        self.assertIn('The site no longer takes reports of profiles.', self.files['privacy/index.html'])
        self.assertNotRegex(re.search(r'<main.*?</main>', self.files['terms/index.html'], re.S).group(0), r'(?i)\breports?\b')

    def test_a_mistyped_switch_is_named(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        legal = load(tc.path('legal.json'))
        legal['terms']['sections'][0]['body'][0] = {'only': 'no-email', 'text': 'x'}
        save(tc.path('legal.json'), legal)
        p = tc.build()
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('"only" can be cloudflare, no-cloudflare, contact or no-contact, not "no-email".', p.stdout + p.stderr)

    def test_headings_never_skip_a_level(self):
        for rel, page in self.files.items():
            if not rel.endswith('.html') or rel.startswith('account/'):
                continue
            levels = [int(x) for x in re.findall(r'<h([1-6])\b', re.sub(r'<dialog.*?</dialog>', '', page, flags=re.S))]
            for a, b in zip(levels, levels[1:]):
                self.assertLessEqual(b, a + 1, '%s: h%d then h%d' % (rel, a, b))


class Filters(unittest.TestCase):
    """In a browser: a visitor's age and country never reach the page address, nothing is stored before Save, and the
    buttons beside a person on the Team page can be pressed (the button that opens the profile once covered them)."""

    def test_filters_storage_and_the_buttons_beside_a_person(self):
        chrome = shutil.which('google-chrome') or shutil.which('chromium') or ''
        if browser_missing():
            self.skipTest(browser_missing())
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        tc.publish('opportunities', 'harvard-cs50x')
        save(tc.path('members', 'synthetic.json'), {
            'id': 'synthetic', 'name': 'Synthetic Person', 'status': 'published', 'statement': 'A synthetic statement for the test.',
            'links': [{'url': 'https://github.com/synthetic', 'kind': 'GitHub'}], 'email_shown': True})
        p = tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        r = subprocess.run(['node', os.path.join(REPO, 'tests', 'filters_browser.js'), tc.out, chrome], capture_output=True, text=True, timeout=120)
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)


if __name__ == '__main__':
    unittest.main()
