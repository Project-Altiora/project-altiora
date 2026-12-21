"""Member accounts, their safeguards, profile editing, self-verified listings, the AI import and the editors'
tools. These need PostgreSQL: set ALTIORA_TEST_DATABASE_URL (see test_server.py). Each class works in a
schema of its own. Every listing and profile here is synthetic and exists only in the tests."""
import base64
import datetime
import json
import os
import unittest

import tests.test_server as T
from tests.helpers import REPO, fixture, load
from altiora import accounts as A
from altiora import api

T_DB = T.TEST_DB


@unittest.skipUnless(T_DB, 'set ALTIORA_TEST_DATABASE_URL to run the member account tests')
class Base(T.Server):
    backend = 'database'

    def setUp(self):
        super().setUp()
        import psycopg
        with psycopg.connect(T_DB, autocommit=True, options='-c search_path=%s' % self.schema) as c:
            c.execute('delete from altiora_login_attempts')

    # ------------------------------------------------------------------ helpers
    def call(self, method, path, body=None, session=None, token=None, admin=False, origin=True, headers=None):
        h = dict(headers or {})
        if origin:
            h['Origin'] = 'http://127.0.0.1:%d' % self.port
        if session:
            h['Cookie'] = '%s=%s' % (api.COOKIE, session)
        if token:
            h['Authorization'] = 'Bearer ' + token
        if admin:
            h['X-Admin-Token'] = T.ADMIN
        return self.req(method, path, body if body is not None else ({} if method == 'POST' else None), headers=h)

    def account(self, member_id, role='member', password='a long synthetic passphrase'):
        st, j, _ = self.call('POST', '/api/admin/accounts', {'member_id': member_id, 'role': role}, admin=True)
        self.assertEqual(st, 200, j)
        token = j['path'].split('#t=')[1]
        st, j, _ = self.call('POST', '/api/account/setup', {'password': password}, token=token)
        self.assertEqual(st, 200, j)
        return token

    def sign_in(self, user, password='a long synthetic passphrase', code=None):
        body = {'username': user, 'password': password}
        if code:
            body['code'] = code
        st, j, r = self.call('POST', '/api/account/sign-in', body)
        cookie = r.getheader('Set-Cookie') or ''
        token = cookie.split(';')[0].split('=', 1)[1] if st == 200 else None
        return st, j, token, cookie

    def editor(self, member_id, role='editor'):
        self.account(member_id, role)
        st, j, s, _ = self.sign_in(member_id)
        self.assertEqual(st, 200, j)
        st, j, _ = self.call('POST', '/api/account/two-step/start', session=s)
        secret = j['secret']
        st, j, _ = self.call('POST', '/api/account/two-step/confirm', {'code': A.totp(secret)}, session=s)
        self.assertEqual(st, 200, j)
        return s, secret

    def db(self, sql, args=()):
        import psycopg
        with psycopg.connect(T_DB, autocommit=True, options='-c search_path=%s' % self.schema) as c:
            cur = c.execute(sql, args)
            return cur.fetchall() if cur.description else None


def _skip_inherited(cls):
    for name in dir(T.Server):
        if name.startswith('test_') and name not in cls.__dict__:
            setattr(cls, name, None)
    return cls


