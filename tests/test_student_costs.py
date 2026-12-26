"""What a listing costs a student: the cost line, what "free" means, and the student-costs module (visa or passport costs, required
tests, documents, device and data needs, how payment is taken). The browser parts need Playwright and axe (ALTIORA_AXE), the editor
and the member's form also PostgreSQL (ALTIORA_TEST_DATABASE_URL). Every listing with a changed cost is a copy that exists only here."""
import base64
import datetime
import glob
import json
import os
import re
import unittest
from unittest import mock

import tests.test_admin_area as TA
from altiora import importer as M
from altiora import pages as P
from altiora import records as R
from altiora import safety as S
from altiora.util import load_json
from tests.browser_kit import BrowserArea, drive, missing
from tests.helpers import REPO, TempContent, load, save
from tests.test_deadlines_browser import serve
from tests.test_members import _listing, _skip_inherited

DAY = datetime.date.today()
FILES = {os.path.basename(p)[:-5]: p for p in glob.glob(os.path.join(REPO, 'content', 'opportunities', '[a-z]*.json'))}
CMAP = {c['code']: c for c in load_json(os.path.join(REPO, 'content', 'countries.json'))['countries']}
MORE = ('visa', 'tests', 'documents', 'device')
LINES = {
    'yale-young-global-scholars-2027': 'Application fee: USD 100 (waiver if you qualify); tuition or fees: USD 7,500; you pay for travel; other costs not stated',
    'international-youth-math-challenge': 'Free to apply; tuition or fees: EUR 13; other costs not stated',
    'georgetown-qatar-pre-college-summer': 'You pay for tuition or fees; other costs not stated',
    'hbku-graduate-scholarships': 'You pay for housing; other costs not stated',
    'john-locke-global-essay-prize': 'Free to apply; you pay for some extra costs',
    'translators-without-borders-volunteer': 'You pay for equipment or materials; other costs not stated',
    'un-secretariat-internship': 'You pay for travel, housing and some extra costs; other costs not stated',
    'yes-program-egypt': 'You pay for some extra costs; other costs not stated',
    'breakthrough-junior-challenge': 'Free to apply; other costs not stated',
    'harvard-cs50x': 'Free to apply; other costs not stated',
    'fulbright-egypt-masters': 'Costs not fully stated', 'gates-cambridge-scholarship': 'Costs not fully stated',
    'turkiye-burslari-scholarships': 'Costs not fully stated', 'un-volunteers-online-volunteering': 'Costs not fully stated'}


def course(lid='free-course', title='Synthetic free course', more=None, **kw):
    r = load(FILES['harvard-cs50x'])
    r.update(id=lid, title=title, **kw)
    r['costs'] = dict({k: {'status': 'none', 'notes': ''} for k in R.COST_KEYS}, **(more or {}))
    return r


NOTHING = {k: {'status': 'none', 'notes': ''} for k in MORE}
A_TEST = dict(NOTHING, tests={'status': 'required', 'amount': 250, 'currency': 'USD', 'notes': 'A synthetic English test.'})


def derived(r, more=False):
    return R.derive(r, DAY, None, more)


def line(r, more=False):
    return P.cost_line(dict(r, derived=derived(r, more)))


