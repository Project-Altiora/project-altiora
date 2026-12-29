"""The admin area, one-step member add, programmes in the browser, listing drafts and the Input button. Every
listing, member and file here is synthetic and exists only in the tests. The database tests need PostgreSQL
(ALTIORA_TEST_DATABASE_URL); the file readers and the Google fetch run without it."""
import base64
import csv
import datetime
import hashlib
import io
import json
import os
import re
import unittest
import urllib.error
import zipfile
from email.message import Message
from unittest import mock

import tests.test_server as T
from tests.helpers import REPO, load
import tests.test_members as TM
from tests.test_members import _skip_inherited

Base = TM.Accounts.__bases__[0]
from altiora import account_desk as AD
from altiora import accounts as A
from altiora import api
from altiora import importer as M
from altiora import manage
from altiora import tables as X

ENABLE = 'admin-area,listing-drafts,input'
PASSWORD = 'a long synthetic passphrase'
DAY = datetime.date.today()


def opp_row(**kw):
    deadline = (DAY + datetime.timedelta(days=60)).isoformat()
    row = {'Title': 'Synthetic Test Scholarship', 'Summary': 'A synthetic listing that exists only in the tests.',
           'Kind': 'Scholarship', 'Provider': 'Synthetic Provider', 'Where to apply': 'https://example.org/apply',
           'The page you checked': 'https://example.org/about', 'Format': 'Online', 'Where applicants may live': 'Anyone',
           'Nationality': 'Anyone', 'Deadline': 'A date', 'Deadline date': deadline, 'Time': '23:59',
           'Time zone the provider states': 'Europe/London', 'Application fee': 'Free',
           'Evidence 1: what it proves': 'deadline', 'Evidence 1: exact words from the page': 'Applications close in sixty days.',
           'Evidence 1: page address': 'https://example.org/about'}
    row.update(kw)
    return row


def esc(v):
    return str(v).replace('&', '&amp;').replace('<', '&lt;')


def csv_bytes(rows, headers=None):
    headers = headers or list(rows[0].keys())
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(headers)
    for r in rows:
        w.writerow([r.get(h, '') for h in headers])
    return buf.getvalue().encode('utf-8')


def xlsx_bytes(rows):
    """A minimal workbook: shared strings, an inline string, a number and a formula whose saved result is 'LEAKED'."""
    ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    strings = []

    def s(v):
        strings.append(v)
        return len(strings) - 1
    xml_rows = []
    for r, row in enumerate(rows, start=1):
        cells = []
        for c, v in enumerate(row):
            ref = X.col_name(c) + str(r)
            if isinstance(v, tuple):
                cells.append('<c r="%s" t="str"><f>%s</f><v>%s</v></c>' % (ref, v[0], v[1]))
            elif isinstance(v, (int, float)):
                cells.append('<c r="%s"><v>%s</v></c>' % (ref, v))
            else:
                cells.append('<c r="%s" t="s"><v>%d</v></c>' % (ref, s(v)))
        xml_rows.append('<row r="%d">%s</row>' % (r, ''.join(cells)))
    sst = '<sst xmlns="%s">%s</sst>' % (ns, ''.join('<si><t>%s</t></si>' % x.replace('&', '&amp;').replace('<', '&lt;') for x in strings))
    sheet = '<worksheet xmlns="%s"><sheetData>%s</sheetData></worksheet>' % (ns, ''.join(xml_rows))
    wb = ('<workbook xmlns="%s" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
          '<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>' % ns)
    rels = ('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="worksheet" Target="worksheets/sheet1.xml"/>'
            '<Relationship Id="rId9" Type="externalLink" Target="https://evil.example/x.xlsx" TargetMode="External"/></Relationships>')
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('xl/workbook.xml', wb)
        z.writestr('xl/_rels/workbook.xml.rels', rels)
        z.writestr('xl/sharedStrings.xml', sst)
        z.writestr('xl/worksheets/sheet1.xml', sheet)
        z.writestr('xl/vbaProject.bin', b'not run')
    return buf.getvalue()


def ods_bytes(rows):
    t = 'urn:oasis:names:tc:opendocument:xmlns:table:1.0'
    o = 'urn:oasis:names:tc:opendocument:xmlns:office:1.0'
    x = 'urn:oasis:names:tc:opendocument:xmlns:text:1.0'
    body = ''
    for row in rows:
        cells = ''
        for v in row:
            if isinstance(v, tuple):
                cells += '<table:table-cell table:formula="of:%s" office:value-type="string"><text:p>%s</text:p></table:table-cell>' % v
            else:
                cells += '<table:table-cell office:value-type="string"><text:p>%s</text:p></table:table-cell>' % esc(v)
        body += '<table:table-row>%s</table:table-row>' % cells
    body += '<table:table-row table:number-rows-repeated="1048000"><table:table-cell table:number-columns-repeated="1024"/></table:table-row>'
    content = ('<office:document-content xmlns:office="%s" xmlns:table="%s" xmlns:text="%s"><office:body><office:spreadsheet>'
               '<table:table table:name="Sheet1">%s</table:table></office:spreadsheet></office:body></office:document-content>' % (o, t, x, body))
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('content.xml', content)
    return buf.getvalue()


def docx_bytes(rows):
    w = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
    trs = ''.join('<w:tr>%s</w:tr>' % ''.join('<w:tc><w:p><w:r><w:t>%s</w:t></w:r></w:p></w:tc>' % esc(v) for v in row) for row in rows)
    doc = ('<w:document xmlns:w="%s"><w:body><w:p><w:r><w:t>Members to add</w:t></w:r></w:p>'
           '<w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>INCLUDETEXT "https://evil.example/x"</w:instrText></w:r></w:p>'
           '<w:tbl>%s</w:tbl></w:body></w:document>' % (w, trs))
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w') as z:
        z.writestr('word/document.xml', doc)
    return buf.getvalue()


