"""The site in other languages: every public page exists in each, nothing is left untranslated by accident, the menu
leads to the same page, and what must stay in English does."""
import glob
import json
import os
import re
import shutil
import subprocess
import unittest

from altiora import i18n
from tests.helpers import REPO, TempContent, load
from tools import translations

FOLDER = os.path.join(REPO, 'content', 'i18n')
SITE = load(os.path.join(REPO, 'content', 'site.json'))
CODES = [x['code'] for x in SITE['languages']]
MARK = re.compile(r'</?\d+/?>')


class Files(unittest.TestCase):
    """The translation files on their own."""

    def test_every_listed_language_has_a_file_and_every_file_is_listed(self):
        self.assertEqual(CODES[0], 'en')
        self.assertEqual(sorted(CODES[1:]), sorted(os.path.basename(p)[:-5] for p in glob.glob(FOLDER + '/*.json')))

    def test_every_language_translates_the_same_words_and_keeps_links_and_blanks(self):
        langs = {l.code: l for l in i18n.languages(os.path.join(REPO, 'content'))}
        words = set(langs['es'].strings)
        for code, lang in langs.items():
            self.assertEqual(set(lang.strings), words, code)
            self.assertEqual(len(lang.months), 12, code)
            self.assertIn(lang.dir, ('ltr', 'rtl'))
            for english, other in lang.strings.items():
                self.assertTrue(other.strip(), (code, english))
                self.assertEqual(sorted(MARK.findall(english)), sorted(MARK.findall(other)), (code, english))
                blanks = re.findall(r'\{(\d*)\}', other)
                self.assertEqual(english.count('{}'), len(blanks), (code, english))
                if any(blanks):       # numbered blanks start at 1 and use each value once
                    self.assertEqual(sorted(int(b) for b in blanks), list(range(1, len(blanks) + 1)), (code, english))

    def test_the_name_of_the_project_is_never_translated(self):
        for lang in i18n.languages(os.path.join(REPO, 'content')):
            for english, other in lang.strings.items():
                self.assertEqual('Altiora' in english, 'Altiora' in other, (lang.code, english))

    def test_nothing_on_the_public_site_is_missing(self):
        langs, _ = translations.survey()        # with nothing listed, and with every kind of listing, service and member
        for lang in langs:
            self.assertEqual(lang.missing, set(), lang.code)


