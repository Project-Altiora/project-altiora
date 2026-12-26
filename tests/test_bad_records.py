import collections
import contextlib
import copy
import html
import html.parser
import io
import json
import os
import re
import resource
import signal
import socket
import subprocess
import sys
import time
import unittest
import urllib.error
import urllib.request
import zipfile

import tests.test_admin_area as TA
import tests.test_server as T
from tests.helpers import REPO, TempContent, load, save
from tests.test_members import _listing, _skip_inherited
from tests.test_rebuild import Failing, approved
from altiora import records as R, safety as S

ROUTES = ['scholarship', 'help', 'team', 'volunteer', 'internship', 'start', 'programme', 'opportunities', 'about',
          'contact', 'privacy', 'account', 'assets', 'home', 'index']
RESERVED = ['mine', 'queue', 'preview']
COUNTRIES = {c['code']: c for c in load(os.path.join(REPO, 'content', 'countries.json'))['countries']}

BAD = [
    ('interests', [1]), ('interests', 'science'), ('languages', 'English'), ('languages', [None]), ('title', 5), ('title', ['x']),
    ('summary', {'a': 1}), ('provider', 'Harvard'), ('provider', {'name': 7}), ('provider', {'name': 'A', 'url': 3}),
    ('audience', [16]), ('audience', {'age_min': True}), ('audience', {'age_min': 12.5}), ('audience', {'stages': 'all'}),
    ('residence', 'any'), ('residence', {'mode': 'list', 'countries': 'EG'}), ('residence', {'mode': 'list', 'countries': [['EG']]}),
    ('nationality', 1), ('location', ['EG']), ('location', {'countries': [{'code': 'EG'}]}), ('location', {'city': 4}),
    ('dates', 'soon'), ('dates', {'rolling': 'yes'}), ('dates', {'opens': 20270101}), ('dates', {'deadline': '2027-01-01'}),
    ('dates', {'deadline': {'date': '2027-01-01', 'time': '25:99', 'tz': 'Europe/London'}}),
    ('dates', {'deadline': {'date': '2027-01-01', 'time': 23, 'tz': 'Europe/London'}}),
    ('dates', {'deadline': {'date': '2027-01-01', 'time': '23:59\n', 'tz': 'Europe/London'}}),
    ('dates', {'deadline': {'date': '9999-12-31', 'time': '23:59', 'tz': 'America/New_York'}}),
    ('dates', {'deadline': {'date': '2027-01-01', 'time': '23:59', 'tz': 5}}), ('costs', []), ('costs', {'application': 'none'}),
    ('funding', 'full'), ('funding', {'type': 'full', 'covers': 'travel'}), ('funding', {'type': 'full', 'covers': [3]}),
    ('funding', {'type': 'full', 'paid_as': ['direct']}), ('fee_waiver', 'yes'), ('evidence', 'a quote'), ('evidence', ['a quote']),
    ('evidence', [{'fact': 4, 'quote': 'x', 'url': 'https://example.org/'}]), ('checks', 'done'), ('checks', {'research_checked_on': 5}),
    ('commitment', 9), ('accessibility', ['ramp']), ('volunteer', 'yes'), ('volunteer', {'tasks': ['a']}), ('editor_notes', 5),
    ('apply_url', 'https://example.org:99999/'), ('source_url', 'https://exa[mple.org/x'), ('apply_url', 'https://exa\u2100mple.org/'),
    ('provider', {'name': 'A', 'url': 'https://a.b.c]/'}), ('apply_url', 'https://example.org/\n'),
    ('summary', 'a\x00b'), ('summary', '\ud800'), ('format', ['online']), ('type', {'a': 1}), ('apply_url', ['https://example.org/']),
]
UNREADABLE = ['https://example.org:99999/', 'https://example.org:abc/', 'https://[::1', 'https://exa[mple.org/x', 'https://a.b.c]/', 'https://exa\u2100mple.org/']

WORDS = ['Read <!-- this --> now', 'One </script><script>alert(1)</script> two', '<7>', '</0> and <3/>', 'a \\1 \\g<0> \\u003c b', '{{name}} {} {0} {1}',
         '100% %s %(id)s', '&amp; &lt; &#x27;', 'ages <18 and > 12', '<!--LANGS:bar-->', '" dir="auto" onload="alert(1)', '<textarea name="x">', '*a* **b** [x](about/)']