# ====================================================================================== file readers (no database)
class Readers(unittest.TestCase):

    def test_xlsx_formulas_are_never_evaluated_or_read(self):
        data = xlsx_bytes([['Name', 'Programmes', 'Note'], ['Synthetic Member', ('CONCAT("A","B")', 'LEAKED'), 7]])
        t = X.read('people.xlsx', data)
        self.assertEqual(t['headers'], ['Name', 'Programmes', 'Note'])
        self.assertEqual(t['rows'], [['Synthetic Member', '', '7']])
        self.assertNotIn('LEAKED', json.dumps(t))
        self.assertEqual(t['notes'][0][0][0], 1)
        self.assertIn('formula', t['notes'][0][0][1])

    def test_ods_formulas_are_never_read_and_repeated_empty_rows_cost_nothing(self):
        t = X.read('people.ods', ods_bytes([['Name', 'Programmes'], ['Synthetic Member', ('SUM(1;2)', '3')]]))
        self.assertEqual(t['rows'], [['Synthetic Member', '']])
        self.assertIn('formula', t['notes'][0][0][1])

    def test_docx_reads_only_the_first_tables_text(self):
        t = X.read('people.docx', docx_bytes([['Name', 'Programmes'], ['Synthetic Member', 'Mental Health & Psychological Wellbeing']]))
        self.assertEqual(t['rows'], [['Synthetic Member', 'Mental Health & Psychological Wellbeing']])
        self.assertNotIn('evil', json.dumps(t))

    def test_csv_and_limits(self):
        t = X.read('x.csv', 'Name;Programmes\nSynthetic Member;Global Health Literacy & Engagement\n'.encode())
        self.assertEqual(t['rows'][0][0], 'Synthetic Member')
        with self.assertRaises(X.TableError):
            X.read('x.csv', b'Name\n' + b'A\n' * (X.MAX_ROWS + 1))
        with self.assertRaises(X.TableError):
            X.read('x.csv', b'x' * (X.MAX_BYTES + 1))
        with self.assertRaises(X.TableError):
            X.read('x.pdf', b'%PDF')
        with self.assertRaises(X.TableError):
            X.read('x.csv', '\u00e9'.encode('latin-1'))

    def test_xml_entities_and_zip_bombs_are_refused(self):
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as z:
            z.writestr('content.xml', '<!DOCTYPE x [<!ENTITY a "aaaa">]><x>&a;</x>')
        with self.assertRaises(X.TableError):
            X.read('x.ods', buf.getvalue())
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
            z.writestr('content.xml', b'0' * (X.MAX_UNZIPPED + 10))
        with self.assertRaises(X.TableError):
            X.read('x.ods', buf.getvalue())

    def test_columns_are_matched_by_label_or_key(self):
        m = M.auto_map('opportunities', ['Title', 'apply_url', 'Where applicants may live', 'Something else'])
        self.assertEqual(m, {0: 'title', 1: 'apply_url', 2: 'residence.mode'})


class FakeResponse(io.BytesIO):
    def __init__(self, data, url, ctype='text/csv'):
        super().__init__(data)
        self.url, self.headers = url, {'Content-Type': ctype}

    def geturl(self):
        return self.url


def redirect(url, to):
    h = Message()
    h['Location'] = to
    return urllib.error.HTTPError(url, 302, 'Found', h, None)


SHEET = 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=42'


class Google(unittest.TestCase):

    def fetch(self, answers, link=SHEET):
        calls = []

        def opener(url, timeout):
            calls.append(url)
            a = answers[len(calls) - 1]
            if isinstance(a, Exception):
                raise a
            if a.url == 'x':
                a.url = url
            return a
        with mock.patch.object(X, 'open_url', opener):
            try:
                return X.fetch_google(link), calls
            except X.TableError as e:
                return e, calls

    def test_only_googles_own_export_address_is_fetched(self):
        (name, data), calls = self.fetch([FakeResponse(b'Name\nA\n', 'x')])
        self.assertEqual(calls, ['https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/export?format=csv&gid=42'])
        self.assertEqual((name, data), ('google.csv', b'Name\nA\n'))
        doc = 'https://docs.google.com/document/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit'
        _, calls = self.fetch([FakeResponse(b'PK', 'x', 'application/zip')], doc)
        self.assertTrue(calls[0].endswith('/export?format=docx'))

    def test_non_google_addresses_are_refused_before_anything_is_fetched(self):
        for link in ('https://evil.example/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz01/edit',
                     'http://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit',
                     'https://docs.google.com.evil.example/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit',
                     'https://user@docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit',
                     'https://docs.google.com:8443/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit',
                     'file:///etc/passwd'):
            err, calls = self.fetch([], link)
            self.assertIsInstance(err, X.TableError, link)
            self.assertEqual(calls, [], link)

    def test_a_redirect_off_google_is_not_followed(self):
        for to in ('https://evil.example/file.csv', 'http://doc-0s-sheets.googleusercontent.com/x',
                   'https://googleusercontent.com.evil.example/x', 'https://169.254.169.254/latest'):
            err, calls = self.fetch([redirect('x', to)])
            self.assertIsInstance(err, X.TableError, to)
            self.assertEqual(len(calls), 1, to)

    def test_a_redirect_within_google_is_followed_and_a_private_file_says_so(self):
        (name, data), calls = self.fetch([redirect('x', 'https://doc-0s-sheets.googleusercontent.com/export/abc'),
                                          FakeResponse(b'Name\n', 'https://doc-0s-sheets.googleusercontent.com/export/abc')])
        self.assertEqual(len(calls), 2)
        err, _ = self.fetch([redirect('x', 'https://accounts.google.com/ServiceLogin?continue=x')])
        self.assertIn('anyone with the link', str(err))
        err, _ = self.fetch([FakeResponse(b'<html>sign in</html>', 'x', 'text/html; charset=utf-8')])
        self.assertIn('Download it', str(err))
        err, _ = self.fetch([urllib.error.HTTPError('x', 403, 'Forbidden', Message(), None)])
        self.assertIn('anyone with the link', str(err))

    def test_size_and_time_limits(self):
        err, _ = self.fetch([FakeResponse(b'x' * (X.MAX_BYTES + 1), 'x')])
        self.assertIn('larger', str(err))
        clock = iter([0, 0, X.GOOGLE_TIMEOUT + 1, X.GOOGLE_TIMEOUT + 2])
        with mock.patch.object(X, 'open_url', lambda url, timeout: FakeResponse(b'Name\n', url)):
            with self.assertRaises(X.TableError) as e:
                X.fetch_google(SHEET, now=lambda: next(clock))
        self.assertIn('too long', str(e.exception))


