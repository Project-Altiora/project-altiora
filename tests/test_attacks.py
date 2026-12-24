"""The attacks people try first on a small site, one test each, so a later change cannot open a door again. Everything here
is synthetic. The parts that need accounts need PostgreSQL: set ALTIORA_TEST_DATABASE_URL (see test_server.py)."""
import base64
import collections
import http.client
import os
import re
import struct
import subprocess
import sys
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor

from tests.helpers import REPO, fixture, gradient, load
import tests.test_members as TM
from tests.test_members import _skip_inherited
from altiora import accounts as A
from altiora import images as I

PASSWORD = 'a long synthetic passphrase'
SCRIPT = b'<html><script>alert(1)</script></html>'


def at_once(n, fn):
    """fn(0) to fn(n - 1), all started at the same moment."""
    gate = threading.Barrier(n)

    def go(i):
        gate.wait()
        return fn(i)
    with ThreadPoolExecutor(n) as pool:
        return list(pool.map(go, range(n)))


# ====================================================================================== a file that is not a photo
class HiddenInAPicture(unittest.TestCase):

    def test_nothing_after_or_beside_the_picture_is_kept(self):
        webp, jpg = fixture('avatar-512-exif.webp'), fixture('avatar-128-exif.jpg')
        body = webp[8:] + b'HTML' + struct.pack('<I', len(SCRIPT)) + SCRIPT + b'\0' * (len(SCRIPT) & 1)
        for name, data in (('png', gradient(512) + SCRIPT), ('webp', b'RIFF' + struct.pack('<I', len(body)) + body),
                           ('webp, after the end', webp + SCRIPT), ('jpeg', jpg + SCRIPT)):
            with self.subTest(name):
                clean = I.inspect_and_clean(data, 400_000)[3]
                self.assertNotIn(b'<script', clean)
        self.assertEqual(I.inspect_and_clean(jpg + SCRIPT, 400_000)[3], I.inspect_and_clean(jpg, 400_000)[3])
        self.assertTrue(I.inspect_and_clean(jpg, 400_000)[3].endswith(b'\xff\xd9'))

    def test_a_jpeg_cut_short_is_refused(self):
        with self.assertRaises(I.ImageError):
            I.inspect_and_clean(fixture('avatar-128-exif.jpg')[:-40], 400_000)


