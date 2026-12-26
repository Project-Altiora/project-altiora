"""Arabic on every inner page. Arabic text carries its language and is kept apart from the English around it, whether the build or a
script wrote it; phone numbers read left to right; and every inner page, signed-in ones included, is drawn right to left at 360 and
1280 pixels and checked for sideways scroll, clipped or covered text, spaced or slanted Arabic letters and arrows that point the
wrong way. The browser parts need Playwright and axe (ALTIORA_AXE), the signed-in ones a database too. All people and services here
are synthetic."""
import copy
import html.parser
import json
import os
import re
import unittest

import tests.test_accounts as TC
import tests.test_admin_area as TA
from altiora import arabic, pages as P
from altiora.util import h, load_json
from tests.browser_kit import BrowserArea, drive, missing
from tests.helpers import REPO, TODAY, TempContent, load, save
from tests.test_deadlines_browser import serve
from tests.test_members import _listing
from unittest import mock

NAME = 'عضو تجريبي باسم عربي طويل جدا لفحص الصفحات'
WORDS = 'هذه جملة تجريبية مكتوبة للاختبار فقط، ورقم الهاتف +974 5550 0100 مثال.'
TITLE = 'برنامج تجريبي بعنوان عربي طويل جدا لفحص الصفحات'
PLACE = 'جهة تجريبية'
LANGUAGES = [x['code'] for x in load_json(os.path.join(REPO, 'content', 'site.json'))['languages'] if x['code'] != 'en']
PERSIAN = 'یک جمله آزمایشی برای بررسی صفحه'
OFF = [m['id'] for m in load_json(os.path.join(REPO, 'content', 'modules.json'))['modules'] if not m['enabled']]
AR = ' lang="ar" dir="rtl"'
CASES = [
    ('h3', 'auto', NAME, '<h3%s>%s</h3>' % (AR, NAME)),
    ('h3', 'auto', 'Synthetic Sam', '<h3 dir="auto">Synthetic Sam</h3>'),
    ('p', '', WORDS, '<p%s>%s</p>' % (AR, WORDS.replace('+974 5550 0100', '<bdo dir="ltr">+974 5550 0100</bdo>'))),
    ('p', '', 'اتصل على ٠١٢٣ ٤٥٦ ٧٨٩٠', '<p%s>اتصل على <bdo dir="ltr">٠١٢٣ ٤٥٦ ٧٨٩٠</bdo></p>' % AR),
    ('p', 'auto', 'I study in القاهرة and like maths.', '<p dir="auto">I study in <bdi%s>القاهرة</bdi> and like maths.</p>' % AR),
    ('p', 'auto', 'Altiora برنامج تجريبي للاختبار', '<p%s>Altiora برنامج تجريبي للاختبار</p>' % AR),
    ('p', '', 'Altiora برنامج تجريبي للاختبار', '<p>Altiora <bdi%s>برنامج تجريبي للاختبار</bdi></p>' % AR),
    ('span', '', 'الخط الساخن (hotline for trials)', '<span><bdi%s>الخط الساخن</bdi> (hotline for trials)</span>' % AR),
    ('span', '', 'Call "أحمد" & <علي> now, please', '<span>Call &quot;<bdi%s>أحمد</bdi>&quot; &amp; &lt;<bdi%s>علي</bdi>&gt; now, please</span>' % (AR, AR)),
    ('p', 'auto', PERSIAN, '<p lang="und-Arab" dir="rtl">%s</p>' % PERSIAN),
    ('td', '', 'مُحَمَّد', '<td%s>مُحَمَّد</td>' % AR),
    ('li', '', PLACE, '<li><bdi%s>%s</bdi></li>' % (AR, PLACE)),
    ('p', '', 'Phone: +974 5550 0100', '<p>Phone: +974 5550 0100</p>'),
]