# ====================================================================================== database
class AreaBase(Base):
    """A server with the admin area, drafts and the Input button switched on, and an admin made from the command line
    (the review password is retired once the admin area is on)."""

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        p = cls.tc.build('--preview', env={'ALTIORA_ENABLE': ENABLE})
        assert p.returncode == 0, p.stdout + p.stderr
        cls.flags = load(os.path.join(cls.tc.out, '.altiora-build.json'))
        assert cls.flags['admin_area'] and cls.flags['input'] and cls.flags['listing_drafts'], cls.flags

    def set_flags(self, **kw):
        path = os.path.join(self.tc.out, '.altiora-build.json')
        m = load(path)
        m.update(kw)
        with open(path, 'w') as f:
            json.dump(m, f)

    def tearDown(self):
        self.set_flags(admin_area=True, input=True, listing_drafts=True)

    def make(self, member_id, role='member', two_step=True):
        st = self.app.store
        if st.get_account(member_id):
            st.set_totp(member_id, None, False)
        if not st.get_account(member_id):
            st.create_account(member_id, role, by='test')
        else:
            st.set_role(member_id, role)
        token = AD.new_link(st, member_id, 'test')['path'].split('#t=')[1]
        self.assertEqual(self.call('POST', '/api/account/setup', {'password': PASSWORD}, token=token)[0], 200)
        st_, j, s, _ = self.sign_in(member_id)
        self.assertEqual(st_, 200, j)
        if two_step and self.two_step_on and role != 'member':
            j = self.call('POST', '/api/account/two-step/start', session=s)[1]
            self.assertEqual(self.call('POST', '/api/account/two-step/confirm', {'code': A.totp(j['secret'])}, session=s)[0], 200)
        return s

    def listings_count(self):
        return self.db('select count(*) from altiora_listings')[0][0]


SAMPLE = {'id': 'abc-1', 'act': 'approve'}


def sample_path(pattern):
    p = pattern.strip('^$')
    p = p.replace('([0-9a-f-]+)', '20260101000000000000-abcd1234').replace('([0-9]{1,12})', '1')
    p = p.replace('([a-z0-9][a-z0-9-]{0,60})', 'ney').replace('([a-z0-9-]+)', 'ney')
    p = re.sub(r'\(([a-z_|-]+)\)', lambda m: m.group(1).split('|')[0], p)
    return p


@_skip_inherited
class RoleLimits(AreaBase):

    def test_every_editor_and_admin_action_refuses_members_and_editors_by_role(self):
        member = self.make('amaroo')
        editor = self.make('sophia', 'editor')
        no_two_step = self.make('neer', 'editor', two_step=False)
        admin = self.make('simon', 'admin')
        st, j, _ = self.call('POST', '/api/manage/input/preview', {'kind': 'members', 'google': SHEET}, session=editor)
        self.assertEqual(st, 403, j)
        self.assertIn('Only admins', j['error'])
        seen = []
        for method, pattern, role, module, _ in sorted(manage.ROUTES, key=lambda r: 'sign-out-everyone' in r[1]):
            path = sample_path(pattern)
            self.assertRegex(path, pattern)
            seen.append(path)
            body = {} if method == 'POST' else None
            st, j, _ = self.call(method, path, body)
            self.assertEqual(st, 401, (path, j))
            st, j, _ = self.call(method, path, body, session=member)
            self.assertEqual(st, 403, (path, j))
            st, j, _ = self.call(method, path, body, session=no_two_step)
            self.assertEqual((st, j.get('needs_two_step')), (403, True), path)
            st, j, _ = self.call(method, path, body, session=editor)
            if role == 'admin':
                self.assertEqual(st, 403, (path, j))
            else:
                self.assertNotIn(st, (401, 403), (path, j))
            st, j, _ = self.call(method, path, body, session=admin)
            self.assertNotIn(st, (401, 403), (path, j))
        self.assertEqual(len(seen), len(manage.ROUTES))

    def test_every_action_is_off_while_its_module_is_off(self):
        admin = self.make('simon', 'admin')
        self.set_flags(admin_area=False, input=False, listing_drafts=False)
        for method, pattern, role, module, _ in manage.ROUTES:
            st, _, _ = self.call(method, sample_path(pattern), {} if method == 'POST' else None, session=admin)
            self.assertEqual(st, 404, pattern)
        self.assertEqual(self.call('GET', '/api/drafts', session=admin)[0], 404)

    def test_drafts_need_a_signed_in_account(self):
        self.assertEqual(self.call('GET', '/api/drafts')[0], 401)
        self.assertEqual(self.call('POST', '/api/drafts', {'address': 'https://example.org/'})[0], 401)

    def test_an_admin_cannot_lock_themselves_out(self):
        admin = self.make('simon', 'admin')
        for act in ('suspend', 'role', 'two-step-off'):
            self.assertEqual(self.call('POST', '/api/manage/accounts/simon/%s' % act, {'role': 'member'}, session=admin)[0], 409)