class Pages(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        cls.addClassCleanup(cls.tc.cleanup)
        p = cls.tc.build()
        if p.returncode:
            raise AssertionError(p.stdout + p.stderr)
        cls.files = {k: v for k, v in cls.tc.read_all().items() if k.endswith('.html')}
        cls.english = {k for k in cls.files if k.split('/')[0] not in CODES and not k.startswith(i18n.ONLY_ENGLISH)}

    def test_every_public_page_exists_in_every_language(self):
        self.assertGreater(len(self.english), 14)
        for code in CODES[1:]:
            self.assertEqual({k[len(code) + 1:] for k in self.files if k.startswith(code + '/')}, self.english, code)

    def test_signed_in_and_private_pages_stay_in_english(self):
        for rel in self.files:
            self.assertFalse(re.match(r'(%s)/(account|forms|404)' % '|'.join(CODES), rel), rel)

    def test_a_page_says_its_language_and_direction_and_has_no_slots_left(self):
        for rel, page in self.files.items():
            code = rel.split('/')[0] if rel.split('/')[0] in CODES else 'en'
            self.assertIn('<html lang="%s" dir="%s"' % (code, 'rtl' if code in ('ar', 'ur') else 'ltr'), page, rel)
            self.assertNotRegex(page, r'<!--(LANGS|AI-NOTE|LEGAL)|data-kept|&lt;/?\d', rel)

    def test_the_menu_on_every_page_leads_to_the_same_page_in_each_language(self):
        for rel in self.english:
            for code in CODES:
                path = rel if code == 'en' else code + '/' + rel
                for place in ('langs-bar', 'langs-box'):
                    box = re.search(r'<details class="langs %s".*?</details>' % place, self.files[path], re.S)
                    self.assertTrue(box, (path, place))
                    links = re.findall(r'<a href="([^"]*)" lang="[^"]+" hreflang="([^"]+)"', box.group(0))
                    self.assertEqual([c for _, c in links], CODES, path)
                    for href, c in links:
                        at = os.path.normpath(os.path.join('/', os.path.dirname(path), href)).lstrip('/')
                        want = os.path.dirname(rel if c == 'en' else c + '/' + rel)
                        self.assertEqual(at.rstrip('/'), want, (path, c, href))

    def test_search_engines_are_told_about_every_language(self):
        base = SITE['base_url']
        self.assertTrue(base.startswith('https://projectaltiora.org'))
        page = self.files['es/about/index.html']
        for code in CODES:
            self.assertIn('hreflang="%s" href="%s%sabout/"' % (code, base, '' if code == 'en' else code + '/'), page)
        self.assertIn('<link rel="canonical" href="%ses/about/">' % base, page)
        with open(os.path.join(self.tc.out, 'sitemap.xml'), encoding='utf-8') as f:
            self.assertIn(base + 'ur/team/', f.read())

    def test_the_legal_pages_keep_their_english_words_and_say_why(self):
        for name in i18n.LEGAL:
            rel = name + 'index.html'
            words = lambda page: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', page)).strip()
            text = words(re.search(r'</h1>.*?<div class="wrap(.*?)</main>', self.files[rel], re.S)[1])
            for code in CODES[1:]:
                page = self.files[code + '/' + rel]
                self.assertIn(text[-900:], words(page), (code, rel))
                self.assertIn('<div lang="en" dir="ltr">', page)

    def test_a_translation_nobody_checked_says_so_on_every_page(self):
        for lang in i18n.languages(os.path.join(REPO, 'content')):
            pages = [v for k, v in self.files.items() if k.startswith(lang.code + '/')]
            for page in pages:
                self.assertEqual('class="ai-note"' in page, not lang.reviewed_by, lang.code)
        self.assertNotIn('class="ai-note"', self.files['index.html'])

    def test_a_page_carries_the_words_of_its_own_scripts_and_no_others(self):
        plain = lambda text: re.sub(r'\\u([0-9a-f]{4})', lambda m: chr(int(m[1], 16)), text)
        said = {n: plain(text) for n, text in i18n.public_scripts(os.path.join(REPO, 'static')).items()}
        shown = {n: {w.replace("\\'", "'") for w in translations.spoken(text)} for n, text in said.items()}
        self.assertIn('Remove “open now”', shown['finder'])
        for lang in i18n.languages(os.path.join(REPO, 'content')):
            for rel, page in ((k, v) for k, v in self.files.items() if k.startswith(lang.code + '/')):
                here = set(re.findall(r'<script src="[^"]*/([\w-]+)\.\w+\.js"', page)) & set(said)
                words = json.loads((re.search(r'<script type="application/json" id="i18n">(.*?)</script>', page, re.S) or ['', '{}'])[1])
                self.assertEqual({w for n in here for w in shown[n]} - set(words), set(), rel)
                self.assertEqual([w for w in words if not any("'%s'" % w.replace("'", "\\'") in said[n] for n in here)], [], rel)

    def test_no_page_asks_another_site_for_a_translation(self):
        for rel, page in self.files.items():
            self.assertNotRegex(page, r'(?i)translate\.goog|googleapis|google_translate|<script[^>]+src="https?:', rel)


class Listings(unittest.TestCase):
    def test_a_listing_with_a_deadline_leads_to_its_calendar_file_from_every_language(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        p = tc.build('--preview')            # with the listings still waiting for review
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        files = tc.read_all()
        dated = [k for k in files if re.match(r'opportunities/[^/]+/index\.html', k) and 'href="deadline.ics"' in files[k]]
        self.assertTrue(dated)
        for rel in dated:
            for code in CODES[1:]:
                self.assertIn('href="../../../%s/deadline.ics"' % os.path.dirname(rel), files[code + '/' + rel])


class Search(unittest.TestCase):
    """Searching in the reader's own language finds the right things."""

    @unittest.skipUnless(shutil.which('node'), 'node is not here')
    def test_words_places_and_kinds(self):
        code = '''global.window={};require(%s);const S=window.AltioraSearch,C=[{code:'EG',name:'مصر',aliases:['埃及','Egypt']}];
const u=q=>{const r=S.understand(q,C);return [r.kinds.join(),r.place&&r.place.code,r.rest.join(' ')]};
console.log(JSON.stringify([u('埃及奖学金'),u('مصر'),u('beca'),S.matches('全球癌症教育',['癌症']),S.matches('مواجهة السرطان',['سرطان']),
S.matches('предпри\\u00adнима\\u00adтельство',S.words('предпринимательство')),S.matches('Volunteering',S.words('volunteers')),S.matches('art class',['lass'])]))''' % json.dumps(os.path.join(REPO, 'static', 'search.js'))
        p = subprocess.run(['node', '-e', code], capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertEqual(json.loads(p.stdout), [['scholarship', 'EG', ''], ['', 'EG', ''], ['scholarship', None, ''], True, True, True, True, False])


if __name__ == '__main__':
    unittest.main()