class Reader(html.parser.HTMLParser):

    def __init__(self):
        super().__init__()
        self.open, self.found = [], []

    def handle_starttag(self, tag, attrs):
        if tag not in ('br', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr'):
            self.open.append((tag, dict(attrs).get('lang') if tag != 'html' else None))

    def handle_endtag(self, tag):
        while self.open and self.open.pop()[0] != tag:
            pass

    def handle_data(self, text):
        if arabic.ARABIC.search(text) and not any(lang or tag in ('script', 'style', 'title', 'textarea') for tag, lang in self.open):
            self.found.append(text)


def bare(page):
    r = Reader()
    r.feed(page)
    return r.found


class Marks(unittest.TestCase):

    def test_the_language_and_direction_of_each_text(self):
        for tag, way, text, wanted in CASES:
            self.assertEqual(arabic.mark('<%s%s>%s</%s>' % (tag, ' dir="%s"' % way if way else '', h(text), tag)), wanted)

    def test_only_words_on_the_page_are_touched(self):
        for page in ('<script>var a="%s";</script>' % NAME, '<title>%s</title>' % NAME, '<textarea>%s</textarea>' % NAME, '<svg><text>%s</text></svg>' % NAME,
                     '<input value="%s">' % NAME, '<option>Synthetic %s</option>' % NAME, '<p>Synthetic</p>'):
            self.assertEqual(arabic.mark(page), page)
        self.assertEqual(arabic.mark('<label><input type="checkbox"> %s</label>' % PLACE), '<label><input type="checkbox"> <bdi%s>%s</bdi></label>' % (AR, PLACE))
        self.assertEqual(arabic.mark('<a><svg><path d="M2"/></svg>%s</a>' % PLACE), '<a><svg><path d="M2"/></svg><bdi%s>%s</bdi></a>' % (AR, PLACE))
        self.assertEqual(arabic.mark('<option value="x">%s</option>' % PLACE), '<option value="x"%s>%s</option>' % (AR, PLACE))

    def test_any_arabic_on_a_built_page_has_its_language(self):
        self.assertEqual(bare('<p>Synthetic %s</p>' % PLACE), ['Synthetic ' + PLACE])
        self.assertEqual(bare(arabic.mark('<div><p>Synthetic %s</p><br><p>%s</p></div>' % (PLACE, NAME))), [])
        with open(os.path.join(REPO, '.altiora-build.json'), encoding='utf-8') as f:
            pages = [x for x in json.load(f)['files'] if x.endswith('.html') and x != 'index.html' and x.split('/')[0] not in ('ar', 'ur')]
        self.assertGreater(len(pages), 150)
        for rel in pages:
            with open(os.path.join(REPO, rel), encoding='utf-8') as f:
                self.assertEqual(bare(f.read()), [], rel)

    def test_a_number_in_a_route_always_reads_left_to_right(self):
        for kind, value in (('phone', '+974 5550 0100'), ('phone', '٠١٢٣ ٤٥٦ ٧٨٩٠'), ('text', '999'), ('sign_language', '992')):
            self.assertIn('<bdo dir="ltr">%s</bdo>' % value, P.route_html({'type': kind, 'value': value}))
        for kind, value in (('in_person', '17 ' + PLACE), ('email', 'x@example.org'), ('web', 'https://example.org/')):
            self.assertNotIn('<bdo', P.route_html({'type': kind, 'value': value}))


@unittest.skipIf(missing(), missing())
class EveryInnerPage(unittest.TestCase):

    def test_right_to_left_and_as_built(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        tc.no_deadline_has_passed()
        listing = load(tc.path('opportunities', 'yale-young-global-scholars-2027.json'))
        listing.update(id='synthetic-arabic', title=TITLE, summary=WORDS, commitment=WORDS, accessibility=PLACE, interests=['science'])
        listing['provider']['name'] = PLACE
        for part in ('audience', 'residence', 'nationality', 'funding', 'dates'):
            listing[part]['notes'] = WORDS
        listing['evidence'][0]['quote'] = WORDS
        save(tc.path('opportunities', 'synthetic-arabic.json'), listing)
        service = load(tc.path('help', 'qa-national-mental-health-helpline.json'))
        service.update(id='synthetic-arabic', name=TITLE, provider=PLACE, service_area=PLACE, what_it_offers=WORDS, eligibility=PLACE, audience=PLACE, hours=WORDS, evidence=WORDS + ' ٠١٢٣ ٤٥٦ ٧٨٩٠',
                       contact_routes=[{'type': 'phone', 'value': '+974 5550 0100', 'note': WORDS}, {'type': 'phone', 'value': '٠١٢٣ ٤٥٦ ٧٨٩٠'}, {'type': 'in_person', 'value': '17 ' + PLACE}])
        save(tc.path('help', 'synthetic-arabic.json'), service)
        focus = [{'programme': 'health/global-health-literacy', 'interest': WORDS}]
        for i, (name, words) in enumerate(((NAME, WORDS), ('Synthetic Sam', 'I like القاهرة and maths.'), ('Synthetic عضو', PERSIAN))):
            save(tc.path('members', 'synthetic-%d.json' % i), {'id': 'synthetic-%d' % i, 'status': 'published', 'name': name, 'statement': words, 'bio': words + '\n' + words,
                                                              'activities': [words, 'Synthetic activity'], 'focus': copy.deepcopy(focus), 'email_shown': True})
        p = tc.build('--preview', env={'ALTIORA_ENABLE': ','.join(OFF)})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertNotIn('synthetic', p.stdout + p.stderr)
        with open(os.path.join(tc.out, '.altiora-build.json'), encoding='utf-8') as f:
            pages = ['/' + x[:-10] for x in json.load(f)['files'] if x.endswith('/index.html') and x.split('/')[0] not in LANGUAGES and not re.match(r'account/(editor|admin|inbox|listings/edit)/', x)] + ['/404.html']
        self.assertGreater(len(pages), 38)
        httpd = serve(tc.out)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        drive(self, 'right_to_left.js', base='http://127.0.0.1:%d' % httpd.server_port, pages=pages, name=NAME, title=TITLE,
              shoot={'/team/': 'team', '/start/': 'start', '/opportunities/': 'finder', '/opportunities/synthetic-arabic/': 'listing', '/help/': 'help',
                     '/programmes/global-health-literacy/': 'programme', '/about/': 'about', '/account/setup/': 'setup'},
              cases=[(arabic.mark('<%s%s>%s</%s>' % (tag, ' dir="%s"' % way if way else '', h(text), tag)), tag, way, text) for tag, way, text, _ in CASES if tag != 'td'])


class SignedIn(TC.People, BrowserArea):

    @classmethod
    def setUpClass(cls):
        with mock.patch.object(TA, 'ENABLE', ','.join([TA.ENABLE] + OFF)):
            super().setUpClass()
        env = mock.patch.dict(os.environ, {'ALTIORA_ENABLE': ','.join(OFF)})
        env.start()
        cls.addClassCleanup(env.stop)

    def desks(self):
        self.db('delete from altiora_listing_history')
        self.db('delete from altiora_listings')
        self.db('delete from altiora_notifications')
        st = self.app.store
        words = {'name': NAME, 'statement': WORDS, 'bio': WORDS + '\n' + PERSIAN, 'activities': [WORDS, 'Synthetic activity']}
        self.card('pat', **dict(words, status='published', consent_recorded_on=TODAY, focus=[{'programme': 'health/global-health-literacy', 'interest': WORDS}]))
        pat = self.make('pat')
        st.add_submission('member-profile', dict(words, statement=WORDS + ' ' + PLACE, consent=True), {}, member_id='pat', part='words')
        self.card('quinn', **dict(words, name=NAME + ' الثانية', status='published', consent_recorded_on=TODAY, focus=[]))
        st.add_submission('member-profile', dict(words, name=NAME + ' الثانية', consent=True), {}, member_id='quinn', part='words')
        st.add_pending_members([(NAME + ' ' + PLACE, []), (PLACE, [])], 'sheet.csv', 'account:ada')
        listing = _listing('synthetic-arabic', title=TITLE, summary=WORDS, commitment=WORDS, status='review')
        listing['provider']['name'] = PLACE
        listing['evidence'][0]['quote'] = WORDS
        st.put_listing('synthetic-arabic', listing, 'member', 'account:pat', 'account:pat')
        st.put_listing('synthetic-live', dict(listing, id='synthetic-live', title=TITLE + ' الثاني', status='published'), 'member', 'account:pat', 'account:pat')
        for n, status in (('الثالث', 'published'), ('الرابع', 'review'), ('الخامس', 'archived'), ('السادس', 'archived'), ('السابع', 'published')):
            lid = 'synthetic-' + str(len(st.listings()))
            st.put_listing(lid, dict(listing, id=lid, title=TITLE + ' ' + n, status=status), 'member', 'account:pat', 'account:pat')
        hidden = ['synthetic-live'] + [r['id'] for r in st.listings() if r['record']['title'].endswith('السابع')]
        for lid in hidden:
            self.assertEqual(self.post('/api/editor/listings/%s/hide' % lid, {'reason': WORDS})[0], 200)
        for kind in ('profile_approved', 'profile_rejected'):
            st.notify('pat', kind, note=WORDS)
            st.notify('pat', 'contact_request', ref=str(st.add_contact('pat', NAME + ' ' + kind[8:], 'someone@example.org', WORDS, 'delivered', 'x')))
            st.add_submission('member-profile', dict(words, name=NAME + ' ' + kind[8:], consent=True), {})
        admin = {'who': 'ada', 'at': '/account/admin/', 'ready': '#roster tbody tr'}
        queue = {'who': 'ada', 'at': '/account/editor/', 'ready': '#queue:not([hidden]) [data-submission]'}
        return dict(sessions={'ada': self.admin, 'pat': pat}, desks=[
            {'name': 'account', 'who': 'pat', 'at': '/account/', 'ready': '#me:not([hidden])'},
            {'name': 'listings', 'who': 'pat', 'at': '/account/listings/', 'ready': '#mine .listing-row', 'shot': '#mine'},
            {'name': 'edit', 'who': 'ada', 'at': '/account/listings/edit/#synthetic-arabic', 'ready': '#view [data-part]', 'press': ['[data-edit="title"]']},
            {'name': 'inbox', 'who': 'pat', 'at': '/account/inbox/', 'ready': '#inbox:not([hidden])'},
            dict(queue, name='queue', shot='#queue'), dict(queue, name='card', pick=['#e-member', 'pat'], press=['button:text-is("Open the card")'], shot='#card-desk'),
            dict(admin, name='admin', shot='#roster'), dict(admin, name='person', press=['[aria-label^="Account of"]'], shot='#account-desk')])

    def test_right_to_left_and_as_built(self):
        self.drive('right_to_left.js', **self.desks())


if __name__ == '__main__':
    unittest.main()