@_skip_inherited
class Retired(AreaBase):

    def test_the_review_page_and_its_password_are_retired(self):
        st, _, r = self.req('GET', '/admin/')
        self.assertEqual((st, r.getheader('Location')), (301, '/account/admin/'))
        self.assertEqual(self.req('GET', '/admin.js')[0], 404)
        for method, path in (('GET', '/api/admin/submissions'), ('GET', '/api/admin/invites'), ('POST', '/api/admin/invites'),
                             ('GET', '/api/admin/accounts'), ('POST', '/api/admin/accounts'), ('GET', '/api/admin/stats'),
                             ('POST', '/api/admin/listings/import-files'), ('POST', '/api/admin/accounts/ney/suspend')):
            st, j, _ = self.call(method, path, {} if method == 'POST' else None, admin=True)
            self.assertEqual(st, 410, path)
            self.assertIn('retired', j['error'])
        self.set_flags(admin_area=False)
        self.assertEqual(self.call('GET', '/api/admin/submissions', admin=True)[0], 200)

    def test_the_shared_link_stops_working_and_waiting_answers_can_still_be_decided(self):
        self.set_flags(admin_area=False)
        token, hdr = self.shared()
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers=hdr)[0], 200)
        self.assertEqual(self.req('POST', '/api/forms/member-profile', self.profile_body('Waiting Synthetic'), headers=hdr)[0], 200)
        sid = self.waiting('Waiting Synthetic')[0]['id']
        self.set_flags(admin_area=True)
        st, j, _ = self.req('GET', '/api/forms/member-profile', headers=hdr)
        self.assertEqual((st, j['reason']), (403, 'retired'))
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body('Too Late Synthetic'), headers=hdr)
        self.assertEqual((st, j['reason']), (403, 'retired'))
        self.assertEqual(self.waiting('Too Late Synthetic'), [])
        fresh, hdr2 = self.shared()
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers=hdr2)[1]['reason'], 'retired')
        editor = self.make('sophia', 'editor')
        st, j, _ = self.call('GET', '/api/manage/answers', session=editor)
        self.assertIn(sid, [s['id'] for s in j['submissions']])
        st, j, _ = self.call('GET', '/api/manage/answers/%s/file/photo_full' % sid, session=editor)
        self.assertEqual(st, 200)
        st, j, _ = self.call('POST', '/api/manage/answers/%s/approve' % sid, {'member_id': 'new'}, session=editor)
        self.assertEqual(st, 200, j)
        self.assertEqual(self.app.store.get(sid)['status'], 'approved')

    def test_published_profiles_are_untouched(self):
        self.set_flags(admin_area=False)
        token, hdr = self.shared()
        self.req('POST', '/api/forms/member-profile', self.profile_body('Live Synthetic'), headers=hdr)
        sid = self.waiting('Live Synthetic')[0]['id']
        self.assertEqual(self.decide(sid, member_id='kole')[0], 200)
        before = self.app.store.get_member('kole')
        self.set_flags(admin_area=True)
        admin = self.make('simon', 'admin')
        self.call('GET', '/api/manage/roster', session=admin)
        self.assertEqual(self.app.store.get_member('kole'), before)


