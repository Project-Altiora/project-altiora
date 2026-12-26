"""The checks behind member accounts and member edits, without a database: password storage and rules,
two-step codes, and what a profile or listing may contain."""
import os
import re
import time
import unittest

from altiora import accounts as A
from altiora import safety as S

DISGUISED = ['https://evil.example%s.linkedin.com/in/x' % c for c in ('\\', '%5c', '%2f', '%23', '%00', '|', '<', '>', '^', '\x7f', '\x01', '\uff3c')] + [
    'https://evil.example\\@linkedin.com/in/x', 'https://\\evil.example/.linkedin.com', 'https://evil.example\\.github.com/x']


class Passwords(unittest.TestCase):
    def test_a_password_is_stored_salted_and_checked(self):
        a, b = A.hash_password('a long synthetic passphrase'), A.hash_password('a long synthetic passphrase')
        self.assertNotEqual(a, b)
        self.assertTrue(a.startswith('scrypt$32768$8$1$'))
        self.assertNotIn('passphrase', a)
        self.assertTrue(A.verify_password('a long synthetic passphrase', a))
        self.assertFalse(A.verify_password('a long synthetic passphrasf', a))
        self.assertFalse(A.verify_password('anything', None))
        self.assertFalse(A.verify_password('x' * 1000, a))

    def test_weak_passwords_are_refused_with_a_reason(self):
        for pw in ('short', 'password12345', 'aaaaaaaaaaaaaaa', 'ney-is-my-name-ok', None):
            self.assertTrue(A.password_problem(pw, 'ney'), pw)
        self.assertIsNone(A.password_problem('a long synthetic passphrase', 'ney'))


class TwoStep(unittest.TestCase):
    def test_codes_match_the_published_test_vector(self):
        # RFC 6238 appendix B, SHA-1, secret "12345678901234567890", last 6 digits
        import base64
        secret = base64.b32encode(b'12345678901234567890').decode()
        self.assertEqual(A.totp(secret, at=59), '287082')
        self.assertEqual(A.totp(secret, at=1111111109), '081804')

    def test_a_code_from_the_step_before_or_after_is_accepted_and_others_are_not(self):
        secret = A.new_totp_secret()
        now = time.time()
        for d in (-30, 0, 30):
            self.assertIsNotNone(A.totp_match(secret, A.totp(secret, now + d), at=now))
        self.assertIsNone(A.totp_match(secret, A.totp(secret, now + 120), at=now))
        self.assertIsNone(A.totp_match(secret, 'abcdef', at=now))
        self.assertTrue(A.otpauth_uri(secret, 'ney').startswith('otpauth://totp/Altiora%3Aney?secret='))


