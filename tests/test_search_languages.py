"""Search in Arabic and French (the search-languages module, content/search-words.json): what each query is read as, that English
queries read as before, that a language nobody has checked stays out of the site, and that the finder, Volunteer and Start here
find the same things in all three languages. The browser part needs Playwright and axe (ALTIORA_AXE)."""
import json
import os
import re
import subprocess
import sys
import unittest

from altiora import site as W
from tests.browser_kit import drive, missing
from tests.helpers import REPO, TempContent, load, save
from tests.test_deadlines_browser import serve

COUNTRIES = [{'code': c['code'], 'name': c['name'], 'aliases': c.get('aliases', [])} for c in load(os.path.join(REPO, 'content', 'countries.json'))['countries']]
WORDS = load(os.path.join(REPO, 'content', 'search-words.json'))
SHIPPED = W.search_words(os.path.join(REPO, 'content'), True)
KINDS = {'v': 'volunteering', 's': 'scholarship', 'k': 'competition', 'i': 'internship', 'f': 'fellowship', 'c': 'course', 'p': 'programme'}


def understand(queries, words=SHIPPED):
    p = subprocess.run(['node', os.path.join(REPO, 'tests', 'search_logic.js')], capture_output=True, text=True,
                       input=json.dumps({'queries': queries, 'countries': COUNTRIES, 'words': words}))
    assert p.returncode == 0, p.stderr[-3000:]
    return [x['read'] for x in json.loads(p.stdout)]


def brief(read):
    return (sorted(read['kinds']), sorted(read['costs']), (read['place'] or {}).get('code'), read['rest'])


ARABIC = {
    'المنحة': 'scholarship', 'المنحه': 'scholarship', 'منـــحة': 'scholarship', 'للمنح': 'scholarship', 'ومنحة': 'scholarship', 'بمنحة': 'scholarship',
    'منح دراسية في مصر': 'scholarships in Egypt', 'والمنح الدراسية بالمغرب': 'scholarships Morocco', 'منح للطلاب المصريين': 'scholarships students Egypt',
    'منح ممولة بالكامل في تركيا': 'fully funded scholarships in Turkey', 'منح في كوريا الشمالية': 'scholarships in North Korea',
    'منح في جنوب السودان': 'scholarships in South Sudan', 'منح للأردن': 'scholarships Jordan', 'منح لبنان': 'scholarships Lebanon',
    'مجانية': 'free', 'مجانى': 'free', 'بالمجان': 'free', 'بدون رسوم': 'no cost', 'دورات مجانية': 'free courses', 'دورات مجانية عن بعد': 'free online courses',
    'كورسات مجانيه اونلاين': 'free online courses', 'دورة تدريبية': 'course', 'إعفاء من الرسوم': 'fee waiver', 'إعفاء من رسوم التقديم': 'fee waiver',
    'التطوع': 'volunteering', 'أريد أن أتطوع في قطر': 'I want to volunteer in Qatar', 'فرص تطوع في الأردن': 'volunteering Jordan', 'العمل التطوعى': 'volunteering',
    'المسابقات': 'competitions', 'مسابقة مقال': 'essay competition', 'أولمبياد': 'olympiad', 'جوائز': 'prizes', 'تدريب صيفي': 'summer internship',
    'التدريب في لبنان': 'internship in Lebanon', 'زمالة': 'fellowship', 'الزمالات': 'fellowships', 'برنامج تبادل طلابي': 'exchange programme',
    'مدرسة صيفية بألمانيا': 'summer school in Germany', 'المخيمات': 'camp', 'الكونغو الديمقراطية': 'DR Congo', 'منح طب': None, 'مدرسة بنين': None,
    'منح للبنين': None, 'دعم مالي': None, 'دورة مياه': None}