@_skip_inherited
class Members(AreaBase):

    def test_one_step_add_makes_card_account_and_a_link_shown_once(self):
        admin = self.make('simon', 'admin')
        st, j, _ = self.call('POST', '/api/manage/members', {'name': 'Synthetic Newcomer',
                                                             'programmes': ['health/mental-health-wellbeing']}, session=admin)
        self.assertEqual(st, 200, j)
        mid, token = j['member_id'], j['path'].split('#t=')[1]
        self.assertEqual(mid, 'synthetic-newcomer')
        card = self.app.store.get_member(mid)
        self.assertEqual((card['name'], card['status']), ('Synthetic Newcomer', 'card'))
        self.assertEqual(card['focus'], [{'foundation': 'health', 'interest': '', 'programme': 'health/mental-health-wellbeing'}])
        acc = self.app.store.get_account(mid)
        self.assertEqual((acc['role'], acc['has_password']), ('member', False))
        dump = json.dumps(self.db('select row_to_json(t)::text from altiora_account_links t') +
                          self.db('select row_to_json(t)::text from altiora_events t') +
                          self.db('select row_to_json(t)::text from altiora_members t'))
        self.assertNotIn(token, dump)
        roster = {c['id']: c for c in self.call('GET', '/api/manage/roster', session=admin)[1]['cards']}
        self.assertEqual(roster[mid]['next'], 'password')
        self.assertEqual(self.call('POST', '/api/account/setup', {'password': PASSWORD}, token=token)[0], 200)
        self.assertEqual(self.call('POST', '/api/account/setup', {'password': PASSWORD}, token=token)[1]['reason'], 'used')
        roster = {c['id']: c for c in self.call('GET', '/api/manage/roster', session=admin)[1]['cards']}
        self.assertEqual(roster[mid]['next'], 'profile')
        st, j, _ = self.call('POST', '/api/manage/members', {'name': 'Synthetic Newcomer'}, session=admin)
        self.assertEqual(j['member_id'], 'synthetic-newcomer-2')

    def test_a_refused_add_makes_nothing(self):
        admin = self.make('simon', 'admin')
        before = (self.db('select count(*) from altiora_accounts')[0][0], self.db('select count(*) from altiora_members')[0][0])
        for body in ({'name': ''}, {'name': 'x' * 201}, {'name': 'Synthetic', 'programmes': ['health/not-a-programme']},
                     {'name': 'Synthetic', 'role': 'owner'}):
            self.assertEqual(self.call('POST', '/api/manage/members', body, session=admin)[0], 422, body)
        after = (self.db('select count(*) from altiora_accounts')[0][0], self.db('select count(*) from altiora_members')[0][0])
        self.assertEqual(before, after)

    def test_a_new_card_stays_off_the_team_page_until_the_member_writes_a_profile(self):
        admin = self.make('simon', 'admin')
        j = self.call('POST', '/api/manage/members', {'name': 'Synthetic Quiet', 'programmes': ['health/global-health-literacy']}, session=admin)[1]
        content, cleanup = self.app.store.materialize(self.tc.content)
        try:
            from altiora import site
            ctx = site.load(content, os.path.join(REPO, 'src'))
            person = next(p for p in ctx['team'] if p['id'] == j['member_id'] or p.get('name') == 'Synthetic Quiet') if any(
                p['id'] == j['member_id'] for p in ctx['team']) else None
            self.assertIsNone(person)
        finally:
            cleanup()

    def test_programmes_are_edited_in_the_browser_and_kept_on_the_card(self):
        editor = self.make('sophia', 'editor')
        before = self.app.store.get_member('sophia')
        new = [{'programme': 'knowledge/financial-digital-literacy', 'interest': 'Synthetic interest'}]
        st, j, _ = self.call('POST', '/api/manage/cards/ney/programmes', {'focus': new}, session=editor)
        self.assertEqual(st, 200, j)
        self.assertEqual(j['focus'], [{'foundation': 'knowledge', 'interest': 'Synthetic interest', 'programme': 'knowledge/financial-digital-literacy'}])
        self.assertEqual(self.call('POST', '/api/manage/cards/ney/programmes', {'focus': [{'programme': 'x/y'}]}, session=editor)[0], 422)
        self.assertEqual(self.call('POST', '/api/manage/cards/nobody-here/programmes', {'focus': []}, session=editor)[0], 404)
        roster = {c['id']: c for c in self.call('GET', '/api/manage/roster', session=editor)[1]['cards']}
        self.assertEqual(roster['ney']['focus'], j['focus'])
        self.assertEqual(self.app.store.get_member('ney')['focus'], j['focus'])
        self.assertEqual(self.app.store.get_member('sophia'), before)

    def test_imported_members_wait_and_nothing_is_made_until_an_admin_approves(self):
        admin = self.make('simon', 'admin')
        accounts = self.db('select count(*) from altiora_accounts')[0][0]
        data = docx_bytes([['Name', 'Programmes'], ['Synthetic Imported', 'Mental Health & Psychological Wellbeing; financial-digital-literacy'],
                           ['', 'Global Health Literacy & Engagement'], ['Synthetic Wrong', 'Underwater Basket Weaving']])
        st, j, _ = self.call('POST', '/api/manage/input/preview', {'kind': 'members', 'filename': 'people.docx',
                                                                    'data': base64.b64encode(data).decode()}, session=admin)
        self.assertEqual(st, 200, j)
        rows = j['preview']
        self.assertEqual([r['ok'] for r in rows], [True, False, False])
        self.assertIn('Name is empty.', rows[1]['problems'])
        self.assertIn('Underwater Basket Weaving', rows[2]['problems'][0])
        body = dict({k: j[k] for k in ('kind', 'source', 'file_kind', 'headers', 'rows', 'notes', 'mapping')}, include=[2, 3])
        st, r, _ = self.call('POST', '/api/manage/input/import', body, session=admin)
        self.assertEqual(st, 422)
        self.assertEqual(self.app.store.pending_members(), [])
        body['include'] = [2]
        st, r, _ = self.call('POST', '/api/manage/input/import', body, session=admin)
        self.assertEqual(st, 200, r)
        waiting = self.app.store.pending_members()
        self.assertEqual([w['name'] for w in waiting], ['Synthetic Imported'])
        self.assertEqual(self.db('select count(*) from altiora_accounts')[0][0], accounts)
        self.assertIsNone(self.app.store.get_member('synthetic-imported'))
        st, r, _ = self.call('POST', '/api/manage/pending/%d/approve' % waiting[0]['id'], {}, session=admin)
        self.assertEqual(st, 200, r)
        self.assertIn('#t=', r['path'])
        self.assertEqual(len(self.app.store.get_member('synthetic-imported')['focus']), 2)
        self.assertEqual(self.call('POST', '/api/manage/pending/%d/approve' % waiting[0]['id'], {}, session=admin)[0], 409)