class Records(unittest.TestCase):

    def test_the_cost_line_names_what_a_student_must_pay(self):
        self.assertEqual({lid: line(load(FILES[lid])) for lid in LINES if lid in FILES}, {lid: said for lid, said in LINES.items() if lid in FILES})

    def test_the_cost_line_reads_well_whatever_is_stated(self):
        paid = lambda **kw: course(more={k: dict({'status': 'required', 'notes': ''}, **v) for k, v in kw.items()})
        for record, more, said in (
                (course(), False, 'Free: no costs to apply or take part'), (course(more=NOTHING), True, 'Free: no costs to apply or take part'),
                (course(), True, 'Free to apply; other costs not stated'), (course(more=A_TEST), True, 'Free to apply; required tests: USD 250'),
                (course(more=A_TEST), False, 'Free to apply'), (paid(travel={}), False, 'Free to apply; you pay for travel'),
                (paid(application={}, visa={}, tests={}, documents={}, device={}), True,
                 'Application fee; you pay for visa or passport costs, required tests, documents and a device or data'),
                (course(more={k: {'status': 'covered'} for k in R.COST_KEYS}), False, 'Covered by the programme')):
            self.assertEqual(line(record, more), said)

    def test_free_means_no_required_cost(self):
        self.assertTrue(derived(course())['no_required_spending'])
        self.assertFalse(derived(course(), True)['no_required_spending'], 'four costs are not stated, so it is not free')
        for k in MORE:
            left_out = {x: v for x, v in NOTHING.items() if x != k}
            for given, why in ((left_out, 'nobody filled it in'), (dict(NOTHING, **{k: {'status': 'unknown'}}), 'the page does not say'),
                               (dict(NOTHING, **{k: {'status': 'required'}}), 'it is needed')):
                self.assertFalse(derived(course(more=given), True)['no_required_spending'], (k, why))
            self.assertFalse(derived(course(more={k: {'status': 'required'}}))['no_required_spending'], (k, 'needed, with the switch off'))
        self.assertTrue(derived(course(more=NOTHING), True)['no_required_spending'])
        self.assertNotIn('Free', ' '.join(R.TYPE_LABEL.values()))

    def test_the_new_costs_may_be_left_out_and_a_wrong_answer_is_named(self):
        self.assertEqual(R.validate_opportunity(course(), CMAP), [])
        self.assertEqual(R.validate_opportunity(course(more=A_TEST, payment='Card or bank transfer'), CMAP), [])
        for k in MORE:
            found = R.validate_opportunity(course(more={k: {'status': 'maybe'}}), CMAP)
            self.assertEqual([M.plain(p) for p in found], [R.COST_LABEL[k] + ': choose an answer.'])
        self.assertEqual(R.validate_opportunity(course(more={'visa': 'none'}, payment=5), CMAP), ['costs.visa must be a group of fields', 'payment must be text'])

    def test_no_problem_a_member_reads_names_a_field_in_code(self):
        empty = {}
        wrong = {'id': 'mine', 'status': 'published', 'title': 'x', 'type': 'y', 'audience': {'age_min': 3, 'age_max': 500}, 'residence': {'mode': 'q'},
                 'nationality': {'mode': 'list'}, 'format': 'z', 'dates': {'opens': 'x', 'starts': 'y', 'ends': 'z', 'deadline': {'date': '1', 'time': '9', 'tz': ''}},
                 'costs': {k: {'status': 'maybe'} for k in R.COST_KEYS + R.MORE_COSTS}, 'funding': {'type': 'x', 'paid_as': 'y'}, 'location': {'countries': ['ZZ']}}
        for record in (empty, wrong):
            for p in R.validate_opportunity(record, CMAP):
                if not p.startswith('status must'):
                    self.assertNotRegex(M.plain(p), r'(?i)\b(costs|audience|residence|nationality|funding|fee_waiver|dates|checks|location)[._]\w', p)

    def test_the_new_words_go_through_the_screen(self):
        self.assertEqual(S.listing_flags(_listing('clean', payment='Card or bank transfer')), S.listing_flags(_listing('clean')))
        self.assertTrue([x for x in S.listing_flags(_listing('odd', payment='Send it on WhatsApp')) if x.startswith('payment ')])
        self.assertTrue([x for x in S.listing_flags(course(more={'visa': {'status': 'required', 'notes': 'Ask me on Telegram'}})) if x.startswith('visa cost notes ')])

    def test_the_shape_knows_every_cost(self):
        from altiora import shapes
        self.assertEqual(list(shapes.OPPORTUNITY['costs']), R.COST_KEYS + R.MORE_COSTS)


