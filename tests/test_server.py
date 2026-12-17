"""The forms server: what it serves, private links, abuse limits, pictures and the review step."""
import base64
import hashlib
import hmac
import http.client
import http.server
import json
import os
import shutil
import tempfile
import threading
import time
import unittest

from tests.helpers import TempContent, fixture, load, save
from altiora.server import App, make_handler

ADMIN = 'test-admin-token-0123456789abcdef'


class Server(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        f = cls.tc.path('forms', 'suggest-listing.json')
        s = load(f)
        s.update(enabled=True, status='published')
        save(f, s)
        p = cls.tc.build('--preview')
        assert p.returncode == 0, p.stdout + p.stderr
        cls.data = tempfile.mkdtemp(prefix='altiora-data-')
        cls.app = App(cls.tc.out, cls.data, cls.tc.content, admin_token=ADMIN, preview=True, build=False)
        handler = make_handler(cls.app)
        handler.log_message = lambda *a: None
        cls.httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
        cls.port = cls.httpd.server_address[1]
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tc.cleanup()
        shutil.rmtree(cls.data, ignore_errors=True)

    def setUp(self):
        self.app.limits.hits.clear()

    # ---------------------------------------------------------------- helpers
    def req(self, method, path, body=None, headers=None):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=20)
        h = dict(headers or {})
        data = None
        if body is not None:
            data = body if isinstance(body, bytes) else json.dumps(body).encode()
            h.setdefault('Content-Type', 'application/json')
        c.request(method, path, body=data, headers=h)
        r = c.getresponse()
        raw = r.read()
        c.close()
        try:
            return r.status, json.loads(raw), r
        except ValueError:
            return r.status, raw, r

    def stamp(self, age):
        t = str(int(time.time() - age))
        return t + '.' + hmac.new(self.app.store.secret, t.encode(), hashlib.sha256).hexdigest()[:24]

    def invite(self, member='ney', form='member-profile'):
        token, _ = self.app.store.create_invite(form, member)
        return token, {'Authorization': 'Bearer ' + token}

    def profile_body(self, **kw):
        b = {'values': {'name': 'Synthetic Tester', 'statement': 'A synthetic statement written only for the tests.',
                        'bio': '', 'consent': True},
             'images': {'photo': {'full': base64.b64encode(fixture('avatar-512-exif.webp')).decode(),
                                  'small': base64.b64encode(fixture('avatar-128-exif.webp')).decode()}},
             'started': self.stamp(30), 'website': ''}
        b.update(kw)
        return b

    # ---------------------------------------------------------------- what it serves
    def test_only_the_built_site_is_served(self):
        self.assertEqual(self.req('GET', '/')[0], 200)
        for p in ('/src/shell.html', '/content/site.json', '/build.py', '/altiora/server.py', '/tools/forms.py',
                  '/assets/../build.py', '/.altiora-build.json', '/assets/.hidden', '/%2e%2e/build.py'):
            self.assertEqual(self.req('GET', p)[0], 404, p)

    def test_folder_addresses_redirect_and_security_headers_are_sent(self):
        st, _, r = self.req('GET', '/team')
        self.assertEqual((st, r.getheader('Location')), (301, '/team/'))
        st, _, r = self.req('GET', '/team/')
        self.assertEqual(r.getheader('X-Content-Type-Options'), 'nosniff')
        self.assertEqual(r.getheader('X-Frame-Options'), 'DENY')
        self.assertEqual(r.getheader('Referrer-Policy'), 'no-referrer')

    def test_the_data_folder_cannot_be_inside_the_site(self):
        with self.assertRaises(SystemExit):
            App(self.tc.out, os.path.join(self.tc.out, 'data'), self.tc.content)

    # ---------------------------------------------------------------- private links
    def test_links(self):
        st, j, _ = self.req('GET', '/api/forms/member-profile')
        self.assertEqual((st, j['reason']), (403, 'missing'))
        st, j, _ = self.req('GET', '/api/forms/member-profile', headers={'Authorization': 'Bearer ' + 'x' * 43})
        self.assertEqual((st, j['reason']), (403, 'unknown'))
        token, h = self.invite()
        st, j, _ = self.req('GET', '/api/forms/member-profile', headers=h)
        self.assertEqual(st, 200)
        self.assertEqual(j['current']['name'], 'Ney')
        self.assertNotIn('retention_days', j['form'])
        # a link for one form does not open another
        st, j, _ = self.req('GET', '/api/forms/suggest-listing', headers=h)
        self.assertEqual(st, 200)  # public forms need no link at all
        self.assertNotIn('current', j)

    def test_expired_and_revoked_links(self):
        token, h = self.invite('simon')
        inv = load(self.app.store.invites_file)
        fp = hashlib.sha256(token.encode()).hexdigest()
        inv[fp]['expires'] = '2020-01-01T00:00:00Z'
        save(self.app.store.invites_file, inv)
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers=h)[1]['reason'], 'expired')
        token, h = self.invite('simon')
        self.app.store.revoke(member_id='simon')
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers=h)[1]['reason'], 'revoked')

    def test_only_the_link_fingerprint_is_stored(self):
        token, _ = self.invite('kole')
        with open(self.app.store.invites_file) as f:
            self.assertNotIn(token, f.read())

    def test_switched_off_forms_do_not_open(self):
        st, j, _ = self.req('GET', '/api/forms/feedback')
        self.assertEqual(st, 404)

    # ---------------------------------------------------------------- answers
    def test_a_profile_goes_in_clean_and_waits_for_review(self):
        token, h = self.invite('maven')
        before = len(self.app.store.submissions())
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(), headers=h)
        self.assertEqual(st, 200, j)
        self.assertTrue(j['review'])
        subs = [s for s in self.app.store.submissions() if s['member_id'] == 'maven']
        self.assertEqual(len(self.app.store.submissions()), before + 1)
        sub = subs[-1]
        self.assertEqual(sub['status'], 'waiting')
        for name in ('photo_full', 'photo_small'):
            ext, data = self.app.store.file(sub['id'], name)
            self.assertNotIn(b'Secret', data)
            self.assertNotIn(b'Exif', data)
        with open(os.path.join(self.data, 'events.log')) as f:
            log = f.read()
        self.assertNotIn('Synthetic', log)
        self.assertNotIn(token, log)
        # approving writes the profile for the next build
        st, j, _ = self.req('POST', '/api/admin/submissions/%s/approve' % sub['id'], {}, headers={'X-Admin-Token': ADMIN})
        self.assertEqual(st, 200, j)
        m = load(self.tc.path('members', 'maven.json'))
        self.assertEqual((m['status'], m['name']), ('published', 'Synthetic Tester'))
        self.assertTrue(m['photo'].endswith('.webp') and m['photo_small'].endswith('.webp'))
        self.assertNotIn('email', m)

    def test_bad_pictures_are_refused_with_a_reason(self):
        token, h = self.invite('jerry')
        b = self.profile_body()
        b['images']['photo']['full'] = base64.b64encode(fixture('wide.png')).decode()
        st, j, _ = self.req('POST', '/api/forms/member-profile', b, headers=h)
        self.assertEqual(st, 422)
        self.assertIn('photo', j['fields'])
        b['images']['photo']['full'] = 'not base64 !!'
        st, j, _ = self.req('POST', '/api/forms/member-profile', b, headers=h)
        self.assertEqual(st, 422)

    def test_wrong_answers_come_back_by_field(self):
        token, h = self.invite('neer')
        b = self.profile_body()
        b['values'].update(statement='short', consent=False)
        st, j, _ = self.req('POST', '/api/forms/member-profile', b, headers=h)
        self.assertEqual(st, 422)
        self.assertEqual(set(j['fields']), {'statement', 'consent'})

    def test_trap_box_and_fast_senders_get_a_polite_answer_and_nothing_is_kept(self):
        token, h = self.invite('amaroo')
        n = len(self.app.store.submissions())
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(website='http://spam.example'), headers=h)
        self.assertEqual((st, j['ok']), (200, True))
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(started='123.forged'), headers=h)
        self.assertEqual(st, 200)
        self.assertEqual(len(self.app.store.submissions()), n)

    def test_a_member_who_sends_too_fast_is_told_to_wait(self):
        token, h = self.invite('kole')
        n = len(self.app.store.submissions())
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(started=self.stamp(0)), headers=h)
        self.assertEqual(st, 429)
        self.assertIn('Send again', j['error'])
        self.assertEqual(len(self.app.store.submissions()), n)

    def test_fast_senders_on_open_forms_get_a_polite_answer_and_nothing_is_kept(self):
        n = len(self.app.store.submissions())
        st, j, _ = self.req('POST', '/api/forms/suggest-listing', {'values': {}, 'started': self.stamp(0), 'website': ''})
        self.assertEqual((st, j['ok']), (200, True))
        self.assertEqual(len(self.app.store.submissions()), n)

    def test_a_page_left_open_for_hours_can_send_again(self):
        token, h = self.invite('kimberly')
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(started=self.stamp(7 * 3600)), headers=h)
        self.assertEqual(st, 409)
        self.assertIn('started', j)
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(started=self.stamp(30)), headers=h)
        self.assertEqual((st, j.get('ok')), (200, True))

    def test_sending_again_replaces_what_was_waiting(self):
        token, h = self.invite('agastya')
        st1, j1, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(), headers=h)
        st2, j2, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(), headers=h)
        self.assertEqual((st1, st2), (200, 200))
        waiting = [s for s in self.app.store.submissions('member-profile', 'waiting') if s['member_id'] == 'agastya']
        replaced = [s for s in self.app.store.submissions('member-profile', 'replaced') if s['member_id'] == 'agastya']
        self.assertEqual((len(waiting), len(replaced)), (1, 1))
        self.assertGreater(waiting[0]['id'], replaced[0]['id'])
        st, j, _ = self.req('POST', '/api/admin/submissions/%s/approve' % replaced[0]['id'], {}, headers={'X-Admin-Token': ADMIN})
        self.assertEqual(st, 409)

    def test_public_forms_are_rate_limited(self):
        body = {'values': {}, 'started': self.stamp(30), 'website': ''}
        codes = [self.req('POST', '/api/forms/suggest-listing', body)[0] for _ in range(6)]
        self.assertEqual(codes[-1], 429)
        self.assertNotIn(429, codes[:5])

    def test_oversized_or_non_json_bodies(self):
        st, j, _ = self.req('POST', '/api/forms/suggest-listing', b'x', headers={'Content-Type': 'text/plain'})
        self.assertEqual(st, 400)
        # the server answers before reading a body that is too large, so the client may see the connection close first
        try:
            st, j, _ = self.req('POST', '/api/forms/suggest-listing', b'{' + b' ' * 1_500_000 + b'}')
            self.assertEqual(st, 413)
        except (BrokenPipeError, ConnectionResetError):
            pass
        self.assertEqual(self.req('GET', '/api/forms/suggest-listing')[0] in (200, 404), True)

    # ---------------------------------------------------------------- review page
    def test_review_needs_the_password(self):
        self.assertEqual(self.req('GET', '/api/admin/submissions')[0], 401)
        self.assertEqual(self.req('GET', '/api/admin/submissions', headers={'X-Admin-Token': 'wrong' * 6})[0], 401)
        self.assertEqual(self.req('POST', '/api/admin/invites', {'form': 'member-profile', 'member_id': 'ney'})[0], 401)
        st, j, _ = self.req('GET', '/api/admin/submissions', headers={'X-Admin-Token': ADMIN})
        self.assertEqual(st, 200)
        st, j, r = self.req('GET', '/admin/')
        self.assertIn("frame-ancestors 'none'", r.getheader('Content-Security-Policy'))

    def test_a_new_member_link_switches_off_the_old_one(self):
        h = {'X-Admin-Token': ADMIN}
        st, a, _ = self.req('POST', '/api/admin/invites', {'form': 'member-profile', 'member_id': 'victoria'}, headers=h)
        st, b, _ = self.req('POST', '/api/admin/invites', {'form': 'member-profile', 'member_id': 'victoria'}, headers=h)
        old = a['path'].split('#t=')[1]
        new = b['path'].split('#t=')[1]
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers={'Authorization': 'Bearer ' + old})[1]['reason'], 'revoked')
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers={'Authorization': 'Bearer ' + new})[0], 200)
        st, j, _ = self.req('POST', '/api/admin/invites', {'form': 'member-profile', 'member_id': 'nobody'}, headers=h)
        self.assertEqual(st, 400)


if __name__ == '__main__':
    unittest.main()