@_skip_inherited
class Input(AreaBase):

    def preview(self, session, data, filename='list.csv', kind='opportunities'):
        return self.call('POST', '/api/manage/input/preview', {'kind': kind, 'filename': filename,
                                                                'data': base64.b64encode(data).decode()}, session=session)

    def body(self, j, include):
        return dict({k: j[k] for k in ('kind', 'source', 'file_kind', 'headers', 'rows', 'notes', 'mapping')}, include=include)

    def test_bad_rows_are_shown_in_plain_words_and_nothing_is_saved_until_import(self):
        editor = self.make('sophia', 'editor')
        rows = [opp_row(), opp_row(Title='Synthetic Second', **{'Where to apply': 'http://example.org/x', 'Kind': 'Grant',
                                                                'Time zone the provider states': '', 'Evidence 1: exact words from the page': ''}),
                opp_row(Title='Synthetic Third', **{'Deadline date': '31/01/2027', 'Youngest age': 'twelve'})]
        headers = list(rows[0].keys()) + ['Youngest age']
        before = self.listings_count()
        st, j, _ = self.preview(editor, csv_bytes(rows, headers))
        self.assertEqual(st, 200, j)
        self.assertEqual(self.listings_count(), before)
        ok = [r['ok'] for r in j['preview']]
        self.assertEqual(ok, [True, False, False])
        second = ' '.join(j['preview'][1]['problems'])
        for words in ('Kind: "Grant" is not one of', 'Where to apply must be a full address starting with https://',
                      'Time zone', 'Evidence 1: exact words from the page: it has no quote: copy the exact words'):
            self.assertIn(words, second)
        third = ' '.join(j['preview'][2]['problems'])
        self.assertIn('YYYY-MM-DD', third)
        self.assertIn('Youngest age: write a whole number', third)
        self.assertNotIn('dates.deadline', second + third)
        st, r, _ = self.call('POST', '/api/manage/input/import', self.body(j, [2, 3]), session=editor)
        self.assertEqual(st, 422)
        self.assertEqual(self.listings_count(), before)

    def test_imported_listings_wait_and_are_never_published(self):
        editor = self.make('sophia', 'editor')
        rows = [opp_row(), opp_row(Title='Synthetic Other Award', **{'Where to apply': 'https://example.org/other',
                                                                      'The page you checked': 'https://example.org/other-about'})]
        st, j, _ = self.preview(editor, csv_bytes(rows))
        st, r, _ = self.call('POST', '/api/manage/input/import', self.body(j, [2, 3]), session=editor)
        self.assertEqual(st, 200, r)
        for lid in r['ids']:
            row = self.app.store.get_listing(lid)
            self.assertEqual((row['status'], row['origin']), ('review', 'input'))
            self.assertIsNone(row['record']['checks']['human_checked_on'])
            self.assertIsNone(row['record']['checks']['human_checked_by'])
            self.assertIn('Imported with the Input button', row['note'])
            self.assertIn('sophia', row['record']['checks']['research_method'])
        st, r2, _ = self.call('POST', '/api/manage/input/import', self.body(j, [2]), session=editor)
        self.assertEqual(st, 422)
        self.assertIn('already here', ' '.join(self.call('POST', '/api/manage/input/check', self.body(j, []), session=editor)[1]['preview'][0]['problems']))

    def test_possible_copies_are_marked_in_the_preview_and_on_the_listing(self):
        editor = self.make('sophia', 'editor')
        self.app.store.put_listing('synthetic-existing', dict(M.opportunity({k: v for k, v in zip(
            [f for f, _, _ in M.OPPORTUNITY_FIELDS], [''] * 99)}, 'csv', DAY)[0], id='synthetic-existing', title='x',
            apply_url='https://example.org/apply'), 'member', 'test', 'added')
        rows = [opp_row(Title='Synthetic Copy'), opp_row(Title='Synthetic Copy Twice')]
        st, j, _ = self.preview(editor, csv_bytes(rows))
        self.assertIn('Possible copy of synthetic-existing', j['preview'][0]['warnings'][0])
        self.assertIn('Possible copy of', j['preview'][1]['warnings'][0])
        st, r, _ = self.call('POST', '/api/manage/input/import', self.body(j, [2]), session=editor)
        self.assertEqual(st, 200, r)
        self.assertIn('Possible copy of synthetic-existing', self.app.store.get_listing('synthetic-copy')['note'])

    def test_formulas_in_an_uploaded_file_are_not_evaluated(self):
        editor = self.make('sophia', 'editor')
        r = opp_row()
        headers = list(r.keys())
        cells = [r[h] for h in headers]
        cells[headers.index('Title')] = ('HYPERLINK("https://evil.example","x")', 'LEAKED TITLE')
        st, j, _ = self.preview(editor, xlsx_bytes([headers, cells]), 'list.xlsx')
        self.assertEqual(st, 200, j)
        self.assertNotIn('LEAKED', json.dumps(j))
        self.assertFalse(j['preview'][0]['ok'])
        self.assertTrue(any('formula' in p for p in j['preview'][0]['problems']))
        r2 = opp_row(Title='=1+1')
        st, j, _ = self.preview(editor, csv_bytes([r2]))
        self.assertTrue(any('looks like a formula' in p for p in j['preview'][0]['problems']))

    def test_columns_can_be_mapped_by_hand(self):
        editor = self.make('sophia', 'editor')
        r = opp_row()
        r['Headline'] = r.pop('Title')
        st, j, _ = self.preview(editor, csv_bytes([r]))
        self.assertFalse(j['preview'][0]['ok'])
        col = j['headers'].index('Headline')
        mapping = dict(j['mapping'], **{str(col): 'title'})
        st, j2, _ = self.call('POST', '/api/manage/input/check', dict(self.body(j, []), mapping=mapping), session=editor)
        self.assertTrue(j2['preview'][0]['ok'], j2['preview'][0]['problems'])

    def test_a_failed_import_changes_nothing(self):
        editor = self.make('sophia', 'editor')
        rows = [opp_row(Title='Synthetic Atomic One', **{'Where to apply': 'https://example.org/a1', 'The page you checked': 'https://example.org/a1'}),
                opp_row(Title='Synthetic Atomic Two', **{'Where to apply': 'https://example.org/a2', 'The page you checked': 'https://example.org/a2'})]
        rows[0]['Id'], rows[1]['Id'] = 'synthetic-atomic-one', 'synthetic-atomic-two'
        st, j, _ = self.preview(editor, csv_bytes(rows))
        self.app.store.put_listing('synthetic-atomic-two', dict(api.prepare({'title': 'x'}, {'id': 'test'}, False)), 'member', 'test', 'added')
        before = self.listings_count()
        st, r, _ = self.call('POST', '/api/manage/input/import', self.body(j, [2, 3]), session=editor)
        self.assertEqual(st, 422, r)
        self.assertEqual(self.listings_count(), before)
        self.assertIsNone(self.app.store.get_listing('synthetic-atomic-one'))

    def test_templates_and_limits_are_offered(self):
        editor = self.make('sophia', 'editor')
        for kind in ('opportunities', 'members'):
            st, raw, r = self.req('GET', '/account/admin/%s-template.csv' % kind)
            self.assertEqual(st, 200)
            headers = next(csv.reader(io.StringIO(raw.decode('utf-8-sig'))))
            self.assertEqual(set(M.auto_map(kind, headers).values()), {k for k, _, _ in M.FIELDS[kind]})
        page = open(os.path.join(self.tc.out, 'account', 'admin', 'index.html'), encoding='utf-8').read()
        self.assertIn('at most 2 MB and 200 rows', page)

    def test_the_file_is_not_kept(self):
        editor = self.make('sophia', 'editor')
        data = csv_bytes([opp_row(Title='Synthetic Unkept Marker')])
        self.preview(editor, data)
        everything = json.dumps([self.db("select row_to_json(t)::text from %s t" % t)
                                 for (t,) in self.db("select table_name from information_schema.tables where table_schema = %s",
                                                     (self.schema,))])
        self.assertNotIn('Synthetic Unkept Marker', everything)

    def test_the_google_import_from_the_admin_area(self):
        admin = self.make('simon', 'admin')
        sheet = csv_bytes([{'Name': 'Synthetic Google Member', 'Programmes': 'Global Health Literacy & Engagement'}])
        with mock.patch.object(X, 'open_url', lambda url, timeout: FakeResponse(sheet, url)):
            st, j, _ = self.call('POST', '/api/manage/input/preview', {'kind': 'members', 'google': SHEET}, session=admin)
        self.assertEqual(st, 200, j)
        self.assertEqual(j['preview'][0]['name'], 'Synthetic Google Member')
        with mock.patch.object(X, 'open_url', lambda url, timeout: (_ for _ in ()).throw(redirect(url, 'https://evil.example/'))):
            st, j, _ = self.call('POST', '/api/manage/input/preview', {'kind': 'members', 'google': SHEET}, session=admin)
        self.assertEqual(st, 422)
        self.assertIn('not Google', j['error'])
        st, j, _ = self.call('POST', '/api/manage/input/preview', {'kind': 'members', 'google': 'https://evil.example/x'}, session=admin)
        self.assertEqual(st, 422)

    def test_the_fourteen_listing_files_come_in_waiting_through_the_existing_import(self):
        admin = self.make('simon', 'admin')
        st, j, _ = self.call('POST', '/api/manage/listings/import-files', {}, session=admin)
        self.assertEqual(st, 200, j)
        files = sorted(f[:-5] for f in os.listdir(os.path.join(self.tc.content, 'opportunities')) if f.endswith('.json'))
        self.assertEqual(sorted(j['imported']), files)
        for lid in files:
            row = self.app.store.get_listing(lid)
            self.assertEqual((row['status'], row['origin']), ('review', 'file'))
            on_disk = load(os.path.join(self.tc.content, 'opportunities', lid + '.json'))
            self.assertEqual(row['record'], on_disk)