RAW = ['"a\\u0000b"', '"a\\ud800b"', '{"\\u0000": 1}', '{"0": [1]}', 'NaN', '1e400', '9' * 5000, '[' * 100000 + ']' * 100000]
PLACES = {
    '/api/account/sign-in': 'username password code', '/api/account/setup': 'password', '/api/account/password': 'current new', '/api/account/two-step/confirm': 'code',
    '/api/account/two-step/off': 'password', '/api/account/profile': 'values mark', '/api/account/photo': 'full small', '/api/forms/member-profile': 'answers values',
    '/api/listings': 'record accept_flags', '/api/listings/preview': 'record', '/api/listings/odd-one': 'record version', '/api/drafts': 'address',
    '/api/editor/profiles/victoria/edit': 'values mark waiting', '/api/editor/profiles/victoria/hide': 'field', '/api/editor/profiles/victoria/restore': 'history_id',
    '/api/editor/listings/odd-one/restore': 'history_id version', '/api/editor/listings/odd-one/archive': 'confirm', '/api/editor/listings/odd-one/hide': 'reason',
    '/api/editor/listings/archive-closed': 'listings', '/api/manage/members': 'name username role programmes', '/api/manage/members/username': 'name',
    '/api/manage/accounts': 'member_id role', '/api/manage/accounts/everyone': 'members', '/api/manage/accounts/victoria/role': 'role seen',
    '/api/manage/accounts/victoria/suspend': 'reason', '/api/manage/cards/victoria/programmes': 'focus', '/api/manage/log': 'kind person from before',
    '/api/manage/pending/approve': 'rows', '/api/manage/team': 'shown left_out', '/api/manage/input/preview': 'kind filename data',
    '/api/manage/input/check': 'kind mapping source headers rows notes', '/api/manage/input/import': 'kind include source headers rows notes seen'}


def seconds():
    used = resource.getrusage(resource.RUSAGE_CHILDREN)
    return used.ru_utime + used.ru_stime


class Active(html.parser.HTMLParser):

    def __init__(self, page):
        super().__init__()
        self.found = collections.Counter()
        self.feed(page)

    def handle_starttag(self, tag, attrs):
        self.found.update([tag] if tag in ('script', 'style', 'textarea', 'iframe', 'object', 'form') else [])
        self.found.update(k for k, _ in attrs if k.startswith('on'))


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def repacked(data, name, old, new):
    out = io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(data)) as a, zipfile.ZipFile(out, 'w') as b:
        for item in a.namelist():
            part = a.read(item)
            assert item != name or old in part, (name, old)
            b.writestr(item, part.replace(old, new) if item == name else part)
    return out.getvalue()


def spoiled(field, value, lid='spoiled'):
    return dict(_listing(lid), **{field: copy.deepcopy(value)})


class EveryFieldIsChecked(unittest.TestCase):

    def test_a_badly_shaped_value_is_named_and_never_raised(self):
        for field, value in BAD:
            with self.subTest(field=field, value=repr(value)[:60]):
                problems = R.validate_opportunity(spoiled(field, value), COUNTRIES)
                self.assertTrue(any(p.startswith(field) for p in problems), problems)

    def test_an_address_nobody_can_open_is_refused_never_raised(self):
        for url in UNREADABLE:
            with self.subTest(url=url):
                self.assertFalse(R.is_url(url))
                self.assertEqual(S.link_kind(url), (None, 'That link cannot be used.'))
                self.assertEqual(S.clean_profile({'contact': {'links': [{'url': url}]}})[1]['links'], 'That link cannot be used.')
        self.assertTrue(R.is_url('https://example.org:8443/x?a=[b]#c'))

    def test_every_listing_file_still_passes(self):
        folder = os.path.join(REPO, 'content', 'opportunities')
        for rec in R.load_dir(folder):
            self.assertEqual(R.validate_opportunity(rec, COUNTRIES), [], rec['_file'])
            clean, problems = R.typed(rec, R.OPPORTUNITY)
            self.assertEqual((clean, problems), (rec, []))

    def test_a_text_that_is_too_long_is_refused_without_being_searched(self):
        text = 'x' * 60000
        before = time.process_time()
        errors = S.clean_profile({'name': text, 'statement': text, 'bio': text, 'activities': [text] * 8})[1]
        self.assertEqual(sorted(errors), ['activities', 'bio', 'name', 'statement'])
        self.assertLess(time.process_time() - before, 3)

    def test_something_that_is_not_a_record(self):
        for value in (None, [], 'text', 4):
            self.assertEqual(R.validate_opportunity(value, COUNTRIES), ['the listing must be a group of fields'])
            self.assertEqual(R.validate_help(value, COUNTRIES), ['the service must be a group of fields'])

    def test_a_help_record_with_bad_values(self):
        good = load(os.path.join(REPO, 'content', 'help', 'qa-emergency-999.json'))
        self.assertEqual(R.validate_help(good, COUNTRIES), [])
        for field, value in (('contact_routes', ['999']), ('contact_routes', '999'), ('languages', [4]), ('checks', 'x'), ('name', 5),
                             ('contact_routes', [{'type': 'phone', 'value': 999}]), ('need', ['emergency']), ('evidence', 3)):
            with self.subTest(field=field):
                self.assertTrue(any(p.startswith(field) for p in R.validate_help(dict(good, **{field: value}), COUNTRIES)))