@_skip_inherited
class Attacks(TM.Accounts.__bases__[0]):

    def setUp(self):
        super().setUp()
        for table in ('sessions', 'account_links', 'listings', 'accounts'):
            self.db('delete from altiora_' + table)

    def listing(self, lid, **extra):
        rec = load(os.path.join(REPO, 'content', 'opportunities', 'harvard-cs50x.json'))
        rec.pop('checks')
        return dict(rec, id=lid, **extra)

    # ---------------------------------------------------------------- guess the code; redeem it 100 times
    def test_many_guesses_at_the_same_moment_do_not_pass_the_limit(self):
        self.editor('sophia')
        self.db('delete from altiora_login_attempts')
        got = collections.Counter(at_once(12, lambda i: self.sign_in('sophia', PASSWORD, '%06d' % i)[0]))
        self.assertEqual(got, {401: A.FAILS_PER_ACCOUNT, 429: 12 - A.FAILS_PER_ACCOUNT})
        self.db('delete from altiora_login_attempts')
        got = collections.Counter(at_once(12, lambda i: self.sign_in('sophia', 'wrong password %d' % i)[0]))
        self.assertEqual(got[401], A.FAILS_PER_ACCOUNT)

    def test_the_right_password_without_the_code_is_not_a_wrong_try(self):
        s, secret = self.editor('sophia')
        self.db('delete from altiora_login_attempts')
        for _ in range(A.FAILS_PER_ACCOUNT + 1):
            st, j, _, _ = self.sign_in('sophia')
            self.assertEqual((st, j.get('needs_code')), (401, True))
        self.db('update altiora_accounts set totp_last = null')
        self.assertEqual(self.sign_in('sophia', PASSWORD, A.totp(secret))[0], 200)

    def test_a_setup_link_and_a_code_work_once_however_many_try_together(self):
        token = self.call('POST', '/api/admin/accounts', {'member_id': 'ney'}, admin=True)[1]['path'].split('#t=')[1]
        got = at_once(10, lambda i: self.call('POST', '/api/account/setup', {'password': '%s %d' % (PASSWORD, i)}, token=token)[0])
        self.assertEqual(got.count(200), 1)
        secret = self.editor('sophia')[1]
        self.db('update altiora_accounts set totp_last = null')
        self.db('delete from altiora_login_attempts')
        code = A.totp(secret)
        self.assertEqual(at_once(5, lambda i: self.sign_in('sophia', PASSWORD, code)[0]).count(200), 1)

    def test_a_session_left_open_cannot_be_used_to_guess_the_password(self):
        self.account('ney')
        s = self.sign_in('ney')[2]
        body = lambda i: {'current': 'wrong password %d' % i, 'new': 'another long passphrase'}
        got = [self.call('POST', '/api/account/password', body(i), session=s)[0] for i in range(A.FAILS_PER_ACCOUNT + 2)]
        self.assertEqual(got, [403] * A.FAILS_PER_ACCOUNT + [429, 429])
        self.assertEqual(self.call('POST', '/api/account/two-step/off', {'password': PASSWORD}, session=s)[0], 429)
        self.assertEqual(self.sign_in('ney')[0], 200, 'signing in is counted apart')
        self.db('delete from altiora_login_attempts')
        for name in ('password-check:ney', 'PASSWORD-CHECK:ney'):
            for i in range(A.FAILS_PER_ACCOUNT):
                self.sign_in(name, 'wrong')
        st, j, _ = self.call('POST', '/api/account/password', {'current': PASSWORD, 'new': 'another long passphrase'}, session=s)
        self.assertEqual(st, 200, 'a stranger cannot use up a member\'s tries')

    # ---------------------------------------------------------------- change the id; make yourself admin
    def test_nobody_changes_what_is_not_theirs(self):
        self.account('ney')
        self.account('maven')
        ney, maven = self.sign_in('ney')[2], self.sign_in('maven')[2]
        st, j, _ = self.call('POST', '/api/listings', {'record': self.listing('synthetic-course')}, session=ney)
        self.assertEqual(st, 200, j)
        v = j['listing']['version']
        change = {'record': self.listing('synthetic-course', title='Changed'), 'version': v}
        self.assertEqual(self.call('POST', '/api/listings/synthetic-course', change, session=maven)[0], 403)
        self.account('kole', 'editor')       # an editor who has not turned on two-step sign-in has no editor's powers yet
        kole = self.sign_in('kole')[2]
        self.assertEqual(self.call('POST', '/api/listings/synthetic-course', change, session=kole)[0], 403)
        self.assertEqual(self.call('POST', '/api/listings/synthetic-course', change, session=self.editor('sophia')[0])[0], 200)

    def test_a_role_cannot_be_slipped_into_a_form(self):
        token = self.call('POST', '/api/admin/accounts', {'member_id': 'ney'}, admin=True)[1]['path'].split('#t=')[1]
        self.call('POST', '/api/account/setup', {'password': PASSWORD, 'role': 'admin', 'username': 'sophia'}, token=token)
        s = self.sign_in('ney')[2]
        values = {'name': 'Ney', 'statement': 'A synthetic statement for the test.', 'contact': {}, 'role': 'admin', 'id': 'sophia',
                  'hidden': False, 'approved_by': 'me'}
        st, j, _ = self.call('POST', '/api/account/profile', {'values': values, 'role': 'admin', 'consent': True}, session=s)
        self.assertEqual(st, 200, j)
        self.assertEqual(self.db("select role from altiora_accounts where id = 'ney'"), [('member',)])
        rec = self.app.store.get_member('ney')
        self.assertEqual((rec['id'], rec['approved_by'], 'role' in rec), ('ney', 'account:ney', False))

    # ---------------------------------------------------------------- a script typed as a name
    def test_a_script_typed_as_a_name_or_a_title_is_only_words(self):
        words = '"><img src=x onerror="window.x=1"><script>window.x=1</script>'
        self.app.store.put_member('ney', {'id': 'ney', 'name': words, 'status': 'published', 'statement': words, 'bio': words,
                                          'consent_recorded_on': '2026-12-17'}, {})
        rec = self.listing('synthetic-course', title=words, summary=words, commitment=words, status='published', editor_notes='')
        rec['provider'] = dict(rec['provider'], name=words + ' href="nowhere"')
        rec['checks'] = {'research_checked_on': '2026-12-17', 'research_method': 'Synthetic.', 'human_checked_on': '2026-12-17',
                         'human_checked_by': 'sophia', 'next_check_by': '2027-01-31'}
        self.app.store.put_listing('synthetic-course', rec, 'member', 'account:ney', 'added')
        pages = {p: t for p, t in self.public_build().items() if p.endswith('.html')}
        self.assertTrue(any('&lt;img src=x' in t for t in pages.values()))
        for path, text in pages.items():
            # data for the page's own scripts: words there cannot end the block they are in
            text = re.sub(r'(?s)<script type="application/json"[^>]*>.*?</script>', '', text)
            for live in ('<img src=x', '<script>window.x'):
                self.assertFalse(live in text, '%s is live in %s' % (live, path))

    def public_build(self):
        content, cleanup = self.app.store.materialize(self.tc.content, drafts=False)
        try:
            p = subprocess.run([sys.executable, os.path.join(REPO, 'build.py'), '--content', content, '--out', self.tc.out,
                                '--today', '2026-12-17'], capture_output=True, text=True, timeout=300)
            self.assertEqual(p.returncode, 0, p.stdout[-600:] + p.stderr[-600:])
        finally:
            cleanup()
        return self.tc.read_all()

    def test_a_draft_cannot_stop_the_site_and_is_not_in_it(self):
        """The site refuses to start when its build finds a problem, so nothing a member types in a draft may cause one:
        an id that is also a page's address, or a note with words that are on a page."""
        self.account('ney')
        s = self.sign_in('ney')[2]
        for rec in (self.listing('team'), self.listing('account', editor_notes='The site can be read in eleven languages.'),
                    self.listing('synthetic-draft', title='A synthetic draft nobody may see')):
            st, j, _ = self.call('POST', '/api/listings', {'record': rec}, session=s)
            self.assertEqual(st, 200, j)
        for path, text in self.public_build().items():
            self.assertFalse('synthetic draft nobody' in text, path)

    # ---------------------------------------------------------------- upload a non-photo
    def test_a_file_that_is_not_a_photo_is_refused_with_a_reason(self):
        self.account('ney')
        s = self.sign_in('ney')[2]
        b64 = lambda d: base64.b64encode(d).decode()
        for name, data in (('page', SCRIPT), ('svg', b'<svg onload="alert(1)"/>'), ('pdf', b'%PDF-1.7'), ('zip', b'PK\3\4' * 9),
                           ('empty', b''), ('png in name only', b'\x89PNG\r\n\x1a\n' + SCRIPT), ('wrong size', gradient(300))):
            with self.subTest(name):
                st, j, _ = self.call('POST', '/api/account/photo', {'full': b64(data), 'small': b64(gradient(128))}, session=s)
                self.assertEqual(st, 422, j)
                self.assertIn('The picture could not be used', j['error'])

    # ---------------------------------------------------------------- impossible numbers
    def test_a_request_of_minus_one_bytes_is_answered_at_once(self):
        for path in ('/api/report', '/api/stats'):
            c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=5)
            c.putrequest('POST', path)
            for k, v in (('Content-Type', 'application/json'), ('Content-Length', '-1'), ('Origin', 'http://127.0.0.1:%d' % self.port)):
                c.putheader(k, v)
            c.endheaders()
            self.assertIn(c.getresponse().status, (204, 400), path)
            c.close()


if __name__ == '__main__':
    unittest.main()