FRENCH = {
    'bourse': 'scholarship', "bourses d'études au Maroc": 'scholarships in Morocco', 'bourse d’études entièrement financée': 'fully funded scholarship',
    'gratuit': 'free', 'gratuites': 'free', 'sans frais': 'no cost', 'cours gratuits en ligne': 'free online courses', 'formation gratuite': 'free course',
    'stage': 'internship', "stage d'été en France": 'summer internship in France', 'concours': 'competition', 'concours de dissertation': 'essay competition',
    'je veux faire du bénévolat': 'I want to volunteer', "bénévolat en Égypte": 'volunteering in Egypt', "école d'été": 'summer school', 'ecole d ete': 'summer school',
    'échange': 'exchange', 'olympiades': 'olympiad', 'bourse de recherche': 'fellowship', 'exonération des frais de candidature': 'fee waiver',
    "bourses pour l'Algérie": 'scholarships Algeria', 'bourse Chili': 'scholarship Chile', 'Chili': 'Chile', 'compétition gratuite': 'free competition',
    'cours de physique': None, 'en cours': None, 'UN internship': 'UN internship'}
NO_FEE = ['تقديم مجاني', 'التقديم المجاني', 'بدون رسوم تقديم', 'candidature gratuite', 'sans frais de dossier', "sans frais d'inscription"]
ENGLISH = {
    'volunteers': 'v|||', 'volunteering in Egypt': 'v||EG|', 'scholarships': 's|||', 'free courses': 'c|free||', 'essay competition': 'k|||', 'summer school in Germany': 'p||DE|',
    'fully funded scholarships in Turkey': 's|funded|TR|', "can't afford fee": '|waiver||', 'fee waiver': '|waiver||', 'no money': '|free||', 'learn online': 'c|||',
    'science olympiad': 'k|||science', 'internships at the UN': 'i|||at un', 'UN internship': 'i|||un', 'on stage': '||| on stage', 'star formation course': 'c|||star formation',
    'stage manager volunteer': 'v|||stage manager', 'dissertation fellowship': 'f|||dissertation', 'chili cooking competition': 'k|||chili cook',
    'Maurice essay prize': 'k|||maurice', 'grants for girls': 's|||girl', 'Morocco': '||MA|', 'Niger': '||NE|', 'Nigeria': '||NG|', 'Egypt or Qatar': '||EG|or qatar',
    'work experience': 'i|||', 'exchange students': 'p|||student', 'gap year': '|||gap year', 'منحة': 's|||', 'مجاني': '|free||', 'تطوع': 'v|||', 'مصر': '||EG|'}


def spelled(short):
    kinds, costs, place, rest = short.split('|')
    return [KINDS[k] for k in kinds], costs.split(), place or None, rest.split()