# ====================================================================================== account security
@_skip_inherited
class Accounts(Base):

    def test_a_setup_link_works_once_and_never_stores_the_link_or_the_password(self):
        st, j, _ = self.call('POST', '/api/admin/accounts', {'member_id': 'ney'}, admin=True)
        self.assertEqual(st, 200, j)
        token = j['path'].split('#t=')[1]
        st, j, _ = self.call('GET', '/api/account/setup', token=token)
        self.assertEqual((st, j['username']), (200, 'ney'))
        st, j, _ = self.call('POST', '/api/account/setup', {'password': 'short'}, token=token)
        self.assertEqual(st, 422)
        st, j, _ = self.call('POST', '/api/account/setup', {'password': 'password12345'}, token=token)
        self.assertEqual(st, 422, j)
        st, j, _ = self.call('POST', '/api/account/setup', {'password': 'a long synthetic passphrase'}, token=token)
        self.assertEqual(st, 200, j)
        st, j, _ = self.call('POST', '/api/account/setup', {'password': 'another long passphrase'}, token=token)
        self.assertEqual((st, j['reason']), (403, 'used'))
        everything = json.dumps(self.db('select row_to_json(t)::text from altiora_accounts t') +
                                self.db('select row_to_json(t)::text from altiora_account_links t') +
                                self.db('select row_to_json(t)::text from altiora_events t'))
        self.assertNotIn(token, everything)
        self.assertNotIn('a long synthetic passphrase', everything)
        self.assertIn('scrypt$', everything)

    def test_a_new_setup_link_switches_off_the_old_one_and_links_expire(self):
        st, j, _ = self.call('POST', '/api/admin/accounts', {'member_id': 'sophia'}, admin=True)
        first = j['path'].split('#t=')[1]
        st, j, _ = self.call('POST', '/api/admin/accounts/sophia/setup-link', admin=True)
        second = j['path'].split('#t=')[1]
        self.assertEqual(self.call('GET', '/api/account/setup', token=first)[1]['reason'], 'revoked')
        self.assertEqual(self.call('GET', '/api/account/setup', token=second)[0], 200)
        self.db("update altiora_account_links set expires = now() - interval '1 minute'")
        self.assertEqual(self.call('GET', '/api/account/setup', token=second)[1]['reason'], 'expired')

    def test_accounts_are_only_for_cards_on_the_team_list(self):
        st, j, _ = self.call('POST', '/api/admin/accounts', {'member_id': 'nobody-here'}, admin=True)
        self.assertEqual(st, 422)
        st, j, _ = self.call('POST', '/api/admin/accounts', {'member_id': 'simon', 'role': 'owner'}, admin=True)
        self.assertEqual(st, 422)
        st, j, _ = self.call('POST', '/api/admin/accounts', {'member_id': 'simon'})
        self.assertEqual(st, 401)

    def test_sign_in_sets_a_safe_cookie_and_wrong_answers_say_the_same_thing(self):
        self.account('michalina')
        st, j, s, cookie = self.sign_in('michalina')
        self.assertEqual(st, 200, j)
        for flag in ('HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/'):
            self.assertIn(flag, cookie)
        self.assertTrue(cookie.startswith('__Host-'))
        self.assertEqual(self.call('GET', '/api/account/me', session=s)[1]['account']['id'], 'michalina')
        wrong = self.sign_in('michalina', 'not the right password at all')[1]['error']
        unknown = self.sign_in('nobody-at-all', 'not the right password at all')[1]['error']
        self.assertEqual(wrong, unknown)
        self.assertEqual(self.call('GET', '/api/account/me')[0], 401)
        self.assertNotIn('password_hash', json.dumps(self.call('GET', '/api/account/me', session=s)[1]))

    def test_five_wrong_passwords_lock_the_account_for_fifteen_minutes(self):
        self.account('agastya')
        for _ in range(5):
            self.assertEqual(self.sign_in('agastya', 'not the right password at all')[0], 401)
        st, j, s, _ = self.sign_in('agastya')
        self.assertEqual(st, 429, j)
        self.assertIn('15 minutes', j['error'])
        self.db("update altiora_login_attempts set at = at - interval '16 minutes'")
        self.assertEqual(self.sign_in('agastya')[0], 200)

    def test_one_connection_gets_twenty_tries_an_hour(self):
        for i in range(20):
            self.sign_in('guess-%d' % i, 'not the right password at all')
        self.assertEqual(self.sign_in('guess-x')[0], 429)

    def test_changes_must_come_from_the_site_itself(self):
        self.account('maven')
        st, j, _ = self.call('POST', '/api/account/sign-in', {'username': 'maven', 'password': 'a long synthetic passphrase'},
                             origin=False)
        self.assertEqual(st, 403)
        st, j, _ = self.call('POST', '/api/account/sign-in', {'username': 'maven', 'password': 'a long synthetic passphrase'},
                             headers={'Origin': 'https://evil.example'}, origin=False)
        self.assertEqual(st, 403)

    def test_two_step_codes_work_once_and_are_needed_at_every_sign_in(self):
        s, secret = self.editor('jerry')
        st, j, _, _ = self.sign_in('jerry')
        self.assertEqual((st, j.get('needs_code')), (401, True))
        self.assertEqual(self.sign_in('jerry', code='000000')[0] if A.totp(secret) != '000000' else 401, 401)
        code = A.totp(secret, at=datetime.datetime.now().timestamp() + 30)
        self.assertEqual(self.sign_in('jerry', code=code)[0], 200)
        self.assertEqual(self.sign_in('jerry', code=code)[0], 401)          # the same code twice is refused

    def test_editors_need_two_step_sign_in_and_cannot_turn_it_off(self):
        self.account('neer', 'editor')
        st, j, s, _ = self.sign_in('neer')
        self.assertTrue(j['needs_two_step'])
        st, j, _ = self.call('GET', '/api/editor/queue', session=s)
        self.assertEqual((st, j.get('needs_two_step')), (403, True))
        st, j, _ = self.call('POST', '/api/account/two-step/start', session=s)
        self.call('POST', '/api/account/two-step/confirm', {'code': A.totp(j['secret'])}, session=s)
        self.assertEqual(self.call('GET', '/api/editor/queue', session=s)[0], 200)
        st, j, _ = self.call('POST', '/api/account/two-step/off', {'password': 'a long synthetic passphrase'}, session=s)
        self.assertEqual(st, 403)

    def test_members_cannot_use_the_editors_tools(self):
        self.account('amaroo')
        s = self.sign_in('amaroo')[2]
        self.assertEqual(self.call('GET', '/api/editor/queue', session=s)[0], 403)
        self.assertEqual(self.call('POST', '/api/editor/profiles/ney/hide', session=s)[0], 403)

    def test_suspending_ends_every_session_at_once(self):
        self.account('nidhi')
        s1, s2 = self.sign_in('nidhi')[2], self.sign_in('nidhi')[2]
        self.assertEqual(self.call('POST', '/api/admin/accounts/nidhi/suspend', {'reason': 'test'}, admin=True)[0], 200)
        for s in (s1, s2):
            self.assertEqual(self.call('GET', '/api/account/me', session=s)[0], 401)
        self.assertEqual(self.sign_in('nidhi')[0], 401)
        self.call('POST', '/api/admin/accounts/nidhi/restore', admin=True)
        self.assertEqual(self.sign_in('nidhi')[0], 200)

    def test_changing_the_password_signs_out_everywhere_else(self):
        self.account('victoria')
        keep, other = self.sign_in('victoria')[2], self.sign_in('victoria')[2]
        st, j, _ = self.call('POST', '/api/account/password', {'current': 'a long synthetic passphrase',
                                                                'new': 'a brand new synthetic passphrase'}, session=keep)
        self.assertEqual(st, 200, j)
        self.assertEqual(self.call('GET', '/api/account/me', session=keep)[0], 200)
        self.assertEqual(self.call('GET', '/api/account/me', session=other)[0], 401)
        self.call('POST', '/api/account/sign-out', session=keep)
        self.assertEqual(self.call('GET', '/api/account/me', session=keep)[0], 401)

    def test_every_account_change_is_in_the_audit_log_without_secrets(self):
        self.account('kole')
        self.sign_in('kole')
        self.sign_in('kole', 'not the right password at all')
        events = [e['event'] for e in self.app.store.events()]
        self.assertNotIn('a long synthetic passphrase', json.dumps(self.app.store.events()))
        for e in ('account-created', 'setup-link-created', 'password-set', 'sign-in', 'sign-in-failed'):
            self.assertIn(e, events)


