"""Numbers typed with Arabic-Indic (٠-٩) or Persian (۰-۹) digits give the same result as 0-9, everywhere a number is typed: the
Input sheet, sign-in and two-step codes, usernames, the audit log, the finder and search, and the listing forms. Every record here
is synthetic. The database and browser tests need ALTIORA_TEST_DATABASE_URL, Playwright and axe (ALTIORA_AXE)."""
import datetime
import json
import os
import subprocess
import time
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from altiora import account_desk as AD
from altiora import accounts as A
from altiora import importer as M
from altiora import records as R
from altiora import safety as S
from tests.browser_kit import BrowserArea, drive, missing
from tests.helpers import REPO, TempContent
from tests.test_deadlines_browser import serve
from tests.test_input_updates import Sheets
from tests.test_members import _listing, _skip_inherited

FORMS = {'0-9': '0123456789', 'Arabic': '٠١٢٣٤٥٦٧٨٩', 'Persian': '۰۱۲۳۴۵۶۷۸۹'}
DAY = datetime.date.today()


def typed(text, form):
    return str(text).translate(str.maketrans('0123456789', FORMS[form]))


class ThreeForms(unittest.TestCase):

    def same(self, fn, want=None):
        got = {form: fn(form) for form in FORMS}
        self.assertEqual(got, dict.fromkeys(FORMS, got['0-9']))
        if want is not None:
            self.assertEqual(got['0-9'], want)
        return got['0-9']

    def test_a_sheet_with_dates_times_and_ages(self):
        cells = {'title': 'Synthetic prize', 'type': 'Competition', 'format': 'Online', 'deadline_kind': 'A date', 'deadline.tz': 'Africa/Cairo'}
        for kind, day, hour, low, high in (('csv', '2027-01-31', '9:30', '14', '18'), ('xlsx', '2027-01-31', '09:30', '14', '18.0'),
                                           ('xlsx', '46418', '0.395833333333333', '14.0', '18')):
            def read(form):
                return M.opportunity(dict(cells, **{'deadline.date': typed(day, form), 'deadline.time': typed(hour, form),
                                                    'audience.age_min': typed(low, form), 'audience.age_max': typed(high, form)}), kind, DAY)
            rec, problems = self.same(read)
            self.assertEqual(rec['dates']['deadline'], {'date': '2027-01-31', 'time': '09:30', 'tz': 'Africa/Cairo'}, (kind, day))
            self.assertEqual((rec['audience']['age_min'], rec['audience']['age_max']), (14, 18))
            self.assertEqual([p for p in problems if any(w in p for w in ('date', 'time', 'age'))], [])
        self.assertEqual(M.whole('١٦٫٠', [], 'Age'), 16)
        times = {'0.999988425925926': '23:59', '0.999305555555556': '23:59', '0.523611111111111': '12:34', '0': '00:00', '23:59:59': '23:59'}
        self.assertEqual({v: M.time_value(v, [], 'Time') for v in times}, times)
        self.same(lambda form: (lambda p: (M.whole(typed('16.5', form), p, 'Age'), len(p)))([]), (None, 1))
        self.same(lambda form: (lambda p: (M.date_value(typed('2027-13-31', form), 'csv', p, 'Date'), len(p)))([]), ('', 1))

    def test_a_two_step_code(self):
        secret, now = A.new_totp_secret(), int(time.time())
        code = A.totp(secret, now)
        self.assertIsNotNone(self.same(lambda form: A.totp_match(secret, typed(code, form), now)))
        self.assertIsNotNone(self.same(lambda form: A.totp_match(secret, typed(code[:3] + ' ' + code[3:], form), now)))
        wrong = '%06d' % ((int(code) + 1) % 1000000)
        if not A.totp_match(secret, wrong, now):
            self.same(lambda form: A.totp_match(secret, typed(wrong, form), now) or 'refused', 'refused')

    def test_usernames_emails_and_phone_numbers(self):
        self.same(lambda form: AD.clean(typed('sara-2', form)), 'sara-2')
        self.same(lambda form: AD.username_problem(AD.clean(typed('sara-2', form)), set()) or 'fine', 'fine')
        self.assertIn('at most 4 numbers', self.same(lambda form: AD.username_problem(AD.clean(typed('sara-20081', form)), set())))
        self.same(lambda form: AD.suggest(typed('سارة 2', form), set()), 'sara-2')
        self.same(lambda form: R.phone_href(typed('+974 4000 1234', form)), 'tel:+97440001234')
        self.assertIn('phone number', self.same(lambda form: S.contact_in_text(typed('Call 0100 123 4567', form))))
        values = lambda form: {'statement': 'Synthetic words.', 'bio': 'Synthetic words.', 'activities': [],
                               'contact': {'email': {'value': typed('pat2010@example.org', form), 'mine': True, 'show': False}}}
        out, errors, _ = self.same(lambda form: S.clean_profile(values(form)))
        self.assertEqual((out['contact']['email']['value'], errors.get('email')), ('pat2010@example.org', None))

    def test_a_phone_number_is_found_in_its_evidence_in_any_digits(self):
        record = {'id': 'synthetic-line', 'title': 'Synthetic line', 'evidence': 'اتصل على ٩٩٩ في أي وقت',
                  'contact_routes': [{'type': 'phone', 'value': '999', 'note': ''}]}
        quoted = lambda rec: [p for p in R.validate_help(rec, {'QA': 'Qatar'}) if 'not quoted' in p]
        self.assertEqual(quoted(record), [])
        self.assertEqual(len(quoted(dict(record, evidence='اتصل على ٩٩٨'))), 1)

    def test_the_search_script(self):
        ask = [typed(q, form) for form in FORMS for q in ('CS50', 'summer 2027', 'age 16')]
        p = subprocess.run(['node', os.path.join(REPO, 'tests', 'search_logic.js')], input=json.dumps({'queries': ask}), capture_output=True, text=True)
        self.assertEqual(p.returncode, 0, p.stderr[-2000:])
        read = [x['read'] for x in json.loads(p.stdout)]
        self.assertEqual([x.pop('minus', {'costs': q})['costs'] for x, q in zip(read, ask)], ask, 'the search box keeps the digits as typed')
        got = [json.dumps(x, sort_keys=True) for x in read]
        self.assertEqual(got[3:6], got[:3])
        self.assertEqual(got[6:], got[:3])
        self.assertEqual(json.loads(got[0])['rest'], ['cs50'])


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the digit tests against the server')
@_skip_inherited
class OnTheServer(Sheets, TA.RoleLimits.__bases__[0]):

    def test_signing_in_and_two_step_codes(self):
        st = self.app.store
        st.put_member('digit-2', {'id': 'digit-2', 'name': 'Synthetic Digit', 'status': 'card', 'focus': []}, {})
        for form in FORMS:
            session = self.make('digit-2', 'editor', two_step=False)
            code, j, _ = self.call('POST', '/api/account/two-step/start', session=session)
            secret = j['secret']
            self.assertEqual(self.call('POST', '/api/account/two-step/confirm', {'code': typed('000000', form)}, session=session)[0], 422, form)
            code, j, _ = self.call('POST', '/api/account/two-step/confirm', {'code': typed(A.totp(secret), form)}, session=session)
            self.assertEqual(code, 200, (form, j))
            self.db("update altiora_accounts set totp_last = null where id = 'digit-2'")
            self.assertEqual(self.sign_in(typed('digit-2', form), TA.PASSWORD, typed('000000', form))[0], 401, form)
            code, j, _, _ = self.sign_in(typed('Digit-2', form), TA.PASSWORD, typed(A.totp(secret), form))
            self.assertEqual((code, j.get('account', {}).get('id')), (200, 'digit-2'), (form, j))
            self.db('delete from altiora_login_attempts')

    def test_the_audit_log_and_a_new_username(self):
        admin = self.make('simon', 'admin')
        answers = []
        for n, form in enumerate(FORMS):
            code, j, _ = self.call('POST', '/api/manage/log', {'kind': 'changes', 'from': typed(DAY.isoformat(), form), 'to': typed(DAY.isoformat(), form)}, session=admin)
            self.assertEqual(code, 200, (form, j))
            answers.append([r['id'] for r in j['rows']])
            code, j, _ = self.call('POST', '/api/manage/members', {'name': 'Synthetic %s' % form, 'username': typed('digits-%d' % (n + 10), form)}, session=admin)
            self.assertEqual((code, j.get('member_id')), (200, 'digits-%d' % (n + 10)), j)
        self.assertGreater(len(answers[0]), 0)
        self.assertEqual([a[-len(answers[0]):] for a in answers], [answers[0]] * 3)

    def test_an_input_sheet_from_upload_to_saved_listing(self):
        admin = self.make('simon', 'admin')
        base, saved = _listing('from-a-sheet'), []
        for n, form in enumerate(FORMS):
            j = self.read(admin, [{
                'Id': typed('sheet-%d' % n, form), 'Title': 'Sheet listing %s' % 'abc'[n], 'Summary': base['summary'], 'Kind': 'Competition',
                'Provider': 'Synthetic provider', 'Where to apply': base['apply_url'], 'The page you checked': base['source_url'], 'Format': 'Online',
                'Youngest age': typed('14', form), 'Oldest age': typed('18', form), 'Deadline': 'A date', 'Deadline date': typed('2031-01-31', form),
                'Time': typed('9:30', form), 'Time zone the provider states': 'UTC', 'Evidence 1: what it proves': 'deadline',
                'Evidence 1: exact words from the page': 'Synthetic words', 'Evidence 1: page address': base['source_url']}])
            self.assertEqual((j['preview'][0]['ok'], j['preview'][0]['problems']), (True, []), (form, j['preview'][0]))
            self.assertEqual(self.bring(admin, j)[0], 200)
            rec = self.app.store.get_listing('sheet-%d' % n)['record']
            saved.append((rec['audience']['age_min'], rec['audience']['age_max'], rec['dates']['deadline']))
        self.assertEqual(saved, [(14, 18, {'date': '2031-01-31', 'time': '09:30', 'tz': 'UTC'})] * 3)


