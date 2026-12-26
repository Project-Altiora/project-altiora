"""The languages of listings and services: names instead of codes on every page, and the finder's language filter (the
language-filter module), which never takes a listing that states no language for a match. The browser part needs Playwright and
axe (ALTIORA_AXE)."""
import glob
import json
import os
import re
import unittest

from altiora import pages as P
from altiora import site as W
from tests.browser_kit import drive, missing
from tests.helpers import REPO, TempContent, load, save
from tests.test_deadlines_browser import serve

CONTENT = os.path.join(REPO, 'content')
STATED = {'harvard-cs50x': ['en'], 'breakthrough-junior-challenge': ['English', 'العربية'], 'john-locke-global-essay-prize': ['en-GB'],
          'un-volunteers-online-volunteering': ['ar', 'French', 'sign language'], 'yes-program-egypt': ['Arabic'], 'gates-cambridge-scholarship': []}


class Names(unittest.TestCase):

    def named(self, *stated):
        return P.languages({'language_names': W.language_names(CONTENT)}, {'languages': list(stated)})

    def test_codes_names_and_other_names_all_read_as_one_language(self):
        for stated in ('ar', 'AR', 'Arabic', ' arabic ', 'ar-EG', 'ar_QA', 'Modern Standard Arabic'):
            self.assertEqual(self.named(stated), {'ar': 'Arabic'}, stated)
        self.assertEqual(self.named('en', 'English', 'en-GB', 'tl', 'Farsi'), {'en': 'English', 'tl': 'Tagalog', 'fa': 'Persian'})

    def test_words_the_table_does_not_know_stay_as_typed(self):
        self.assertEqual(self.named('Qatari Sign Language', 'qatari sign  language', '', '  '), {'qatari sign language': 'Qatari Sign Language'})
        self.assertEqual(self.named(), {})

    def test_every_code_in_the_records_has_a_name(self):
        known = W.language_names(CONTENT)
        for path in glob.glob(os.path.join(CONTENT, 'opportunities', '*.json')) + glob.glob(os.path.join(CONTENT, 'help', '[a-z]*.json')):
            for code in load(path).get('languages') or []:
                self.assertTrue(code in known or not re.fullmatch(r'[a-z]{2,3}(-\w+)?', code), (os.path.basename(path), code))
        rows = load(os.path.join(CONTENT, 'languages.json'))['languages']
        self.assertEqual(len({x['code'] for x in rows}), len(rows))
        self.assertEqual(len(known), sum(2 + len(x['aliases']) for x in rows))


class Built(unittest.TestCase):

    def setUp(self):
        self.tc = TempContent()
        self.addCleanup(self.tc.cleanup)
        for lid, stated in STATED.items():
            listing = load(self.tc.path('opportunities', lid + '.json'))
            listing['languages'] = stated
            save(self.tc.path('opportunities', lid + '.json'), listing)

    def build(self, on=False):
        p = self.tc.build('--preview', **({'env': {'ALTIORA_ENABLE': 'language-filter'}} if on else {}))
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        return self.tc.read_all()

    def test_listing_and_help_pages_show_names(self):
        files = self.build()
        row = re.compile(r'Languages</th><td>([^<]*)</td>')
        self.assertEqual(row.search(files['opportunities/un-volunteers-online-volunteering/index.html']).group(1), 'Arabic, French, sign language')
        self.assertEqual(row.search(files['opportunities/john-locke-global-essay-prize/index.html']).group(1), 'English')
        self.assertEqual(row.search(files['opportunities/gates-cambridge-scholarship/index.html']).group(1), 'Not stated')
        said = re.findall(r'Languages: ([^<]*)\.', files['help/index.html'])
        self.assertIn('Arabic, English, Somali, Amharic, Oromo, Tigrinya', said)
        self.assertEqual([x for x in said if re.search(r'(^|, )[a-z]{2}(,|$)', x)], [])

    def test_the_filter_is_off_by_default(self):
        files = self.build()
        for page in ('opportunities/index.html', 'volunteer/index.html'):
            self.assertNotIn('id="language"', files[page])
            self.assertNotIn('language-note', files[page])
            data = json.loads(re.search(r'id="page-data">(.*?)</script>', files[page], re.S).group(1))
            self.assertNotIn('languages', data)
            self.assertFalse([o for o in data['opps'] if 'languages' in o])

    def test_the_filter_lists_only_languages_a_listing_states(self):
        files = self.build(on=True)
        options = lambda page: re.findall(r'<option value="([^"]*)">([^<]*)</option>', re.search(r'<select id="language".*?</select>', files[page], re.S).group(0))
        self.assertEqual(options('opportunities/index.html'), [('', 'Any language'), ('ar', 'Arabic'), ('en', 'English'), ('fr', 'French'), ('sign language', 'Sign language')])
        self.assertEqual(options('volunteer/index.html'), [('', 'Any language'), ('ar', 'Arabic'), ('fr', 'French'), ('sign language', 'Sign language')])


@unittest.skipIf(missing(), missing())
class InTheBrowser(Built):
    test_listing_and_help_pages_show_names = test_the_filter_is_off_by_default = test_the_filter_lists_only_languages_a_listing_states = None

    def test_choosing_a_language(self):
        self.build(on=True)
        httpd = serve(self.tc.out)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        drive(self, 'finder_language.js', base='http://127.0.0.1:%d' % httpd.server_port)