# ====================================================================================== profiles
def _values(**kw):
    v = {'name': 'Synthetic Member', 'statement': 'A synthetic statement long enough to pass the checks.',
         'bio': 'A synthetic introduction.', 'activities': ['Robotics club', 'Debate team'],
         'contact': {'email': {'value': 'synthetic.member@example.org', 'show': True, 'mine': True},
                     'links': [{'url': 'https://www.linkedin.com/in/synthetic', 'show': True}]}}
    v.update(kw)
    return v


@_skip_inherited
class Profiles(Base):

    def test_a_clean_edit_goes_live_at_once_with_activities_and_links(self):
        self.account('vidushi')
        s = self.sign_in('vidushi')[2]
        st, j, _ = self.call('POST', '/api/account/profile', {'values': _values()}, session=s)
        self.assertEqual(st, 422, j)                   # the consent box first
        st, j, _ = self.call('POST', '/api/account/profile', {'consent': True, 'values': _values()}, session=s)
        self.assertEqual((st, j['live']), (200, True), j)
        m = self.app.store.get_member('vidushi')
        self.assertEqual(m['activities'], ['Robotics club', 'Debate team'])
        self.assertEqual(m['contact']['links'][0]['kind'], 'LinkedIn')

    def test_the_email_is_never_written_for_the_build_and_shows_only_on_request(self):
        self.account('kimberly')
        s = self.sign_in('kimberly')[2]
        self.call('POST', '/api/account/profile', {'consent': True, 'values': _values()}, session=s)
        folder, cleanup = self.app.store.materialize(self.tc.content)
        try:
            text = ''.join(open(os.path.join(dp, f), encoding='utf-8', errors='ignore').read()
                           for dp, _, fs in os.walk(folder) for f in fs if f.endswith('.json'))
            self.assertNotIn('synthetic.member@example.org', text)
            self.assertIn('linkedin.com/in/synthetic', text)
        finally:
            cleanup()
        st, j, _ = self.call('GET', '/api/profile/kimberly/email')
        self.assertEqual((st, j['email']), (200, 'synthetic.member@example.org'))
        self.call('POST', '/api/account/profile', {'consent': True, 'values': _values(contact={'email': {
            'value': 'synthetic.member@example.org', 'show': False, 'mine': True}})}, session=s)
        self.assertEqual(self.call('GET', '/api/profile/kimberly/email')[0], 404)

    def test_asking_for_emails_is_limited_per_connection(self):
        for _ in range(api.EMAIL_REVEALS_PER_HOUR):
            self.call('GET', '/api/profile/someone/email')
        self.assertEqual(self.call('GET', '/api/profile/someone/email')[0], 429)

    def test_phone_numbers_emails_in_text_and_unknown_links_are_refused(self):
        self.account('sam')
        s = self.sign_in('sam')[2]
        card = self.app.store.get_member('sam')
        for bad in (_values(bio='Call me on +20 100 123 4567'), _values(statement='Write to me at hello@example.org please, any time'),
                    _values(contact={'links': [{'url': 'https://bit.ly/x', 'show': True}]}),
                    _values(contact={'links': [{'url': 'http://example.org', 'show': True}]}),
                    _values(contact={'email': {'value': 'synthetic.member@example.org', 'show': True}})):
            st, j, _ = self.call('POST', '/api/account/profile', {'consent': True, 'values': bad}, session=s)
            self.assertEqual(st, 422, (bad, j))
        self.assertEqual(self.app.store.get_member('sam'), card)

    def test_flagged_words_and_personal_websites_wait_for_an_editor(self):
        self.account('ney')
        s = self.sign_in('ney')[2]
        self.call('POST', '/api/account/profile', {'consent': True, 'values': _values()}, session=s)
        before = self.app.store.get_member('ney')['statement']
        st, j, _ = self.call('POST', '/api/account/profile',
                             {'values': _values(statement='This synthetic statement says shit to trigger the check.')}, session=s)
        self.assertEqual((st, j['live']), (200, False), j)
        self.assertEqual(self.app.store.get_member('ney')['statement'], before)
        st, j, _ = self.call('POST', '/api/account/profile', {'consent': True, 'values': _values(contact={'links': [
            {'url': 'https://synthetic-site.example', 'show': True}]})}, session=s)
        self.assertEqual(j['live'], False)

    def test_new_pictures_always_wait_for_an_editor_and_an_editor_approves_them(self):
        self.account('simon')
        s = self.sign_in('simon')[2]
        self.call('POST', '/api/account/profile', {'consent': True, 'values': _values()}, session=s)
        pics = {'full': base64.b64encode(fixture('avatar-512-exif.webp')).decode(),
                'small': base64.b64encode(fixture('avatar-128-exif.webp')).decode()}
        st, j, _ = self.call('POST', '/api/account/photo', pics, session=s)
        self.assertEqual((st, j['live']), (200, False), j)
        self.assertNotIn('photo', self.app.store.get_member('simon'))
        es, _ = self.editor('sophia')
        queue = self.call('GET', '/api/editor/queue', session=es)[1]
        sid = [x for x in queue['profiles_waiting'] if x['member_id'] == 'simon'][0]['id']
        st, j, _ = self.call('POST', '/api/editor/submissions/%s/approve' % sid, session=es)
        self.assertEqual(st, 200, j)
        m = self.app.store.get_member('simon')
        self.assertTrue(m.get('photo'))
        self.assertEqual(m['activities'], ['Robotics club', 'Debate team'])     # the words stayed as they were

    def test_editors_hide_a_field_or_a_profile_and_restore_an_earlier_version(self):
        es, _ = self.editor('kole')
        self.account('maven')
        s = self.sign_in('maven')[2]
        self.call('POST', '/api/account/profile', {'consent': True, 'values': _values(statement='The first synthetic statement, kept.')}, session=s)
        self.call('POST', '/api/account/profile', {'consent': True, 'values': _values(statement='A second synthetic statement replacing it.')}, session=s)
        self.assertEqual(self.call('POST', '/api/editor/profiles/maven/hide', {'field': 'links'}, session=es)[0], 200)
        folder, cleanup = self.app.store.materialize(self.tc.content)
        try:
            self.assertNotIn('links', load(os.path.join(folder, 'members', 'maven.json')))
        finally:
            cleanup()
        self.call('POST', '/api/editor/profiles/maven/hide', session=es)
        folder, cleanup = self.app.store.materialize(self.tc.content)
        try:
            self.assertEqual(load(os.path.join(folder, 'members', 'maven.json'))['status'], 'hidden')
        finally:
            cleanup()
        self.assertEqual(self.call('GET', '/api/profile/maven/email')[0], 404)
        hist = [h for h in self.app.store.member_history('maven') if h['record'].get('statement') == 'The first synthetic statement, kept.']
        st, j, _ = self.call('POST', '/api/editor/profiles/maven/restore', {'history_id': hist[0]['id']}, session=es)
        self.assertEqual(st, 200, j)
        self.assertEqual(self.app.store.get_member('maven')['statement'], 'The first synthetic statement, kept.')

    def test_reports_reach_the_editors_and_hide_nothing_by_themselves(self):
        self.account('jerry')
        s = self.sign_in('jerry')[2]
        self.call('POST', '/api/account/profile', {'consent': True, 'values': _values()}, session=s)
        st, j, _ = self.call('POST', '/api/report', {'kind': 'profile', 'target': 'jerry', 'reason': 'This is a synthetic report.'})
        self.assertEqual(st, 200, j)
        self.assertEqual(self.app.store.get_member('jerry').get('hidden'), None)
        es, _ = self.editor('neer')
        reports = self.call('GET', '/api/editor/queue', session=es)[1]['reports']
        self.assertEqual([r['target'] for r in reports], ['jerry'])
        self.assertEqual(self.call('POST', '/api/editor/reports/%d/close' % reports[0]['id'], session=es)[0], 200)
        self.assertEqual(self.call('POST', '/api/report', {'kind': 'profile', 'target': 'nobody', 'reason': 'Nothing here to report.'})[0], 404)