@_skip_inherited
class Drafts(AreaBase):

    def complete(self):
        rec, problems = M.opportunity({f: opp_row().get(label, '') for f, label, _ in M.OPPORTUNITY_FIELDS}, 'csv', DAY)
        assert not problems, problems
        rec.pop('checks')
        rec.pop('status')
        rec.pop('id')
        return rec

    def test_a_draft_starts_from_the_address_without_fetching_it(self):
        s = self.make('amaroo')
        with mock.patch('urllib.request.urlopen', side_effect=AssertionError('fetched')), \
                mock.patch.object(X, 'open_url', side_effect=AssertionError('fetched')):
            st, j, _ = self.call('POST', '/api/drafts', {'address': 'https://example.org/programme'}, session=s)
        self.assertEqual(st, 200, j)
        d = j['draft']
        self.assertEqual((d['record']['source_url'], d['record']['apply_url']), ('https://example.org/programme',) * 2)
        self.assertFalse(d['complete'])
        self.assertTrue(d['problems']['what'])
        self.assertEqual(self.call('POST', '/api/drafts', {'address': 'example.org'}, session=s)[0], 422)

    def test_sections_in_any_order_saved_and_resumed_and_the_rules_are_todays(self):
        s = self.make('amaroo')
        d = self.call('POST', '/api/drafts', {'address': 'https://example.org/about'}, session=s)[1]['draft']
        full = self.complete()
        st, j, _ = self.call('POST', '/api/drafts/%d' % d['id'], {'record': {'evidence': full['evidence'], 'source_url': full['source_url']},
                                                                  'sections': ['evidence']}, session=s)
        self.assertEqual(st, 200, j)
        self.assertEqual(j['draft']['problems']['evidence'], [])
        self.assertTrue(j['draft']['problems']['what'])
        st, j, _ = self.call('POST', '/api/drafts/%d/submit' % d['id'], {}, session=s)
        self.assertEqual(st, 422)
        self.assertTrue(j['problems'])
        self.assertIsNotNone(self.app.store.get_draft(d['id'], 'amaroo'))
        resumed = self.call('GET', '/api/drafts', session=s)[1]['drafts'][0]
        self.assertEqual(resumed['record']['evidence'], full['evidence'])
        self.assertEqual(resumed['sections'], ['evidence'])
        st, j, _ = self.call('POST', '/api/drafts/%d' % d['id'], {'record': full, 'sections': ['what', 'who']}, session=s)
        self.assertTrue(j['draft']['complete'], j['draft']['problems'])
        rec = manage.draft_record(j['draft']['record'], 'amaroo')
        self.assertEqual(R_validate(self, rec), [])
        other = self.make('kole')
        self.assertEqual(self.call('GET', '/api/drafts/%d' % d['id'], session=other)[0], 404)
        self.assertEqual(self.call('POST', '/api/drafts/%d/submit' % d['id'], {'verify': True}, session=s)[0], 422)
        st, j, _ = self.call('POST', '/api/drafts/%d/submit' % d['id'], {}, session=s)
        self.assertEqual(st, 200, j)
        self.assertEqual(j['listing']['status'], 'review')
        self.assertIsNone(self.app.store.get_draft(d['id'], 'amaroo'))

    def test_the_tick_publishes_as_today(self):
        s = self.make('amaroo')
        d = self.call('POST', '/api/drafts', {'address': 'https://example.org/about'}, session=s)[1]['draft']
        full = dict(self.complete(), title='Synthetic Ticked Programme')
        self.call('POST', '/api/drafts/%d' % d['id'], {'record': full}, session=s)
        st, j, _ = self.call('POST', '/api/drafts/%d/submit' % d['id'], {'verify': True, 'confirm': True}, session=s)
        self.assertEqual(st, 200, j)
        self.assertEqual(j['listing']['status'], 'published')
        self.assertEqual(j['listing']['record']['checks']['human_checked_by'], 'amaroo')

    def test_needs_you_lists_drafts_waiting_checks_and_deadlines(self):
        s = self.make('amaroo')
        self.call('POST', '/api/drafts', {'address': 'https://example.org/needs'}, session=s)
        base = self.complete()
        soon = dict(base, title='Synthetic Soon', dates=dict(base['dates'], deadline=dict(base['dates']['deadline'],
                                                                                           date=(DAY + datetime.timedelta(days=5)).isoformat())))
        for lid, rec, status, nxt in (('synthetic-waiting', base, 'review', None), ('synthetic-soon', soon, 'published', 80),
                                      ('synthetic-check', base, 'published', 3)):
            r = api.prepare(dict(rec, id=lid), {'id': 'amaroo'}, status == 'published')
            if nxt:
                r['checks']['next_check_by'] = (DAY + datetime.timedelta(days=nxt)).isoformat()
            self.app.store.put_listing(lid, r, 'member', 'account:amaroo', 'added')
        j = self.call('GET', '/api/drafts', session=s)[1]
        self.assertIn('https://example.org/needs', [d['record']['source_url'] for d in j['drafts']])
        self.assertIn('synthetic-waiting', [x['id'] for x in j['waiting']])
        self.assertEqual([x['id'] for x in j['checks_due']], ['synthetic-check'])
        self.assertEqual([x['id'] for x in j['deadlines_soon']], ['synthetic-soon'])