@unittest.skipIf(missing(), missing())
class InTheFinder(unittest.TestCase):

    def test_age_and_search_in_three_forms(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        p = tc.build('--preview')
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        httpd = serve(tc.out)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        got = drive(self, 'digits.js', part='finder', base='http://127.0.0.1:%d' % httpd.server_port, forms=FORMS)
        for what, answers in got['data'].items():
            self.assertEqual([answers[form] for form in FORMS], [answers['0-9']] * 3, what)
        self.assertLess(len(got['data']['age-390']['0-9']), len(got['data']['everything-390']['0-9']))
        self.assertGreater(len(got['data']['age-390']['0-9']), 0)


class InTheForms(BrowserArea):

    def test_codes_dates_times_ages_and_amounts_in_three_forms(self):
        for table in ('altiora_listing_history', 'altiora_listings', 'altiora_events', 'altiora_listing_drafts'):
            self.db('delete from ' + table)
        self.app.store.put_member('digit-3', {'id': 'digit-3', 'name': 'Synthetic Digit', 'status': 'card', 'focus': []}, {})
        for width in (390, 1440):
            self.make('digit-3', 'admin', two_step=False)
            session = self.sign_in('digit-3', TA.PASSWORD)[2]
            secret = self.call('POST', '/api/account/two-step/start', session=session)[1]['secret']
            self.assertEqual(self.call('POST', '/api/account/two-step/confirm', {'code': A.totp(secret)}, session=session)[0], 200)
            for form in FORMS:
                self.app.store.put_listing('edit-%s-%d' % (form.lower().replace('0-9', 'plain'), width),
                                           _listing('edit-%s-%d' % (form.lower().replace('0-9', 'plain'), width), title='To edit'), 'member', 'account:digit-3', 'added')
            self.db("update altiora_accounts set totp_last = null where id = 'digit-3'")
            self.db('delete from altiora_login_attempts')
            got = self.drive('digits.js', part='forms', width=width, forms=FORMS, username='digit-3', password=TA.PASSWORD, secret=secret,
                             session=session, today=DAY.isoformat())
            for what in ('typed', 'edited'):
                answers = got['data'][what]
                self.assertEqual([answers[form] for form in FORMS], [answers['0-9']] * 3, what)
            self.assertEqual(got['data']['typed']['0-9'], {'age_min': 14, 'age_max': 18, 'deadline': {'date': '2031-01-31', 'time': '09:30', 'tz': 'UTC'}})
            self.assertEqual(got['data']['edited']['0-9'], {'age_min': 15, 'age_max': 21, 'amount': 1250.5, 'starts': '2031-09-01',
                                                          'deadline': {'date': '2031-02-28', 'time': '18:00', 'tz': 'UTC'}})