class Building(unittest.TestCase):

    def setUp(self):
        self.tc = TempContent()

    def tearDown(self):
        self.tc.cleanup()

    def add(self, coll, name, rec):
        save(self.tc.path(coll, name + '.json'), rec)

    def test_ordinary_words_as_titles_and_ids_never_look_like_a_leak(self):
        for lid in ROUTES:
            self.add('opportunities', lid, dict(_listing(lid, status='review'), title=lid.capitalize()))
        p = self.tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertFalse(os.path.exists(os.path.join(self.tc.out, 'opportunities', 'help')))

    def test_a_live_listing_never_takes_over_another_page(self):
        self.assertEqual(self.tc.build().returncode, 0)
        before = {n: open(os.path.join(self.tc.out, n, 'index.html')).read() for n in ('help', 'team', 'about', 'privacy')}
        for lid in ROUTES:
            self.add('opportunities', lid, dict(approved(lid), title=lid.capitalize()))
        p = self.tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        for n, page in before.items():
            self.assertEqual(open(os.path.join(self.tc.out, n, 'index.html')).read(), page)
            self.assertTrue(os.path.exists(os.path.join(self.tc.out, 'opportunities', n, 'index.html')))

    def test_a_real_leak_is_still_caught_even_when_the_page_escapes_it(self):
        words = 'A waiting listing\'s own summary & words'
        self.add('opportunities', 'waiting-one', dict(_listing('waiting-one', status='review'), summary=words))
        self.assertEqual(self.tc.build().returncode, 0)
        from altiora import site
        ctx = site.load(self.tc.content, os.path.join(REPO, 'src'))
        page = os.path.join(self.tc.out, 'about', 'index.html')
        with open(page, encoding='utf-8') as f:
            text = f.read()
        for shown in ('<p>A waiting listing&#x27;s own <b>summary</b> &amp; words</p>', '<a href="../opportunities/waiting-one/">x</a>'):
            with open(page, 'w', encoding='utf-8') as f:
                f.write(text.replace('</main>', shown + '</main>'))
            found = site.check_output(ctx, self.tc.out, ['about/index.html'])
            self.assertTrue(any(p.startswith('opportunities/waiting-one.json') and 'about/index.html' in p for p in found), found)
            self.assertFalse(any('own summary' in p for p in found), found)

    def test_a_waiting_record_may_repeat_words_the_site_already_shows(self):
        shown = load(self.tc.path('site.json'))['disclaimer']
        self.add('members', 'repeats', {'id': 'repeats', 'name': 'Repeats', 'status': 'review', 'bio': shown})
        live = approved('live-one')
        self.add('opportunities', 'live-one', live)
        self.add('opportunities', 'copy-of-it', dict(_listing('copy-of-it', status='review'), summary=live['summary'], title=live['title']))
        p = self.tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)

    def test_no_words_in_a_record_can_stop_the_build_or_act_on_a_page(self):
        for i, words in enumerate(WORDS):
            rec = dict(approved('words-%d' % i), title=words, summary=words, commitment=words, accessibility=words, languages=[words], interests=[words],
                       provider={'name': words, 'url': 'https://example.org/'}, location={'countries': ['EG'], 'city': words, 'notes': words})
            for part in ('audience', 'residence', 'nationality', 'dates', 'funding', 'fee_waiver'):
                rec[part] = dict(rec.get(part) or {}, notes=words)
            rec['evidence'] = [{'fact': words, 'quote': words, 'url': 'https://example.org/page'}]
            self.add('opportunities', 'words-%d' % i, rec)
            self.add('members', 'member-%d' % i, {'id': 'member-%d' % i, 'status': 'published', 'name': words, 'statement': words, 'bio': words, 'activities': [words],
                                                  'consent_recorded_on': '2026-12-01', 'approved_on': '2026-12-01'})
        self.add('opportunities', 'plain-one', approved('plain-one', title='A title of ordinary words'))
        self.add('opportunities', 'waiting-one', dict(_listing('waiting-one', status='review'), title='A title of ordinary words'))
        p = self.tc.build()
        self.assertEqual(p.returncode, 0, (p.stdout + p.stderr)[-1500:])
        active = {}
        for folder, _, names in os.walk(self.tc.out):
            for name in names:
                if name.endswith('.html'):
                    rel = os.path.relpath(os.path.join(folder, name), self.tc.out)
                    with open(os.path.join(folder, name), encoding='utf-8') as f:
                        page = f.read()
                    for block in re.findall(r'<script type="application/json"[^>]*>(.*?)</script>', page, re.S):
                        json.loads(block)
                    active[rel] = Active(page).found
        for lang in ('', 'ru/', 'ar/'):
            for i, words in enumerate(WORDS):
                rel = '%sopportunities/words-%d/index.html' % (lang, i)
                self.assertEqual(active[rel], active['%sopportunities/plain-one/index.html' % lang], rel)
                with open(os.path.join(self.tc.out, rel), encoding='utf-8') as f:
                    self.assertIn(words, html.unescape(re.sub(r'</?(?:span|bdi|b|small|i)\b[^>]*>', '', f.read())), rel)

    def test_a_very_long_text_does_not_hold_up_the_build(self):
        self.add('opportunities', 'long-one', approved('long-one'))
        before = seconds()
        self.assertEqual(self.tc.build().returncode, 0)
        plain = seconds() - before
        for words in ('a, ', 'Ages 1 to ', '<', 'a' + ' ' * 200):
            with self.subTest(words=words[:12]):
                text = (words * 48000)[:48000]
                self.add('opportunities', 'long-one', dict(approved('long-one'), summary=text + 'z'))
                before = seconds()
                p = self.tc.build()
                self.assertEqual(p.returncode, 0, (p.stdout + p.stderr)[-1500:])
                self.assertLess(seconds() - before, plain + 12)

    def test_the_build_names_every_bad_record_and_can_leave_them_out(self):
        for i, (field, value) in enumerate(BAD):
            if value != '\ud800':
                self.add('opportunities', 'bad-%d' % i, spoiled(field, value, 'bad-%d' % i))
        self.add('opportunities', 'good-one', approved('good-one'))
        with open(self.tc.path('opportunities', 'not-json.json'), 'w') as f:
            f.write('{"id": ')
        save(self.tc.path('members', 'odd.json'), {'id': 'odd', 'name': ['x'], 'status': 'published', 'activities': 5})
        p = self.tc.build()
        self.assertEqual(p.returncode, 1)
        self.assertNotIn('Traceback', p.stderr)
        named = {x.split(': ')[1] for x in p.stdout.splitlines() if x.startswith('PROBLEM: ')}
        self.assertEqual(len(named), len(BAD) - 1 + 2, sorted(named))
        p = self.tc.build(*[a for n in sorted(named) for a in ('--without', n)])
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertTrue(os.path.exists(os.path.join(self.tc.out, 'opportunities', 'good-one', 'index.html')))


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the bad record tests')
@_skip_inherited
class OnTheServer(Failing, TA.RoleLimits.__bases__[0]):

    def setUp(self):
        super().setUp()
        self.db('delete from altiora_listing_drafts')
        self.db('delete from altiora_members')

    def put_raw(self, lid, rec, status='published'):
        self.db('insert into altiora_listings (id, record, status, origin, added_by) values (%s, %s::jsonb, %s, %s, %s)',
                (lid, json.dumps(rec), status, 'member', 'account:kole'))

    def test_saving_a_badly_shaped_value_is_refused_in_words_never_a_500(self):
        member = self.make('victoria')
        for field, value in BAD:
            with self.subTest(field=field, value=repr(value)[:60]):
                st, j, _ = self.call('POST', '/api/listings', {'record': spoiled(field, value)}, session=member)
                self.assertEqual(st, 422, j)
                self.assertTrue(j.get('problems') or j.get('error'))
        for record in ([], 'x', 4, None):
            self.assertEqual(self.call('POST', '/api/listings', {'record': record}, session=member)[0], 422)
        self.assertEqual(self.listings_count(), 0)

    def test_a_value_nobody_can_type_gets_an_answer_on_every_route(self):
        self.put_raw('odd-one', approved('odd-one'))
        self.app.rebuild = lambda anew=False: (True, 'Published.')
        self.addCleanup(self.app.__dict__.pop, 'rebuild')
        admin = self.make('simon', 'admin')
        self.make('victoria')
        signing_in = {'username': '"victoria"', 'password': '"wrong"'}
        whole = {'kind': '"members"', 'headers': '["Name"]', 'rows': '[["Sara"]]', 'mapping': '{"0": "name"}', 'include': '[2]', 'filename': '"a.csv"', 'data': '"TmFtZQpTYXJh"'}
        for path, keys in PLACES.items():
            for key in keys.split():
                for value in RAW:
                    with self.subTest(path=path, key=key, value=value[:14]):
                        given = dict(whole if '/input/' in path else signing_in if 'sign-in' in path else {}, **{key: value})
                        st, j, _ = self.call('POST', path, ('{%s}' % ', '.join('"%s": %s' % x for x in given.items())).encode(), session=admin)
                        self.assertIn(st, (200, 400, 401, 403, 404, 409, 422, 429), j)
        self.assertEqual(self.call('POST', '/api/manage/accounts/victoria/restore', {}, session=admin)[0], 200)

    def test_a_damaged_sheet_is_read_or_refused_in_words(self):
        admin = self.make('simon', 'admin')
        st, j, _ = TA.Input.preview(self, admin, b'Name\nLamar\x00 Te\x00st\n', kind='members')
        self.assertEqual((st, j['rows'], j['preview'][0]['ok']), (200, [['Lamar Test']], True), j)
        st, j, _ = self.call('POST', '/api/manage/input/import', TA.Input.body(self, j, [2]), session=admin)
        self.assertEqual((st, j.get('count')), (200, 1), j)
        for damaged in (b'\xff\xfeN\x00a', b'\xfe\xff\x00N\xd8', b'Name\n\xed\xa0\x80x\n', b'\x00' * 50):
            st, j, _ = TA.Input.preview(self, admin, damaged, kind='members')
            self.assertEqual(st, 422, (damaged, j))
        st, j, _ = TA.Input.preview(self, admin, b'Name\nLamar\n', kind='members')
        for broken in ('a\ud800b', 'a\x00b'):
            st, r, _ = self.call('POST', '/api/manage/input/check', dict(j, rows=[[broken]]), session=admin)
            self.assertEqual((st, r['rows']), (200, [['ab']]), r)
        whole = TA.xlsx_bytes([['Name'], ['Lamar']])
        for part, old, new in (('xl/worksheets/sheet1.xml', b'r="A2"', b'r="2A"'), ('xl/worksheets/sheet1.xml', b'r="A2"', b'r="A"'),
                               ('xl/worksheets/sheet1.xml', b'<row r="2">', b'<row r="two">'), ('xl/workbook.xml', b'<workbook', b'<?xml version="1.0" encoding="no-such"?><workbook')):
            with self.subTest(part=part, new=new[:20]):
                st, j, _ = TA.Input.preview(self, admin, repacked(whole, part, old, new), filename='list.xlsx', kind='members')
                self.assertEqual((st, 'could not be read' in j.get('error', '')), (422, True), j)

    def test_one_odd_cell_never_spoils_a_whole_sheet(self):
        admin = self.make('simon', 'admin')
        ages, urls = ('nan', 'inf', '-Infinity', '1e400', '9' * 400), UNREADABLE
        rows = [TA.opp_row(**{'Youngest age': '14'})] + [TA.opp_row(**{'Youngest age': a}) for a in ages] + [TA.opp_row(**{'The page you checked': u, 'Youngest age': ''}) for u in urls]
        headers = list(rows[0])
        for data, name in ((TA.csv_bytes(rows, headers), 'a.csv'), (TA.xlsx_bytes([headers] + [[r[k] for k in headers] for r in rows]), 'a.xlsx')):
            st, j, _ = TA.Input.preview(self, admin, data, filename=name)
            self.assertEqual((st, [r['ok'] for r in j['preview']]), (200, [True] + [False] * (len(ages) + len(urls))), j)
            told = [' '.join(r['problems']) for r in j['preview'][1:]]
            self.assertTrue(all('Youngest age: write a whole number' in x for x in told[:len(ages)]), told)
            self.assertTrue(all('The page you checked must be a full address' in x for x in told[len(ages):]), told)

    def test_a_password_nobody_can_type_does_not_tell_which_usernames_exist(self):
        self.make('victoria')
        answers = [self.call('POST', '/api/account/sign-in', b'{"username": "%s", "password": "a\\ud800b"}' % name)[:2] for name in (b'victoria', b'nobody-here')]
        self.assertEqual(answers[0][0], 401)
        self.assertEqual(answers[0], answers[1])

    def test_waiting_listings_with_ordinary_names_never_stop_a_rebuild(self):
        member = self.make('victoria')
        for lid in ROUTES:
            st, j, _ = self.call('POST', '/api/listings', {'record': dict(_listing(lid), title=lid.capitalize())}, session=member)
            self.assertEqual(st, 200, j)
        ok, _, log = self.rebuild()
        self.assertTrue(ok, log)
        for lid in RESERVED:
            st, j, _ = self.call('POST', '/api/listings', {'record': _listing(lid)}, session=member)
            self.assertEqual((st, j['listing']['id']), (200, lid + '-2'), j)

    def test_ordinary_names_through_the_input_button_never_stop_a_rebuild(self):
        editor = self.make('sophia', 'editor')
        rows = [TA.opp_row(Title=lid.capitalize(), **{'Where to apply': 'https://example.org/%d' % i, 'The page you checked': 'https://example.org/page-%d' % i})
                for i, lid in enumerate(ROUTES)]
        rows.append(TA.opp_row(Title='Mine'))
        st, j, _ = TA.Input.preview(self, editor, TA.csv_bytes(rows))
        self.assertEqual([r['ok'] for r in j['preview']], [True] * (len(ROUTES) + 1), j)
        self.assertEqual(j['preview'][-1]['id'], 'mine-2')
        asked = TA.Input.preview(self, editor, TA.csv_bytes([TA.opp_row(Title='Mine', Id='mine')]))[1]['preview'][0]
        self.assertIn('used by the site itself', ' '.join(asked['problems']))
        st, r, _ = self.call('POST', '/api/manage/input/import', TA.Input.body(self, j, list(range(2, 2 + len(ROUTES)))), session=editor)
        self.assertEqual((st, r.get('count')), (200, len(ROUTES)), r)
        ok, _, log = self.rebuild()
        self.assertTrue(ok, log)
        from altiora import api
        for field, value in BAD:
            got = api.import_ai(self.app, [spoiled(field, value)])
            self.assertEqual((got['saved'], list(got['refused'])), ([], ['spoiled' if field != 'id' else '0']), (field, value))

    def test_stored_bad_records_are_left_out_and_everything_else_is_built(self):
        self.put_raw('good-one', approved('good-one'))
        for i, (field, value) in enumerate(BAD):
            if not (isinstance(value, str) and ('\x00' in value or '\ud800' in value)):
                self.put_raw('bad-%d' % i, dict(approved('bad-%d' % i), **{field: value}))
        self.put_raw('bad-list', [1, 2])
        self.db("insert into altiora_members (id, record) values ('odd', %s::jsonb)", (json.dumps(
            {'id': 'odd', 'name': 'Odd', 'status': 'published', 'bio': 5, 'activities': 'x', 'contact': {'links': ['x'], 'email': 4}}),))
        ok, _, log = self.rebuild()
        self.assertTrue(ok, log)
        self.assertEqual(self.req('GET', '/opportunities/good-one/')[0], 200)
        self.assertEqual(self.req('GET', '/opportunities/bad-0/')[0], 404)
        admin = self.make('simon', 'admin')
        st, j, _ = self.call('GET', '/api/manage/site', session=admin)
        self.assertEqual((st, j['updating']), (200, True))
        self.assertIn('bad-0', ' '.join(x['record'] for x in j['left_out']))
        self.assertIn('interests', ' '.join(x['why'] for x in j['left_out']))

    def test_a_record_that_stops_the_build_without_a_name_is_found_and_left_out(self):
        from altiora import rebuild
        for lid in ('good-one', 'good-two', 'good-three', 'breaks-one', 'breaks-two', 'good-four'):
            self.put_raw(lid, approved(lid))
        self.db("insert into altiora_members (id, record) values ('odd', %s::jsonb)", (json.dumps(
            {'id': 'odd', 'name': 'Odd', 'status': 'published', 'statement': 'A synthetic statement.', 'consent_recorded_on': '2026-12-01', 'approved_on': '2026-12-01'}),))
        real, runs, breaks = rebuild.run_build, [], ['opportunities/breaks-one.json', 'opportunities/breaks-two.json', 'members/odd.json']

        def run(out, content, preview=False, without=()):
            runs.append(set(without))
            there = [n for n in breaks if n not in without and os.path.exists(os.path.join(content, n))]
            return ['IndexError: list index out of range'] if there else real(out, content, preview, without)
        rebuild.run_build = run
        self.addCleanup(setattr, rebuild, 'run_build', real)
        ok, message, log = self.rebuild()
        self.assertTrue(ok, log)
        shown = lambda: [n for n in ('good-one', 'good-two', 'good-three', 'good-four', 'breaks-one', 'breaks-two') if self.req('GET', '/opportunities/%s/' % n)[0] == 200]
        self.assertEqual(shown(), ['good-one', 'good-two', 'good-three', 'good-four'])
        self.assertIn('site build left out opportunities/breaks-one', log)
        admin, author = self.make('simon', 'admin'), self.make('kole')
        gone = self.call('GET', '/api/manage/site', session=admin)[1]['left_out']
        self.assertEqual(sorted(x['record'] for x in gone), ['members/odd', 'opportunities/breaks-one', 'opportunities/breaks-two'])
        self.assertTrue(all('IndexError' in x['why'] for x in gone), gone)
        told = self.call('GET', '/api/drafts', session=author)[1]['left_out']
        self.assertEqual(sorted(x['id'] for x in told), ['breaks-one', 'breaks-two'])
        self.assertNotIn('IndexError', json.dumps(told))
        self.assertLess(len(runs), 30)
        runs.clear()
        self.assertTrue(self.rebuild()[0])
        self.assertEqual(len(runs), 1)
        breaks.remove('opportunities/breaks-one.json')
        self.db("update altiora_listings set record = jsonb_set(record, '{title}', '\"A corrected title\"') where id = 'breaks-one'")
        self.assertTrue(self.rebuild()[0])
        self.assertEqual(shown(), ['good-one', 'good-two', 'good-three', 'good-four', 'breaks-one'])
        breaks.clear()
        self.assertEqual(self.call('POST', '/api/manage/site/rebuild', {}, session=admin)[1]['ok'], True)
        self.assertEqual(shown(), ['good-one', 'good-two', 'good-three', 'good-four', 'breaks-one', 'breaks-two'])
        self.assertEqual(self.call('GET', '/api/manage/site', session=admin)[1]['left_out'], [])

    def test_a_build_that_fails_only_once_blames_no_record(self):
        from altiora import rebuild
        self.put_raw('good-one', approved('good-one'))
        real, fails = rebuild.run_build, [['OSError: [Errno 5] Input/output error']]
        rebuild.run_build = lambda *a, **k: fails.pop() if fails else real(*a, **k)
        self.addCleanup(setattr, rebuild, 'run_build', real)
        ok, _, log = self.rebuild()
        self.assertTrue(ok, log)
        self.assertNotIn('left out', log)
        self.assertEqual(self.req('GET', '/opportunities/good-one/')[0], 200)

    def test_when_the_fault_is_not_in_a_record_nothing_is_left_out(self):
        self.put_raw('good-one', approved('good-one'))
        self.assertTrue(self.rebuild()[0])
        self.break_the_build()
        ok, _, log = self.rebuild()
        self.assertFalse(ok)
        self.assertNotIn('left out', log)
        self.assertEqual(self.req('GET', '/opportunities/good-one/')[0], 200)

    def test_every_page_that_lists_records_still_answers(self):
        self.put_raw('bad-list', [1, 2], 'review')
        for i, (field, value) in enumerate(BAD[:-6]):
            if not (isinstance(value, str) and ('\x00' in value or '\ud800' in value)):
                self.put_raw('bad-%d' % i, dict(_listing('bad-%d' % i), **{field: value}), 'review' if i % 2 else 'published')
        editor = self.make('sophia', 'editor')
        for path in ('/api/listings/mine', '/api/listings/queue', '/api/drafts', '/api/editor/queue', '/api/listings/bad-1'):
            st, j, _ = self.call('GET', path, session=editor)
            self.assertEqual(st, 200, (path, j))
        self.app.sweep_listings()

    def test_a_malformed_draft_opens_with_its_problems_named(self):
        member = self.make('victoria')
        account = self.db("select id from altiora_accounts where id = 'victoria'")[0][0]
        for field, value in BAD:
            if not (isinstance(value, str) and ('\x00' in value or '\ud800' in value)):
                self.db('insert into altiora_listing_drafts (account_id, record) values (%s, %s::jsonb)',
                        (account, json.dumps(spoiled(field, value))))
        self.db("insert into altiora_listing_drafts (account_id, record) values (%s, '[1]'::jsonb)", (account,))
        st, j, _ = self.call('GET', '/api/drafts', session=member)
        self.assertEqual(st, 200, j)
        self.assertTrue(all(any(d['problems'].values()) for d in j['drafts']))
        self.assertTrue(all(isinstance(d['record'], dict) and isinstance(d['record'].get('provider') or {}, dict) for d in j['drafts']))
        did = j['drafts'][0]['id']
        st, j, _ = self.call('POST', '/api/drafts/%s' % did, {'record': {'provider': 'text', 'title': 'x'}}, session=member)
        self.assertEqual(st, 422, j)
        self.assertIn('Provider', ' '.join(j['problems']))


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the cold start tests')
class ColdStart(unittest.TestCase):

    def setUp(self):
        self.schema = T.new_schema()
        self.tc = TempContent()
        self.site = os.path.join(self.tc.root, 'served')

    def tearDown(self):
        T.drop_schema(self.schema)
        self.tc.cleanup()

    def start(self, expect=200):
        port = free_port()
        joiner = '&' if '?' in T.TEST_DB else '?'
        env = dict(os.environ, PORT=str(port), HOST='127.0.0.1', ALTIORA_SITE_DIR=self.site,
                   DATABASE_URL='%s%soptions=-csearch_path%%3D%s' % (T.TEST_DB, joiner, self.schema))
        log = open(os.path.join(self.tc.root, 'log.txt'), 'a+')
        p = subprocess.Popen([sys.executable, '-W', 'ignore', '-m', 'altiora.server', '--railway', '--content', self.tc.content],
                             cwd=REPO, env=env, stdout=log, stderr=log)
        try:
            for _ in range(150):
                self.assertIsNone(p.poll(), open(log.name).read())
                with contextlib.suppress(OSError):
                    code = self.get(port, '/healthz')
                    if code == expect:
                        return self.get(port, '/'), self.get(port, '/opportunities/good-one/'), open(log.name).read()
                time.sleep(.1)
            self.fail(open(log.name).read())
        finally:
            if p.poll() is None:
                p.send_signal(signal.SIGTERM)
            p.wait(20)
            log.close()

    @staticmethod
    def get(port, path):
        try:
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open('http://127.0.0.1:%d%s' % (port, path), timeout=5) as r:
                return r.status
        except urllib.error.HTTPError as e:
            return e.code

    def fill(self, rows):
        import psycopg
        from altiora.pgstore import PgStore
        PgStore(T.TEST_DB, schema=self.schema)
        with psycopg.connect(T.TEST_DB, options='-c search_path=' + self.schema, autocommit=True) as c:
            for lid, rec, status in rows:
                c.execute('insert into altiora_listings (id, record, status, origin, added_by) values (%s, %s::jsonb, %s, %s, %s)',
                          (lid, json.dumps(rec), status, 'member', 'account:kole'))

    def test_the_server_starts_with_every_kind_of_bad_record_in_the_database(self):
        rows = [('good-one', approved('good-one'), 'published')]
        rows += [(lid, dict(_listing(lid, status='review'), title=lid.capitalize()), 'review') for lid in ROUTES]
        for i, (field, value) in enumerate(BAD):
            if not (isinstance(value, str) and ('\x00' in value or '\ud800' in value)):
                rows.append(('bad-%d' % i, dict(approved('bad-%d' % i), **{field: value}), 'published'))
        self.fill(rows)
        home, listing, log = self.start()
        self.assertEqual((home, listing), (200, 200), log)

    def test_when_nothing_can_be_built_the_committed_site_is_served_and_the_health_check_says_no(self):
        words = load(self.tc.path('home.json'))
        del words['letter']['title']
        save(self.tc.path('home.json'), words)
        self.fill([('good-one', approved('good-one'), 'published')])
        home, listing, log = self.start(expect=503)
        self.assertEqual((home, listing), (200, 404), log)
        self.assertIn('site build failed', log)

    def test_a_good_build_from_an_earlier_start_is_kept(self):
        self.fill([('good-one', approved('good-one'), 'published')])
        self.start()
        words = load(self.tc.path('home.json'))
        del words['letter']['title']
        save(self.tc.path('home.json'), words)
        home, listing, log = self.start(expect=200)
        self.assertEqual((home, listing), (200, 200), log)


if __name__ == '__main__':
    unittest.main()