class Reading(unittest.TestCase):

    def same_as_english(self, table):
        self.assertTrue(all(understand([q])[0] for q in table))
        reads = dict(zip(table, understand(list(table))))
        english = dict(zip(table, understand([e or '' for e in table.values()], None)))
        for q, wanted in table.items():
            with self.subTest(q):
                if wanted is None:
                    self.assertTrue(reads[q]['rest'])
                    self.assertTrue(reads[q]['unread'] or q == 'en cours')
                    self.assertIsNone(reads[q]['place'])
                else:
                    want = brief(english[q])
                    self.assertEqual((sorted(brief(reads[q])[3]), brief(reads[q])[:3]), (sorted(want[3]), want[:3]))
                    self.assertFalse(reads[q]['unread'])

    def test_arabic_queries_read_as_their_english_ones(self):
        self.assertGreaterEqual(len(ARABIC), 30)
        self.same_as_english(ARABIC)

    def test_french_queries_read_as_their_english_ones(self):
        self.assertGreaterEqual(len(FRENCH), 15)
        self.same_as_english(FRENCH)

    def test_free_to_apply_is_not_read_as_free(self):
        self.assertEqual([brief(r) for r in understand(NO_FEE)], [([], ['noappfee'], None, [])] * len(NO_FEE))

    def test_every_kind_and_cost_word_reads_as_its_kind_or_cost(self):
        for lang, given in WORDS['languages'].items():
            self.assertEqual(set(given['kinds']), set(KINDS.values()))
            self.assertEqual(set(given['costs']), {'free', 'noappfee', 'waiver', 'funded'})
            for group in ('kinds', 'costs'):
                asked = [(k, w) for k, words in given[group].items() for w in words]
                for (k, w), r in zip(asked, understand([w for _, w in asked])):
                    self.assertIn(k, r[group], (lang, w))
                    self.assertEqual(r['rest'], [], (lang, w))

    def test_every_country_is_found_by_its_arabic_and_french_names(self):
        self.assertEqual(set(WORDS['countries']), {c['code'] for c in COUNTRIES})
        asked = []
        for code, names in WORDS['countries'].items():
            self.assertTrue(names['ar'] and names['fr'], code)
            asked += [(code, q) for n in names['ar'] for q in (n, 'منح في ' + n, 'ب' + n, 'و' + n, n.replace('ة', 'ه'))]
            asked += [(code, q) for n in names['fr'] for q in (n, 'bourses ' + n, n.upper(), 'stage en ' + n)]
        for (code, q), r in zip(asked, understand([q for _, q in asked])):
            self.assertEqual(((r['place'] or {}).get('code'), r['rest']), (code, []), q)

    def test_english_reads_the_same_with_the_words_on_and_off(self):
        off, on = understand(list(ENGLISH), None), understand(list(ENGLISH))
        for (q, short), a, b in zip(ENGLISH.items(), off, on):
            self.assertEqual(brief(a), spelled(short), q)
            self.assertEqual(brief(b), spelled(short), q)

    def test_the_longest_country_name_wins(self):
        asked = {'DR Congo': 'CD', 'Congo': 'CG', 'Democratic Republic of the Congo': 'CD', 'Guinea-Bissau': 'GW', 'Guinea': 'GN', 'Papua New Guinea': 'PG',
                 'Equatorial Guinea': 'GQ', 'South Sudan': 'SS', 'Sudan': 'SD', 'North Korea': 'KP', 'Korea': 'KR', 'United States of America': 'US', 'Great Britain': 'GB'}
        for words in (None, SHIPPED):
            self.assertEqual([brief(r) for r in understand(list(asked), words)], [([], [], code, []) for code in asked.values()])

    def test_choosing_the_country_keeps_the_other_words_as_typed(self):
        got = understand(['Scholarships in Egypt', "Bourses d’été au Maroc", 'منح مجانية في مصر', 'summer school South Korea'])
        self.assertEqual([r['without'] for r in got], ['Scholarships in', 'Bourses d’été au', 'منح مجانية في', 'summer school'])
        again = understand([r['without'] for r in got])
        self.assertEqual([brief(r)[0] for r in again], [['scholarship'], ['scholarship'], ['scholarship'], ['programme']])
        self.assertEqual([r['place'] for r in again], [None] * 4)

    def test_crisis_words_still_come_first(self):
        p = subprocess.run(['node', os.path.join(REPO, 'tests', 'search_logic.js')], capture_output=True, text=True,
                           input=json.dumps({'queries': ['أريد أن أموت', 'انتحار', 'suicide', 'منح'], 'countries': COUNTRIES, 'words': SHIPPED}))
        self.assertEqual([x['urgent'] for x in json.loads(p.stdout)], [True, True, True, False])