def R_validate(test, rec):
    from altiora import records as R
    return R.validate_opportunity(rec, api.countries(test.app))


# ====================================================================================== schema
SHIPPED = {1: '570ec08d3e58e5e8', 2: 'e197c0ec34815400', 3: '0ff5c04101d3627b', 4: '2ab746bf782e7d98', 5: '1c977c4f60d131db'}


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the schema upgrade test')
class Schema(unittest.TestCase):

    def test_shipped_changes_are_never_edited(self):
        from altiora import pgschema, pgstore
        got = {v: hashlib.sha256(sql.encode()).hexdigest()[:16] for v, sql in pgstore.MIGRATIONS + pgschema.MIGRATIONS if v in SHIPPED}
        self.assertEqual(got, SHIPPED)
        self.assertEqual([v for v, _ in pgstore.MIGRATIONS + pgschema.MIGRATIONS], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])

    def test_an_older_database_upgrades_and_keeps_its_data(self):
        for version in (4, 5, 9):
            with self.subTest(version=version):
                self.upgrade_from(version)

    def upgrade_from(self, version):
        import psycopg
        from altiora import pgschema, pgstore
        name = T.new_schema()
        try:
            opts = '-c search_path=%s' % name
            with psycopg.connect(T.TEST_DB, autocommit=True, options=opts) as c:
                c.execute('create table altiora_schema_version (version integer primary key, applied timestamptz not null default now())')
                for v, sql in pgstore.MIGRATIONS + [m for m in pgschema.MIGRATIONS if m[0] <= version]:
                    c.execute(sql)
                    c.execute('insert into altiora_schema_version (version) values (%s)', (v,))
                c.execute("insert into altiora_settings values ('server-secret', 'kept-secret')")
                c.execute("insert into altiora_members (id, record) values ('ney', '{\"id\": \"ney\", \"name\": \"Synthetic\", \"status\": \"published\"}')")
                c.execute("insert into altiora_accounts (id, member_id, role, password_hash) values ('ney', 'ney', 'editor', 'scrypt$x')")
                c.execute("insert into altiora_listings (id, record, status, origin) values ('synthetic-kept', '{\"id\": \"synthetic-kept\"}', 'review', 'ai-import')")
                c.execute("insert into altiora_submissions (id, form, received, status, answers) values ('s1', 'member-profile', now(), 'waiting', '{}')")
                c.execute("insert into altiora_notifications (account_id, kind) values ('ney', 'queue_waiting')")
                if version >= 6:
                    c.execute("insert into altiora_members (id, record) values ('two', '{\"id\": \"two\", \"name\": \"Synthetic Two\", \"status\": \"published\"}')")
                    c.execute("insert into altiora_team_places (member_id, place, shown) values ('two', 1, true), ('ney', 2, false)")
                before = [c.execute('select * from %s order by 1' % t).fetchall() for t in ('altiora_members', 'altiora_accounts', 'altiora_submissions')]
            from altiora.pgstore import PgStore
            st = PgStore(T.TEST_DB, name)
            self.assertEqual(st.schema_version(), 10)
            self.assertEqual(st.secret, b'kept-secret')
            with psycopg.connect(T.TEST_DB, options=opts) as c:
                after = [c.execute('select * from %s order by 1' % t).fetchall() for t in ('altiora_members', 'altiora_accounts', 'altiora_submissions')]
            self.assertEqual([[r[:len(before[n][0])] for r in rows] for n, rows in enumerate(after)], before)
            self.assertEqual(st.get_member('ney')['name'], 'Synthetic')
            self.assertEqual(st.get_account('ney')['role'], 'editor')
            self.assertEqual(st.get_listing('synthetic-kept')['origin'], 'ai-import')
            self.assertEqual(st.get('s1')['status'], 'waiting')
            self.assertEqual(st.unread('ney'), 1)
            self.assertEqual(st.drafts('ney'), [])
            self.assertEqual(st.pending_members(), [])
            st.add_pending_members([('S' * 200, [])], 'sheet.csv', 'account:ada')
            st.add_contact('ney', 'S' * 200, 'someone@example.org', 'A synthetic message, long enough.', 'screening', 'x')
            self.assertEqual(st.team_places(), {'two': {'place': 1, 'shown': True}, 'ney': {'place': 2, 'shown': False}} if version >= 6 else {})
            self.assertEqual(st.team_roles(), {})
            st.put_listing('synthetic-input', {'id': 'synthetic-input', 'status': 'review'}, 'input', 'test', 'imported')
            PgStore(T.TEST_DB, name)
            self.assertEqual(st.schema_version(), 10)
        finally:
            T.drop_schema(name)


del AreaBase


if __name__ == '__main__':
    unittest.main()