# ====================================================================================== listings
def _listing(lid='synthetic-listing', **kw):
    r = load(os.path.join(REPO, 'content', 'opportunities', 'harvard-cs50x.json'))
    r.update(id=lid, title='Synthetic listing for the tests', evidence=[{'fact': 'test', 'quote': 'synthetic', 'url': r['source_url']}])
    r.update(kw)
    return r


@_skip_inherited
class Listings(Base):

    def test_a_member_adds_and_verifies_a_listing_and_it_is_live_with_a_recheck_date(self):
        self.account('agastya')
        s = self.sign_in('agastya')[2]
        st, j, _ = self.call('POST', '/api/listings', {'record': _listing(), 'verify': True}, session=s)
        self.assertEqual(st, 422)                      # the confirmation box is required
        st, j, _ = self.call('POST', '/api/listings', {'record': _listing(), 'verify': True, 'confirm': True}, session=s)
        self.assertEqual(st, 200, j)
        rec = j['listing']['record']
        self.assertEqual((j['listing']['status'], rec['checks']['human_checked_by']), ('published', 'agastya'))
        self.assertEqual(rec['checks']['human_checked_on'], datetime.date.today().isoformat())
        self.assertLessEqual(datetime.date.fromisoformat(rec['checks']['next_check_by']),
                             datetime.date.today() + datetime.timedelta(days=90))
        folder, cleanup = self.app.store.materialize(self.tc.content)
        try:
            self.assertEqual(load(os.path.join(folder, 'opportunities', 'synthetic-listing.json'))['status'], 'published')
        finally:
            cleanup()

    def test_a_listing_must_follow_the_same_rules_as_the_files(self):
        self.account('sophia')
        s = self.sign_in('sophia')[2]
        for bad in (_listing('no-evidence', evidence=[]), _listing('not-https', source_url='http://example.org'),
                    _listing('no-tz', dates={'deadline': {'date': '2027-03-01'}, 'rolling': False})):
            st, j, _ = self.call('POST', '/api/listings', {'record': bad, 'verify': True, 'confirm': True}, session=s)
            self.assertEqual(st, 422, (bad['id'], j))
        st, j, _ = self.call('POST', '/api/listings', {'record': _listing('Bad Id!')}, session=s)
        self.assertEqual(st, 422)

    def test_without_verifying_it_waits_and_any_member_can_verify_it(self):
        self.account('kole')
        self.account('maven')
        a, b = self.sign_in('kole')[2], self.sign_in('maven')[2]
        st, j, _ = self.call('POST', '/api/listings', {'record': _listing('waiting-listing')}, session=a)
        self.assertEqual(j['listing']['status'], 'review')
        self.assertIn('waiting-listing', [x['id'] for x in self.call('GET', '/api/listings/queue', session=b)[1]['listings']])
        st, j, _ = self.call('POST', '/api/listings/waiting-listing/verify', {'confirm': True, 'version': 1}, session=b)
        self.assertEqual((st, j['listing']['status'], j['listing']['verified_by']), (200, 'published', 'maven'))

    def test_only_the_owner_or_an_editor_edits_and_two_edits_at_once_do_not_overwrite(self):
        self.account('nidhi')
        self.account('victoria')
        a, b = self.sign_in('nidhi')[2], self.sign_in('victoria')[2]
        self.call('POST', '/api/listings', {'record': _listing('owned-listing')}, session=a)
        st, j, _ = self.call('POST', '/api/listings/owned-listing', {'record': _listing('owned-listing'), 'version': 1}, session=b)
        self.assertEqual(st, 403)
        st, j, _ = self.call('POST', '/api/listings/owned-listing', {'record': _listing('owned-listing', summary='Edited once.'),
                                                                    'version': 1}, session=a)
        self.assertEqual(st, 200, j)
        st, j, _ = self.call('POST', '/api/listings/owned-listing', {'record': _listing('owned-listing', summary='Stale edit.'),
                                                                    'version': 1}, session=a)
        self.assertEqual(st, 409)
        self.assertEqual(self.app.store.get_listing('owned-listing')['record']['summary'], 'Edited once.')

    def test_flagged_listings_wait_for_an_editor_even_when_verified(self):
        self.account('vidushi')
        s = self.sign_in('vidushi')[2]
        st, j, _ = self.call('POST', '/api/listings', {'record': _listing('flagged-listing', summary='Win crypto in this giveaway.'),
                                                       'verify': True, 'confirm': True}, session=s)
        self.assertEqual((st, j['listing']['status']), (200, 'review'), j)
        self.assertIn('Waits for an editor', j['listing']['note'])

    def test_the_daily_check_hides_listings_past_their_deadline_or_overdue_for_a_check(self):
        self.account('kimberly')
        s = self.sign_in('kimberly')[2]
        dated = _listing('dated-listing', dates={'opens': None, 'deadline': {'date': '2030-01-15', 'time': '23:59', 'tz': 'UTC'},
                                                 'rolling': False, 'starts': None, 'ends': None, 'notes': ''})
        self.call('POST', '/api/listings', {'record': dated, 'verify': True, 'confirm': True}, session=s)
        self.call('POST', '/api/listings', {'record': _listing('rolling-listing'), 'verify': True, 'confirm': True}, session=s)
        self.assertEqual(self.app.sweep_listings(datetime.date.today()), 0)
        self.assertGreaterEqual(self.app.sweep_listings(datetime.date.today() + datetime.timedelta(days=91)), 1)
        self.assertEqual(self.app.store.get_listing('rolling-listing')['status'], 'review')
        self.assertIn('overdue', self.app.store.get_listing('rolling-listing')['note'])
        self.assertEqual(self.app.store.get_listing('dated-listing')['status'], 'review')   # its check is overdue too
        rec = self.app.store.get_listing('dated-listing')['record']
        rec = dict(rec, status='published', checks=dict(rec['checks'], human_checked_on='2026-12-19', next_check_by='2031-01-01'))
        self.app.store.put_listing('dated-listing', rec, 'member', 'test', 'test')
        self.assertEqual(self.app.sweep_listings(datetime.date(2030, 1, 10)), 0)
        self.assertEqual(self.app.sweep_listings(datetime.date(2030, 2, 1)), 1)
        self.assertIn('deadline passed', self.app.store.get_listing('dated-listing')['note'])

    def test_editors_hide_archive_and_restore_listings_with_every_version_kept(self):
        es, _ = self.editor('ney')
        self.account('amaroo')
        s = self.sign_in('amaroo')[2]
        self.call('POST', '/api/listings', {'record': _listing('restore-listing', summary='The good version.'),
                                            'verify': True, 'confirm': True}, session=s)
        self.call('POST', '/api/listings/restore-listing', {'record': _listing('restore-listing', summary='A bad edit.'),
                                                            'version': 1, 'verify': True, 'confirm': True}, session=s)
        self.assertEqual(self.call('POST', '/api/editor/listings/restore-listing/hide', session=es)[0], 200)
        self.assertEqual(self.app.store.get_listing('restore-listing')['status'], 'review')
        good = [h for h in self.app.store.listing_history('restore-listing') if h['record']['summary'] == 'The good version.'][0]
        st, j, _ = self.call('POST', '/api/editor/listings/restore-listing/restore', {'history_id': good['id']}, session=es)
        self.assertEqual(st, 200, j)
        got = self.app.store.get_listing('restore-listing')
        self.assertEqual((got['record']['summary'], got['status']), ('The good version.', 'review'))
        self.assertEqual(self.call('POST', '/api/editor/listings/restore-listing/archive', {'confirm': 'restore-listing'}, session=es)[0], 200)
        st, j, _ = self.call('POST', '/api/listings/restore-listing/verify', {'confirm': True, 'version': got['version'] + 1}, session=s)
        self.assertEqual(st, 409)

    def test_the_existing_files_import_once_with_every_field_kept(self):
        st, j, _ = self.call('POST', '/api/admin/listings/import-files', admin=True)
        self.assertEqual(st, 200, j)
        files = sorted(f[:-5] for f in os.listdir(self.tc.path('opportunities')) if f.endswith('.json') and not f.startswith('_'))
        self.assertEqual(sorted(j['imported'] + j['already_there']), files)
        for lid in files:
            self.assertEqual(self.app.store.get_listing(lid)['record'], load(self.tc.path('opportunities', lid + '.json')), lid)
        self.assertEqual(self.call('POST', '/api/admin/listings/import-files', admin=True)[1]['imported'], [])

    def test_ai_drafts_never_publish_and_copies_are_marked(self):
        self.call('POST', '/api/admin/listings/import-files', admin=True)
        drafts = [_listing('ai-draft-one', status='published', checks={'research_checked_on': '2026-12-18',
                                                                      'research_method': 'Read by an AI from the shared doc.',
                                                                      'human_checked_on': '2026-12-18', 'next_check_by': None}),
                  _listing('ai-draft-two', checks={'research_checked_on': '2026-12-18', 'research_method': ''}),
                  _listing('ai-draft-three', evidence=[])]
        st, j, _ = self.call('POST', '/api/admin/listings/import-ai', {'records': drafts}, admin=True)
        self.assertEqual((st, j['saved']), (200, ['ai-draft-one']), j)
        self.assertEqual(set(j['refused']), {'ai-draft-two', 'ai-draft-three'})
        got = self.app.store.get_listing('ai-draft-one')
        self.assertEqual((got['status'], got['record']['checks']['human_checked_on']), ('review', None))
        self.assertIn('Possible copy of ', got['note'])

    def test_a_bad_record_in_the_database_never_stops_the_build(self):
        rec = _listing('broken-listing')
        rec['type'] = 'not-a-type'
        self.app.store.put_listing('broken-listing', rec, 'member', 'test', 'test')
        folder, cleanup = self.app.store.materialize(self.tc.content)
        try:
            self.assertFalse(os.path.exists(os.path.join(folder, 'opportunities', 'broken-listing.json')))
            out = os.path.join(os.path.dirname(folder), 'site')
            import subprocess
            import sys
            p = subprocess.run([sys.executable, os.path.join(REPO, 'build.py'), '--content', folder, '--out', out],
                               capture_output=True, text=True, timeout=300)
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        finally:
            cleanup()


class WithoutDatabase(unittest.TestCase):
    def test_without_a_database_these_addresses_say_so_and_the_site_keeps_working(self):
        import tempfile
        from tests.helpers import TempContent
        from altiora.server import App
        tc = TempContent()
        try:
            app = App(tc.out, tempfile.mkdtemp(), tc.content, admin_token=T.ADMIN, build=False)
            sent = {}

            class H:
                headers = {}

                def json(self, code, data):
                    sent.update(code=code, data=data)
            api.dispatch(app, H(), 'GET', '/api/account/me', None)
            self.assertEqual(sent['code'], 503)
        finally:
            tc.cleanup()


del Base