class Switch(unittest.TestCase):

    def setUp(self):
        self.tc = TempContent()
        self.addCleanup(self.tc.cleanup)

    def build(self, *args, on=False, signed=()):
        modules, words = self.tc.path('modules.json'), self.tc.path('search-words.json')
        config, given = load(modules), load(words)
        for m in config['modules']:
            if m['id'] == 'search-languages':
                m.update(enabled=on, status='published' if on else 'review')
        for lang in given['languages']:
            given['languages'][lang].update(checked_by='Test Reader' if lang in signed else None, checked_on='2026-12-01' if lang in signed else None)
        save(modules, config)
        save(words, given)
        p = self.tc.build(*args)
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        files = self.tc.read_all()
        shipped = [f for f in files if re.search(r'search-words\.', f)]
        return (json.loads(re.match(r'window\.AltioraWords=(.*);\n$', files[shipped[0]]).group(1)) if shipped else None), files

    def test_the_committed_file_is_signed_by_nobody_and_the_module_is_off(self):
        self.assertEqual([(v['checked_by'], v['checked_on']) for v in WORDS['languages'].values()], [(None, None)] * 2)
        words, files = self.build()
        self.assertIsNone(words)
        self.assertFalse([f for f, text in files.items() if 'search-words' in text])

    def test_a_language_nobody_signed_for_stays_out(self):
        self.assertIsNone(self.build(on=True)[0])
        self.assertNotIn('search-languages', load(os.path.join(self.tc.out, W.MANIFEST))['modules'])
        self.tc.publish('opportunities', 'harvard-cs50x')
        words, files = self.build(on=True, signed=('fr',))
        self.assertEqual(list(words['languages']), ['fr'])
        self.assertEqual({k for names in words['countries'].values() for k in names}, {'fr'})
        self.assertNotIn('Test Reader', json.dumps(words))
        self.assertEqual({f for f, text in files.items() if f.endswith('.html') and 'search-words.' in text},
                         {lang + page for lang in [''] + [x['code'] + '/' for x in load(os.path.join(REPO, 'content', 'site.json'))['languages'] if x['code'] != 'en']
                          for page in ('start/index.html', 'opportunities/index.html', 'volunteer/index.html')})
        self.assertIn('search-languages', load(os.path.join(self.tc.out, W.MANIFEST))['modules'])
        self.assertEqual(set(self.build(on=True, signed=('ar', 'fr'))[0]['languages']), {'ar', 'fr'})

    def test_the_check_tool_names_each_language_nobody_signed_for(self):
        out = subprocess.run([sys.executable, os.path.join(REPO, 'tools', 'check.py'), '--json'], capture_output=True, text=True).stdout
        setup = [x for x in json.loads(out)['setup'] if x.startswith('Search in ')]
        self.assertEqual([x.split(':')[0] for x in setup], ['Search in Arabic', 'Search in French'])


@unittest.skipIf(missing(), missing())
class InTheBrowser(unittest.TestCase):

    def test_the_same_results_in_three_languages(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        course = load(tc.path('opportunities', 'harvard-cs50x.json'))
        course['costs']['materials'] = {'status': 'none'}
        save(tc.path('opportunities', 'harvard-cs50x.json'), course)
        p = tc.build('--preview', env={'ALTIORA_ENABLE': 'search-languages'})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        httpd = serve(tc.out)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        same = [['scholarships', 'المنحة', 'bourses'], ['free courses', 'دورات مجانية', 'cours gratuits'], ['volunteering', 'التطوع', 'bénévolat'],
                ['fully funded', 'ممولة بالكامل', 'entièrement financé'], ['competitions', 'المسابقات', 'concours'], ['internships', 'تدريب', 'stage'],
                ['scholarships in Egypt', 'منح في مصر', 'bourses en Égypte'], ['fee waiver', 'إعفاء من الرسوم', 'exonération de frais'], ['free', 'مجانية', 'gratuit']]
        got = drive(self, 'search_languages.js', base='http://127.0.0.1:%d' % httpd.server_port, same=same)
        found = got['data']['finder']
        for english, *others in same:
            for q in others:
                self.assertEqual(found[q], found[english], (q, english))
        self.assertEqual([row[0] for row in same if not found[row[0]]], [])
        self.assertGreater(len({json.dumps(found[row[0]]) for row in same}), 6)
        for english, *others in same:
            for q in others:
                self.assertEqual(got['data']['start'][q], got['data']['start'][english], (q, english))