class Profiles(unittest.TestCase):
    def base(self, **kw):
        v = {'name': 'Synthetic', 'statement': 'A synthetic statement long enough to pass.', 'bio': ''}
        v.update(kw)
        return v

    def test_contact_details_in_text_are_refused(self):
        for field, text in (('bio', 'Call +974 5555 1234'), ('bio', 'my number is 01001234567'),
                            ('statement', 'Write to synthetic@example.org about the club'),
                            ('activities', ['Reach me on 0100 123 4567'])):
            clean, errors, flags = S.clean_profile(self.base(**{field: text}))
            self.assertIn(field, errors, text)

    def test_years_and_ordinary_numbers_are_not_phone_numbers(self):
        clean, errors, flags = S.clean_profile(self.base(bio='Class of 2026-2027, top 10 in 2025, scored 1450.'))
        self.assertEqual(errors, {})

    def test_addresses_and_flag_words_wait_for_an_editor(self):
        clean, errors, flags = S.clean_profile(self.base(bio='I live at 12 Synthetic Street.'))
        self.assertEqual(errors, {})
        self.assertTrue(any('address' in f for f in flags))
        clean, errors, flags = S.clean_profile(self.base(statement='This synthetic statement is about crypto trading.'))
        self.assertTrue(any('crypto' in f for f in flags))

    def test_links_only_to_allowed_kinds_of_site(self):
        self.assertEqual(S.link_kind('https://eg.linkedin.com/in/x')[0], 'LinkedIn')
        self.assertEqual(S.link_kind('https://github.com/x')[0], 'GitHub')
        self.assertEqual(S.link_kind('https://www.instagram.com/x')[0], 'Instagram')
        self.assertEqual(S.link_kind('https://synthetic.example/me')[0], 'website')
        for bad in ('http://github.com/x', 'https://bit.ly/x', 'https://1.2.3.4/x', 'https://user:pw@github.com/',
                    'https://github.com:8443/x', 'javascript:alert(1)', 'https://localhost/'):
            self.assertIsNone(S.link_kind(bad)[0], bad)

    def test_a_link_never_says_linkedin_and_opens_another_site(self):
        for url in DISGUISED:
            with self.subTest(url=url):
                self.assertEqual(S.link_kind(url), (None, 'That link cannot be used.'))
                clean, errors, flags = S.clean_profile(self.base(contact={'links': [{'url': url, 'show': True}]}))
                self.assertEqual((clean['contact']['links'], errors['links']), ([], 'That link cannot be used.'))
        for url, kind in (('https://LinkedIn.com/in/x', 'LinkedIn'), ('https://github.com/x/%5C..%2F', 'GitHub'), ('https://m\u00fcnchen.example/ich', 'website'),
                          ('https://\u0645\u062b\u0627\u0644.example/', 'website'), ('https://linkedin.com.evil.example/', 'website')):
            self.assertEqual(S.link_kind(url), (kind, None), url)

    def test_email_needs_the_own_address_box_and_is_hidden_unless_chosen(self):
        clean, errors, flags = S.clean_profile(self.base(contact={'email': {'value': 'a@example.org'}}))
        self.assertIn('email', errors)
        clean, errors, flags = S.clean_profile(self.base(contact={'email': {'value': 'a@example.org', 'mine': True}}))
        self.assertEqual((errors, clean['contact']['email']), ({}, {'value': 'a@example.org', 'show': False}))

    def test_limits_on_activities_and_links(self):
        clean, errors, flags = S.clean_profile(self.base(activities=['x'] * 9))
        self.assertIn('activities', errors)
        clean, errors, flags = S.clean_profile(self.base(contact={'links': [{'url': 'https://github.com/x'}] * 5}))
        self.assertIn('links', errors)

    def test_hidden_control_characters_are_removed(self):
        clean, errors, flags = S.clean_profile(self.base(name='Syn\u202ethetic\u0000'))
        self.assertEqual(clean['name'], 'Synthetic')


if __name__ == '__main__':
    unittest.main()


class AccountPages(unittest.TestCase):
    def test_the_account_pages_are_built_only_when_switched_on(self):
        from tests.helpers import TempContent
        tc = TempContent()
        try:
            tc.disable_accounts()
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            self.assertFalse(os.path.exists(os.path.join(tc.out, 'account')))
            p = tc.build(env={'ALTIORA_ENABLE': 'accounts'})
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            for rel in ('account/index.html', 'account/setup/index.html'):
                page = open(os.path.join(tc.out, rel), encoding='utf-8').read()
                self.assertIn('noindex', page)
                self.assertIn('account.', page)
            self.assertNotIn('account/', open(os.path.join(tc.out, 'sitemap.xml'), encoding='utf-8').read())
        finally:
            tc.cleanup()

    def test_team_cards_show_chosen_links_and_activities_and_buttons_only_when_switched_on(self):
        import json
        from tests.helpers import TempContent
        tc = TempContent()
        try:
            tc.disable_accounts()
            rec = {'id': 'ney', 'name': 'Ney', 'status': 'published', 'statement': 'A synthetic statement long enough.',
                   'activities': ['Synthetic club'], 'email_shown': True,
                   'links': [{'url': 'https://github.com/synthetic', 'kind': 'GitHub'}, {'url': DISGUISED[0], 'kind': 'LinkedIn'}, {'url': 'https://synthetic.example/', 'kind': 'GitHub'}]}
            with open(tc.path('members', 'ney.json'), 'w', encoding='utf-8') as f:
                json.dump(rec, f)
            self.assertEqual(tc.build().returncode, 0)
            team = open(os.path.join(tc.out, 'team', 'index.html'), encoding='utf-8').read()
            self.assertIn('Synthetic club', team)
            self.assertIn('href="https://github.com/synthetic" rel="nofollow noopener noreferrer"', team)
            links = re.findall(r'<a href="([^"]+)" rel="nofollow[^>]*>([^<]+)</a>', team)
            self.assertEqual(links, [('https://github.com/synthetic', 'GitHub'), ('https://synthetic.example/', 'Website')])
            self.assertNotIn('data-show-email', team)
            self.assertEqual(tc.build(env={'ALTIORA_ENABLE': 'accounts'}).returncode, 0)
            team = open(os.path.join(tc.out, 'team', 'index.html'), encoding='utf-8').read()
            self.assertIn('data-show-email="ney"', team)
            self.assertNotIn('data-report', team)
            self.assertNotIn('@', team.split('<main')[1].split('</main>')[0].replace('@context', ''))
        finally:
            tc.cleanup()