class Built(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        cls.addClassCleanup(cls.tc.cleanup)
        for r in (course(more=NOTHING), course('course-with-a-test', 'Synthetic course with a test', A_TEST, payment='Card only')):
            save(cls.tc.path('opportunities', r['id'] + '.json'), r)

    def build(self, on):
        p = self.tc.build('--preview', env={'ALTIORA_ENABLE': 'student-costs' if on else ''})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        return self.tc.read_all()

    @staticmethod
    def rows(page):
        table = re.search(r'What it costs</h2>.*?</table>', page, re.S).group(0)
        return {k: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', v)).strip() for k, v in re.findall(r'<th scope="row">([^<]*)</th><td>(.*?)</td>', table, re.S)}

    def test_every_listing_builds_with_the_switch_on_and_off(self):
        labels = [R.COST_LABEL[k] for k in MORE] + [R.PAYMENT_LABEL]
        for on in (False, True):
            files = self.build(on)
            for lid in list(FILES) + ['free-course', 'course-with-a-test']:
                rows = self.rows(files['opportunities/%s/index.html' % lid])
                self.assertEqual([x for x in labels if x in rows], labels if on else [], lid)
                if on and lid in FILES:
                    self.assertEqual({rows[x] for x in labels}, {'Not stated'}, lid)
            self.assertNotIn('Free course', ''.join(v for k, v in files.items() if k.endswith('.html')))

    def test_a_required_test_shows_and_ends_no_costs(self):
        files = self.build(True)
        costly, free = (files['opportunities/%s/index.html' % x] for x in ('course-with-a-test', 'free-course'))
        self.assertEqual((self.rows(costly)['Required tests'], self.rows(costly)['How payment is taken']), ('Needed: USD 250 A synthetic English test.', 'Card only'))
        self.assertEqual((self.rows(free)['Required tests'], self.rows(free)['How payment is taken']), ('None', 'Nothing to pay'))
        badge = lambda page: re.findall(r'<span class="badge ok">([^<]*)</span>', re.search(r'<div class="opp-top".*?</div>', page, re.S).group(0))
        self.assertIn('No costs', badge(free))
        self.assertNotIn('No costs', badge(costly))
        data = json.loads(re.search(r'id="page-data">(.*?)</script>', files['start/index.html'], re.S).group(1))
        self.assertEqual({x['url'].split('/')[1]: x['costs'] for x in data['index'] if x['type'] == 'opportunity' and 'free' in x['costs']}, {'free-course': ['free', 'noappfee']})


@unittest.skipIf(missing(), missing())
class InTheBrowser(Built):
    test_every_listing_builds_with_the_switch_on_and_off = test_a_required_test_shows_and_ends_no_costs = None

    def test_free_finds_only_what_costs_nothing(self):
        self.build(True)
        httpd = serve(self.tc.out)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        drive(self, 'student_costs.js', part='public', listings=len(FILES) + 2, base='http://127.0.0.1:%d' % httpd.server_port)


class Desk:

    def setUp(self):
        super().setUp()
        for table in ('altiora_listing_history', 'altiora_listings', 'altiora_listing_drafts', 'altiora_events'):
            self.db('delete from ' + table)

    def put(self, lid, **kw):
        rec = _listing(lid, title='Costs %s' % lid, status='published', **kw)
        rec['checks'] = dict(rec['checks'], human_checked_on=DAY.isoformat(), human_checked_by='kole', next_check_by=(DAY + datetime.timedelta(days=60)).isoformat())
        self.app.store.put_listing(lid, rec, 'member', 'account:kole', 'added')

    def saved(self, lid):
        return self.app.store.get_listing(lid)['record']


@_skip_inherited
class SwitchedOff(Desk, BrowserArea):

    def test_an_editor_can_fill_them_in_before_visitors_see_them(self):
        editor = self.make('sophia', 'editor')
        for width in (390, 1440):
            lid = 'before-%d' % width
            self.put(lid)
            self.drive('student_costs.js', part='before', width=width, editor=editor, id=lid)
            rec = self.saved(lid)
            self.assertEqual((rec['costs']['tests'], rec['payment'], [k for k in MORE if k in rec['costs']]),
                             ({'status': 'required', 'amount': 250}, 'Card only', ['tests']))

    def test_a_sheet_can_hold_them(self):
        admin = self.make('simon', 'admin')
        rows = [TA.opp_row(**{'Kind': 'Free course', 'Visa or passport costs': 'Must pay', 'Required tests': 'needed', 'Documents': 'None needed',
                              'How payment is taken': 'Card only'}), TA.opp_row(Title='Synthetic plain course', Kind='Course')]
        headers = list(dict.fromkeys(h for r in rows for h in r))
        st, j, _ = self.call('POST', '/api/manage/input/preview', {'kind': 'opportunities', 'filename': 'costs.csv', 'data': base64.b64encode(
            TA.csv_bytes(rows, headers)).decode()}, session=admin)
        self.assertEqual((st, [r['problems'] for r in j['preview']]), (200, [[], []]), j)
        body = dict({k: j[k] for k in ('kind', 'source', 'file_kind', 'headers', 'rows', 'notes', 'mapping')}, include=[r['row'] for r in j['preview']])
        self.assertEqual(self.call('POST', '/api/manage/input/import', body, session=admin)[0], 200)
        first, second = (self.saved(r['id']) for r in j['preview'])
        self.assertEqual(first['type'], 'course')
        self.assertEqual(({k: first['costs'][k]['status'] for k in MORE if k in first['costs']}, first['payment']),
                         ({'visa': 'required', 'tests': 'required', 'documents': 'none'}, 'Card only'))
        self.assertEqual([k for k in MORE if k in second['costs']] + [k for k in second if k == 'payment'], [])


@_skip_inherited
class SwitchedOn(Desk, BrowserArea):

    @classmethod
    def setUpClass(cls):
        with mock.patch.object(TA, 'ENABLE', TA.ENABLE + ',student-costs'):
            super().setUpClass()
        env = mock.patch.dict(os.environ, {'ALTIORA_ENABLE': 'student-costs'})
        env.start()
        cls.addClassCleanup(env.stop)

    def test_they_are_edited_where_they_stand_and_a_member_can_add_them(self):
        editor = self.make('sophia', 'editor')
        for width in (390, 1440):
            lid, member = 'after-%d' % width, self.make('victoria')
            self.put(lid, costs=dict(_listing('x')['costs'], **NOTHING))
            self.drive('student_costs.js', part='after', width=width, editor=editor, member=member, id=lid)
            rec = self.saved(lid)
            self.assertEqual((rec['costs']['visa'], rec['payment']), ({'status': 'required', 'notes': 'A synthetic visa.', 'amount': 160, 'currency': 'USD'}, 'Bank transfer'))
            added = self.app.store.drafts('victoria')[0]['record']
            self.assertEqual(({k: added['costs'][k]['status'] for k in MORE}, added['payment']),
                             ({'visa': 'unknown', 'tests': 'required', 'documents': 'unknown', 'device': 'unknown'}, 'Card only'))


if __name__ == '__main__':
    unittest.main()
