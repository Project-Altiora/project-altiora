"""The forms server: what it serves, the shared link, abuse limits, pictures and the review step.

Every test runs twice when a test database is given: once with answers kept in a folder, and once
with everything kept in PostgreSQL, as on Railway. Give the database like this (it is used only
inside a schema the tests create and drop):
    ALTIORA_TEST_DATABASE_URL=postgresql://user@127.0.0.1:5432/db python3 -m unittest discover -s tests
"""
import base64
import datetime
import hashlib
import hmac
import http.client
import http.server
import json
import os
import shutil
import re
import tempfile
import threading
import time
import types
import unittest
import uuid

from tests.helpers import REPO, TempContent, fixture, gradient, load, png, save, seed_cards
from altiora.extras import picture_editor
from altiora.server import PHOTO, REVIEW_MAX_ZOOM, App, clean_photo, make_handler

ADMIN = 'test-admin-token-0123456789abcdef'


TEST_DB = os.environ.get('ALTIORA_TEST_DATABASE_URL')


def new_schema():
    import psycopg
    name = 'altiora_test_' + uuid.uuid4().hex[:10]
    with psycopg.connect(TEST_DB, autocommit=True) as c:
        c.execute('create schema %s' % name)
    return name


def drop_schema(name):
    import psycopg
    with psycopg.connect(TEST_DB, autocommit=True) as c:
        c.execute('drop schema if exists %s cascade' % name)


class Server(unittest.TestCase):
    backend = 'folder'

    @classmethod
    def make_app(cls, **kw):
        if cls.backend == 'database':
            return App(cls.tc.out, None, cls.tc.content, database_url=TEST_DB, schema=cls.schema, **kw)
        return App(cls.tc.out, cls.data, cls.tc.content, **kw)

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
        cls.schema = new_schema() if cls.backend == 'database' else None
        cls.app = cls.make_app(admin_token=ADMIN, preview=True, build=False)
        seed_cards(cls.app.store)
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
        if cls.schema:
            drop_schema(cls.schema)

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

    def shared(self, form='member-profile', days=14):
        token, _ = self.app.store.create_invite(form, None, days=days, max_uses=500)
        return token, {'Authorization': 'Bearer ' + token}

    def profile_body(self, name='Synthetic Tester', **kw):
        b = {'values': {'name': name, 'statement': 'A synthetic statement written only for the tests.',
                        'bio': '', 'consent': True},
             'images': {'photo': {'full': base64.b64encode(fixture('avatar-512-exif.webp')).decode(),
                                  'small': base64.b64encode(fixture('avatar-128-exif.webp')).decode()}},
             'started': self.stamp(30), 'website': ''}
        b.update(kw)
        return b

    def waiting(self, name):
        return [s for s in self.app.store.submissions('member-profile', 'waiting') if s['values'].get('name') == name]

    def decide(self, sid, act='approve', **body):
        return self.req('POST', '/api/admin/submissions/%s/%s' % (sid, act), body, headers={'X-Admin-Token': ADMIN})

    # ---------------------------------------------------------------- what it serves
    def test_only_the_built_site_is_served(self):
        self.assertEqual(self.req('GET', '/')[0], 200)
        for p in ('/src/home.html', '/src/data/programmes.json', '/content/site.json', '/build.py', '/altiora/server.py', '/tools/forms.py',
                  '/assets/../build.py', '/.altiora-build.json', '/assets/.hidden', '/%2e%2e/build.py'):
            self.assertEqual(self.req('GET', p)[0], 404, p)

    def test_folder_addresses_redirect_and_security_headers_are_sent(self):
        st, _, r = self.req('GET', '/team')
        self.assertEqual((st, r.getheader('Location')), (301, '/team/'))
        st, _, r = self.req('GET', '/team/')
        self.assertEqual(r.getheader('X-Content-Type-Options'), 'nosniff')
        self.assertEqual(r.getheader('X-Frame-Options'), 'DENY')
        self.assertEqual(r.getheader('Referrer-Policy'), 'no-referrer')

    def test_every_page_answers_head_like_get_without_a_body(self):
        for path in ('/', '/team/', '/privacy/', '/opportunities/', '/favicon.ico', '/apple-touch-icon.png', '/healthz',
                     '/admin/', '/no-such-page/', '/team'):
            g_status, g_body, g = self.req('GET', path)
            c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=20)
            c.request('HEAD', path)
            r = c.getresponse()
            body = r.read()
            c.close()
            self.assertEqual(r.status, g_status, path)
            self.assertEqual(body, b'', path)
            self.assertEqual(r.getheader('Content-Length'), g.getheader('Content-Length'), path)
            self.assertEqual(r.getheader('Content-Type'), g.getheader('Content-Type'), path)

    def test_head_keeps_the_connection_usable(self):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=20)
        c.request('HEAD', '/')
        r = c.getresponse()
        r.read()
        c.request('GET', '/privacy/')
        r = c.getresponse()
        self.assertEqual(r.status, 200)
        self.assertIn(b'Privacy', r.read())
        c.close()

    def test_the_api_does_not_answer_head(self):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=20)
        c.request('HEAD', '/api/forms/member-profile')
        r = c.getresponse()
        r.read()
        c.close()
        self.assertEqual((r.status, r.getheader('Allow')), (405, 'GET, POST'))

    def test_the_root_icons_are_the_official_logo(self):
        with open(os.path.join(REPO, 'src', 'media', 'logo', 'icon.png'), 'rb') as f:
            logo = f.read()
        st, body, r = self.req('GET', '/apple-touch-icon.png')
        self.assertEqual((st, r.getheader('Content-Type'), body), (200, 'image/png', logo))
        st, body, r = self.req('GET', '/favicon.ico')
        self.assertEqual(st, 200)
        self.assertEqual(body[:6], b'\x00\x00\x01\x00\x01\x00')
        self.assertEqual(body[22:], logo)

    def test_health_check(self):
        st, body, _ = self.req('GET', '/healthz')
        self.assertEqual((st, body), (200, b'ok'))

    def test_the_data_folder_cannot_be_inside_the_site(self):
        if self.backend != 'folder':
            self.skipTest('no folder with the database store')
        with self.assertRaises(SystemExit):
            App(self.tc.out, os.path.join(self.tc.out, 'data'), self.tc.content)

    # ---------------------------------------------------------------- the shared link
    def test_the_shared_link_opens_the_form_for_anyone_who_has_it(self):
        st, j, _ = self.req('GET', '/api/forms/member-profile')
        self.assertEqual((st, j['reason']), (403, 'missing'))
        st, j, _ = self.req('GET', '/api/forms/member-profile', headers={'Authorization': 'Bearer ' + 'x' * 43})
        self.assertEqual((st, j['reason']), (403, 'unknown'))
        token, h = self.shared()
        for _ in range(3):
            st, j, _ = self.req('GET', '/api/forms/member-profile', headers=h)
            self.assertEqual(st, 200)
        self.assertEqual((j['form']['mode'], j['form']['title']), ('link', 'Your Altiora profile'))
        self.assertEqual([f['name'] for f in j['form']['fields']], ['name', 'statement', 'bio', 'photo'])
        self.assertIn('expires', j)
        self.assertNotIn('current', j)
        self.assertNotIn('retention_days', j['form'])
        st, j, _ = self.req('GET', '/api/forms/suggest-listing', headers=h)
        self.assertEqual(st, 200)
        self.assertNotIn('current', j)

    def test_a_link_made_for_one_member_does_not_open_the_shared_form(self):
        token, _ = self.app.store.create_invite('member-profile', 'ney')
        h = {'Authorization': 'Bearer ' + token}
        st, j, _ = self.req('GET', '/api/forms/member-profile', headers=h)
        self.assertEqual((st, j['reason']), (403, 'revoked'))
        n = len(self.app.store.submissions())
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(), headers=h)
        self.assertEqual((st, j['reason']), (403, 'revoked'))
        self.assertEqual(len(self.app.store.submissions()), n)

    def test_an_expired_or_switched_off_link_is_refused(self):
        n = len(self.app.store.submissions())
        token, h = self.shared(days=-1)
        st, j, _ = self.req('GET', '/api/forms/member-profile', headers=h)
        self.assertEqual((st, j['reason']), (403, 'expired'))
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(), headers=h)
        self.assertEqual((st, j['reason']), (403, 'expired'))
        admin = {'X-Admin-Token': ADMIN}
        st, made, _ = self.req('POST', '/api/admin/invites', {'form': 'member-profile', 'days': 14}, headers=admin)
        self.assertEqual(st, 200, made)
        token = made['path'].split('#t=')[1]
        h = {'Authorization': 'Bearer ' + token}
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers=h)[0], 200)
        ref = hashlib.sha256(token.encode()).hexdigest()[:10]
        st, j, _ = self.req('POST', '/api/admin/invites/%s/revoke' % ref, {}, headers=admin)
        self.assertEqual((st, j['revoked']), (200, 1))
        st, j, _ = self.req('GET', '/api/forms/member-profile', headers=h)
        self.assertEqual((st, j['reason']), (403, 'revoked'))
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(), headers=h)
        self.assertEqual((st, j['reason']), (403, 'revoked'))
        self.assertEqual(len(self.app.store.submissions()), n)

    def test_only_the_link_fingerprint_is_stored(self):
        token, _ = self.shared()
        dump = self.app.store.dump_for_tests()
        self.assertIn(hashlib.sha256(token.encode()).hexdigest()[:10], dump)
        self.assertNotIn(token, dump)

    def test_switched_off_forms_do_not_open(self):
        st, j, _ = self.req('GET', '/api/forms/feedback')
        self.assertEqual(st, 404)

    # ---------------------------------------------------------------- answers
    def test_a_profile_goes_in_clean_and_waits_for_review(self):
        token, h = self.shared()
        before = len(self.app.store.submissions())
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body('Synthetic Maven'), headers=h)
        self.assertEqual(st, 200, j)
        self.assertTrue(j['review'])
        self.assertEqual(len(self.app.store.submissions()), before + 1)
        sub = self.waiting('Synthetic Maven')[0]
        self.assertEqual((sub['status'], sub['member_id']), ('waiting', None))
        for name in ('photo_full', 'photo_small'):
            ext, data = self.app.store.file(sub['id'], name)
            self.assertNotIn(b'Secret', data)
            self.assertNotIn(b'Exif', data)
        log = json.dumps(self.app.store.events())
        self.assertIn('submitted', log)
        self.assertNotIn('Synthetic', log)
        self.assertNotIn(token, log)
        st, j, _ = self.decide(sub['id'], member_id='maven')
        self.assertEqual(st, 200, j)
        m = self.app.store.get_member('maven')
        self.assertEqual((m['status'], m['name']), ('published', 'Synthetic Maven'))
        self.assertTrue(m['photo'].endswith('.webp') and m['photo_small'].endswith('.webp'))
        self.assertNotIn('email', m)
        self.assertEqual(self.app.store.get(sub['id'])['member_id'], 'maven')
        if self.backend == 'folder':
            self.assertEqual(load(self.tc.path('members', 'maven.json'))['name'], 'Synthetic Maven')
        st, j, _ = self.req('GET', '/api/forms/member-profile', headers=h)
        self.assertEqual(st, 200)
        self.assertNotIn('current', j)

    def test_an_answer_never_reaches_the_site_without_review(self):
        token, h = self.shared()
        form = self.app.forms['member-profile']
        form['review_before_publish'] = False
        try:
            st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body('Synthetic Unreviewed'), headers=h)
        finally:
            form['review_before_publish'] = True
        self.assertEqual(st, 200, j)
        self.assertTrue(j['review'])
        self.assertFalse(j.get('published'))
        sub = self.waiting('Synthetic Unreviewed')[0]
        self.assertEqual((sub['status'], sub['member_id']), ('waiting', None))
        published = [m for m in self.app.store.members().values() if m.get('name') == 'Synthetic Unreviewed']
        self.assertEqual(published, [])
        for choice in ({}, {'member_id': ''}, {'member_id': 'nobody'}, {'member_id': '../site'}):
            st, j, _ = self.decide(sub['id'], **choice)
            self.assertEqual(st, 400, choice)
            self.assertIn('Choose which card', j['message'])
        self.assertEqual(self.app.store.get(sub['id'])['status'], 'waiting')
        self.assertEqual([m for m in self.app.store.members().values() if m.get('name') == 'Synthetic Unreviewed'], [])

    def test_two_people_sending_the_same_name(self):
        token, h = self.shared()
        a = self.profile_body('Synthetic Twin')
        a['values']['statement'] = 'The first synthetic statement, sent by one person.'
        b = self.profile_body('synthetic  twin')
        b['values']['statement'] = 'The second synthetic statement, sent by another person.'
        self.assertEqual(self.req('POST', '/api/forms/member-profile', a, headers=h)[0], 200)
        self.assertEqual(self.req('POST', '/api/forms/member-profile', b, headers=h)[0], 200)
        first, second = self.waiting('Synthetic Twin')[0], self.waiting('synthetic twin')[0]
        self.assertNotEqual(first['id'], second['id'])
        self.assertEqual(self.app.store.get(first['id'])['status'], 'waiting')
        st, j, _ = self.req('GET', '/api/admin/submissions', headers={'X-Admin-Token': ADMIN})
        listed = {s['id']: s for s in j['submissions']}
        self.assertEqual(listed[first['id']]['same_name'], [second['id']])
        self.assertEqual(listed[second['id']]['same_name'], [first['id']])
        self.assertTrue(listed[first['id']]['needs_card'])
        self.assertIn('kimberly', [c['id'] for c in j['cards']])
        st, j, _ = self.decide(first['id'], member_id='kimberly')
        self.assertEqual(st, 200, j)
        st, j, _ = self.decide(second['id'], member_id='kimberly')
        self.assertEqual(st, 409)
        self.assertIn('live profile', j['message'])
        self.assertEqual(self.app.store.get_member('kimberly')['statement'], a['values']['statement'])
        self.assertEqual(self.app.store.get(second['id'])['status'], 'waiting')
        st, j, _ = self.req('GET', '/api/admin/submissions', headers={'X-Admin-Token': ADMIN})
        listed = {s['id']: s for s in j['submissions']}
        self.assertEqual(listed[second['id']]['name_matches'], ['kimberly'])
        self.assertTrue([c for c in j['cards'] if c['id'] == 'kimberly'][0]['live'])
        st, j, _ = self.decide(second['id'], member_id='new')
        self.assertEqual(st, 200, j)
        new_id = self.app.store.get(second['id'])['member_id']
        self.assertEqual(new_id, 'synthetic-twin')
        self.assertEqual(self.app.store.get_member(new_id)['statement'], b['values']['statement'])
        self.assertEqual(self.app.store.get_member('kimberly')['statement'], a['values']['statement'])
        st, j, _ = self.req('GET', '/api/admin/invites', headers={'X-Admin-Token': ADMIN})
        self.assertIn(new_id, [c['id'] for c in j['cards']])
        self.assertEqual((self.app.new_member_id('New'), self.app.new_member_id('\u0645\u062d\u0645\u062f')), ('new-2', 'member'))

    def test_an_approved_profile_reaches_the_built_team_page(self):
        token, h = self.shared()
        self.assertEqual(self.req('POST', '/api/forms/member-profile', self.profile_body('Synthetic Builder'), headers=h)[0], 200)
        sub = self.waiting('Synthetic Builder')[0]
        self.app.build_enabled = True
        try:
            st, j, _ = self.decide(sub['id'], member_id='sophia')
        finally:
            self.app.build_enabled = False
        self.assertEqual(st, 200, j)
        self.assertTrue(j['ok'], j)
        st, page, _ = self.req('GET', '/team/')
        self.assertIn(b'Synthetic Builder', page)
        pic = re.search(rb'<img src="\.\./(assets/[^"]+\.webp)"', page)
        self.assertTrue(pic, 'the approved picture is on the team page')
        st, data, r = self.req('GET', '/' + pic.group(1).decode())
        self.assertEqual((st, r.getheader('Content-Type')), (200, 'image/webp'))
        self.assertNotIn(b'Exif', data)

    def test_a_new_picture_replaces_the_old_one(self):
        token, h = self.shared()
        ids = []
        for _ in range(2):
            self.assertEqual(self.req('POST', '/api/forms/member-profile', self.profile_body('Synthetic Michalina'), headers=h)[0], 200)
            sub = self.waiting('Synthetic Michalina')[0]
            self.assertEqual(self.decide(sub['id'], member_id='michalina', replace_live=True)[0], 200)
            ids.append(self.app.store.get_member('michalina'))
        self.assertEqual(ids[0]['photo'], ids[1]['photo'])
        b = self.profile_body('Synthetic Michalina')
        b['images'] = {}
        self.assertEqual(self.req('POST', '/api/forms/member-profile', b, headers=h)[0], 200)
        sub = self.waiting('Synthetic Michalina')[0]
        self.assertEqual(self.decide(sub['id'], member_id='michalina', replace_live=True)[0], 200)
        self.assertEqual(self.app.store.get_member('michalina')['photo'], ids[0]['photo'])

    def test_bad_pictures_are_refused_with_a_reason(self):
        token, h = self.shared()
        b = self.profile_body()
        b['images']['photo']['full'] = base64.b64encode(fixture('wide.png')).decode()
        st, j, _ = self.req('POST', '/api/forms/member-profile', b, headers=h)
        self.assertEqual(st, 422)
        self.assertIn('photo', j['fields'])
        b['images']['photo']['full'] = 'not base64 !!'
        st, j, _ = self.req('POST', '/api/forms/member-profile', b, headers=h)
        self.assertEqual(st, 422)

    # ---------------------------------------------------------------- editing the picture on the review page
    def sent(self, name, picture=True):
        token, h = self.shared()
        b = self.profile_body(name)
        if not picture:
            b['images'] = {}
        self.assertEqual(self.req('POST', '/api/forms/member-profile', b, headers=h)[0], 200)
        return self.waiting(name)[0]

    def stored(self, sid):
        return {k: self.app.store.file(sid, k) for k in ('photo_full', 'photo_small')}

    def listed(self, sid):
        st, j, _ = self.req('GET', '/api/admin/submissions', headers={'X-Admin-Token': ADMIN})
        self.assertEqual(st, 200, j)
        return next(s for s in j['submissions'] if s['id'] == sid)

    def age(self, sid, days):
        if self.backend == 'database':
            import psycopg
            with psycopg.connect(TEST_DB, autocommit=True) as c:
                c.execute('update %s.altiora_submissions set received = received - make_interval(days => %%s) where id = %%s'
                          % self.schema, (days, sid))
            return
        p = os.path.join(self.data, 'submissions', sid, 'record.json')
        rec = load(p)
        rec['received'] = (datetime.datetime.strptime(rec['received'], '%Y-%m-%dT%H:%M:%SZ')
                           - datetime.timedelta(days=days)).strftime('%Y-%m-%dT%H:%M:%SZ')
        save(p, rec)

    def published(self, mid):
        content, cleanup = self.app.store.materialize(self.tc.content)
        try:
            m = load(os.path.join(content, 'members', mid + '.json'))
            pics = {}
            for k in ('photo', 'photo_small'):
                with open(m[k] if os.path.isabs(m[k]) else os.path.join(REPO, m[k]), 'rb') as f:
                    pics[k] = f.read()
            return m, pics
        finally:
            cleanup()

    def profile(self, mid):
        return self.app.store.get_member(mid), self.published(mid)[1]

    @staticmethod
    def edit(**kw):
        pics = {'full': gradient(512, b'Comment\x00synthetic-edit-note'), 'small': gradient(128, b'Comment\x00synthetic-edit-note')}
        pics.update(kw)
        return {k: v if isinstance(v, str) else base64.b64encode(v).decode() for k, v in pics.items()}

    def test_an_edited_picture_is_published_in_place_of_the_sent_one(self):
        sub = self.sent('Synthetic Cropper')
        sent = self.stored(sub['id'])
        edit = self.edit()
        st, j, _ = self.decide(sub['id'], member_id='new', images=edit)
        self.assertEqual(st, 200, j)
        rec = self.app.store.get(sub['id'])
        self.assertEqual(rec['status'], 'approved')
        m, pics = self.published(rec['member_id'])
        want = clean_photo(edit)
        self.assertEqual((pics['photo'], pics['photo_small']), (want['full'][1], want['small'][1]))
        self.assertNotEqual(pics['photo'], sent['photo_full'][1])
        for k, side in (('photo', 512), ('photo_small', 128)):
            self.assertNotIn(b'synthetic-edit-note', pics[k])
            self.assertIn(hashlib.sha256(pics[k]).hexdigest()[:8], m[k])
        self.assertIn(sub['id'], [e.get('id') for e in self.app.store.events() if e['event'] == 'picture_edited'])
        self.assertIs(self.listed(sub['id']).get('picture_edited'), True)
        fresh = self.make_app(admin_token=ADMIN, preview=True, build=True)
        ok, msg = fresh.rebuild()
        self.assertTrue(ok, msg)
        with open(os.path.join(self.tc.out, 'team', 'index.html'), encoding='utf-8') as f:
            team = f.read()
        src = re.search(r'src="\.\./(assets/%s-small-[^"]+)"' % rec['member_id'], team).group(1)
        with open(os.path.join(self.tc.out, src), 'rb') as f:
            self.assertEqual(f.read(), pics['photo_small'])
        st, page, _ = self.req('GET', '/' + src)
        self.assertEqual((st, page), (200, pics['photo_small']))

    def test_approving_without_editing_publishes_the_picture_the_member_sent(self):
        for name, extra in (('Synthetic Keeper', {}), ('Synthetic Keeper Two', {'images': None})):
            sub = self.sent(name)
            sent = self.stored(sub['id'])
            st, j, _ = self.decide(sub['id'], member_id='new', **extra)
            self.assertEqual(st, 200, j)
            rec = self.app.store.get(sub['id'])
            m, pics = self.published(rec['member_id'])
            self.assertEqual((pics['photo'], pics['photo_small']), (sent['photo_full'][1], sent['photo_small'][1]))
            self.assertEqual((rec['files'], self.stored(sub['id'])), (sub['files'], sent))
            self.assertNotIn(sub['id'], [e.get('id') for e in self.app.store.events() if e['event'] == 'picture_edited'])
            self.assertIs(self.listed(sub['id']).get('picture_edited'), False)

    def test_the_answer_keeps_the_sent_picture_until_the_purge_deletes_it(self):
        sub, recent = self.sent('Synthetic Purged'), self.sent('Synthetic Recent')
        sent = self.stored(sub['id'])
        st, j, _ = self.decide(sub['id'], member_id='new', images=self.edit())
        self.assertEqual(st, 200, j)
        rec = self.app.store.get(sub['id'])
        self.assertEqual((rec['status'], rec['files'], self.stored(sub['id'])), ('approved', sub['files'], sent))
        published = self.profile(rec['member_id'])
        self.assertNotEqual(published[1]['photo'], sent['photo_full'][1])
        self.age(sub['id'], self.app.forms['member-profile']['retention_days'] + 1)
        self.app.purge()
        self.assertNotIn(sub['id'], [s['id'] for s in self.app.store.submissions()])
        st, j, _ = self.req('GET', '/api/admin/submissions/%s/file/photo_full' % sub['id'], headers={'X-Admin-Token': ADMIN})
        self.assertEqual(st, 404, j)
        self.assertEqual(self.profile(rec['member_id']), published)
        self.assertEqual(self.app.store.get(recent['id'])['status'], 'waiting')

    def test_deleting_an_approved_answer_removes_the_sent_picture_and_keeps_the_team_page(self):
        sub = self.sent('Synthetic Deleted')
        st, j, _ = self.decide(sub['id'], member_id='new', images=self.edit())
        self.assertEqual(st, 200, j)
        mid = self.app.store.get(sub['id'])['member_id']
        published = self.profile(mid)
        self.assertEqual(self.decide(sub['id'], 'delete')[0], 200)
        st, j, _ = self.req('GET', '/api/admin/submissions/%s/file/photo_full' % sub['id'], headers={'X-Admin-Token': ADMIN})
        self.assertEqual(st, 404, j)
        self.assertEqual(self.profile(mid), published)

    def test_an_edited_picture_that_fails_the_server_checks_is_refused_and_nothing_changes(self):
        sub = self.sent('Synthetic Refused')
        before, members = self.stored(sub['id']), sorted(self.app.store.members())
        bad = {
            'not a picture': self.edit(full=fixture('not-an-image.png')),
            'not square': self.edit(full=fixture('wide.png')),
            'larger than 512': self.edit(full=gradient(600)),
            'a small copy that is not 128': self.edit(small=gradient(512)),
            'too many bytes': self.edit(full=png(512, 512, lambda y: os.urandom(1536))),
            'animated': self.edit(full=fixture('animated.webp')),
            'damaged': self.edit(full='not base64 !!'),
            'only one copy': {'full': self.edit()['full']},
            'not a pair of copies': 'a picture',
        }
        for why, images in bad.items():
            with self.subTest(why):
                st, j, _ = self.decide(sub['id'], member_id='new', images=images)
                self.assertEqual(st, 400, j)
                self.assertFalse(j['ok'])
        st, j, _ = self.req('POST', '/api/admin/submissions/%s/approve' % sub['id'], {'member_id': 'new', 'images': self.edit()})
        self.assertEqual(st, 401)
        self.assertEqual(self.app.store.get(sub['id'])['status'], 'waiting')
        self.assertEqual(self.stored(sub['id']), before)
        self.assertEqual(sorted(self.app.store.members()), members)

    def test_only_a_waiting_answer_with_a_picture_can_have_its_picture_edited(self):
        bare = self.sent('Synthetic Bare', picture=False)
        st, j, _ = self.decide(bare['id'], member_id='new', images=self.edit())
        self.assertEqual(st, 400, j)
        self.assertEqual((self.app.store.get(bare['id'])['status'], self.app.store.get(bare['id'])['files']), ('waiting', {}))
        done = self.sent('Synthetic Decided')
        self.assertEqual(self.decide(done['id'], 'reject')[0], 200)
        st, j, _ = self.decide(done['id'], member_id='new', images=self.edit())
        self.assertEqual(st, 409, j)
        self.assertEqual(self.app.store.get(done['id'])['status'], 'rejected')

    def test_the_review_page_uses_the_members_editor_with_zoom_up_to_2(self):
        st, page, r = self.req('GET', '/admin/')
        self.assertEqual(r.getheader('Content-Security-Policy'),
                         "default-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'")
        page = page.decode()
        tpl = re.search(r'<template id="picture-editor">(.*?)</template>', page, re.S).group(1)
        self.assertIn('max="%s" step="0.01" value="1" data-zoom' % REVIEW_MAX_ZOOM, tpl)
        for part in ('data-crop', 'data-reset', 'class="previews"', 'data-status'):
            self.assertIn(part, tpl)
        for part in ('type="file"', 'data-change', 'data-remove', 'data-drop'):
            self.assertNotIn(part, tpl)
        self.assertLess(page.index('/admin/avatar.js'), page.index('/admin.js'))
        for path, fn in (('/admin/avatar.js', 'avatar.js'), ('/admin/avatar.css', 'avatar.css')):
            with open(os.path.join(REPO, 'static', fn), 'rb') as f:
                self.assertEqual(self.req('GET', path)[1], f.read())
        with open(os.path.join(self.tc.out, 'forms', 'member-profile', 'index.html'), encoding='utf-8') as f:
            self.assertIn(picture_editor('f-photo'), f.read())
        self.assertIn('max="4" step="0.01" value="1" data-zoom', picture_editor('f-photo'))
        with open(os.path.join(REPO, 'static', 'avatar.js'), encoding='utf-8') as f:
            self.assertIn('Math.min(+zoomEl.max || 4, nz)', f.read())
        with open(os.path.join(REPO, 'static', 'avatar.css'), encoding='utf-8') as f:
            editor_css = f.read()
        built = [fn for fn in os.listdir(os.path.join(self.tc.out, 'assets')) if fn.startswith('site.') and fn.endswith('.css')]
        with open(os.path.join(self.tc.out, 'assets', built[0]), encoding='utf-8') as f:
            css = f.read()
        self.assertIn(editor_css, css)
        self.assertNotIn('/*INCLUDE:', css)
        V, side = 720, PHOTO['full']['side']
        self.assertEqual(REVIEW_MAX_ZOOM, 2)
        self.assertLessEqual(max(V / side, V / side) * REVIEW_MAX_ZOOM * side / V, 2)

    def test_wrong_answers_come_back_by_field(self):
        token, h = self.shared()
        b = self.profile_body()
        b['values'].update(statement='short', consent=False)
        st, j, _ = self.req('POST', '/api/forms/member-profile', b, headers=h)
        self.assertEqual(st, 422)
        self.assertEqual(set(j['fields']), {'statement', 'consent'})

    def test_trap_box_and_fast_senders_get_a_polite_answer_and_nothing_is_kept(self):
        token, h = self.shared()
        n = len(self.app.store.submissions())
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(website='http://spam.example'), headers=h)
        self.assertEqual((st, j['ok']), (200, True))
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(started='123.forged'), headers=h)
        self.assertEqual(st, 200)
        self.assertEqual(len(self.app.store.submissions()), n)

    def test_a_member_who_sends_too_fast_is_told_to_wait(self):
        token, h = self.shared()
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
        token, h = self.shared()
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(started=self.stamp(7 * 3600)), headers=h)
        self.assertEqual(st, 409)
        self.assertIn('started', j)
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body(started=self.stamp(30)), headers=h)
        self.assertEqual((st, j.get('ok')), (200, True))

    def test_sending_again_keeps_both_answers_waiting(self):
        token, h = self.shared()
        st1, j1, _ = self.req('POST', '/api/forms/member-profile', self.profile_body('Synthetic Agastya'), headers=h)
        st2, j2, _ = self.req('POST', '/api/forms/member-profile', self.profile_body('Synthetic Agastya'), headers=h)
        self.assertEqual((st1, st2), (200, 200))
        waiting = self.waiting('Synthetic Agastya')
        replaced = [s for s in self.app.store.submissions('member-profile', 'replaced') if s['values'].get('name') == 'Synthetic Agastya']
        self.assertEqual((len(waiting), len(replaced)), (2, 0))
        newer, older = waiting
        self.assertGreater(newer['id'], older['id'])
        self.assertEqual(self.decide(newer['id'], member_id='agastya')[0], 200)
        self.assertEqual(self.decide(older['id'], 'reject')[0], 200)
        self.assertEqual(self.app.store.get(older['id'])['status'], 'rejected')

    def test_one_connection_can_send_20_answers_an_hour(self):
        token, h = self.shared()
        body = {'values': {}, 'started': self.stamp(30), 'website': ''}
        codes = [self.req('POST', '/api/forms/member-profile', body, headers=h)[0] for _ in range(21)]
        self.assertNotIn(429, codes[:20])
        st, j, _ = self.req('POST', '/api/forms/member-profile', body, headers=h)
        self.assertEqual(st, 429)
        self.assertIn('this connection', j['error'])

    def test_the_shared_link_takes_200_answers_an_hour_then_says_the_site_is_busy(self):
        token, h = self.shared()
        key = 'tok:' + hashlib.sha256(token.encode()).hexdigest()
        self.app.limits.hits[key] = [time.time()] * 199
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body('Synthetic Busy'), headers=h)
        self.assertEqual(st, 200, j)
        n = len(self.app.store.submissions())
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body('Synthetic Busy'), headers=h)
        self.assertEqual(st, 429)
        self.assertIn('a lot of connections', j['error'])
        self.assertEqual(len(self.app.store.submissions()), n)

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

    def test_a_new_shared_link_switches_off_the_old_one(self):
        h = {'X-Admin-Token': ADMIN}
        st, a, _ = self.req('POST', '/api/admin/invites', {'form': 'member-profile'}, headers=h)
        st, b, _ = self.req('POST', '/api/admin/invites', {'form': 'member-profile'}, headers=h)
        old = a['path'].split('#t=')[1]
        new = b['path'].split('#t=')[1]
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers={'Authorization': 'Bearer ' + old})[1]['reason'], 'revoked')
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers={'Authorization': 'Bearer ' + new})[0], 200)
        live = [v for v in self.app.store.list_invites() if v['form'] == 'member-profile' and not v['revoked']]
        self.assertEqual(len(live), 1)
        self.assertIsNone(live[0]['member_id'])
        for who in ('victoria', 'nobody'):
            st, j, _ = self.req('POST', '/api/admin/invites', {'form': 'member-profile', 'member_id': who}, headers=h)
            self.assertEqual(st, 400)
        self.assertEqual(self.req('GET', '/api/forms/member-profile', headers={'Authorization': 'Bearer ' + new})[0], 200)

    # ---------------------------------------------------------------- a restart loses nothing
    def test_a_restart_keeps_links_answers_and_profiles(self):
        if self.backend != 'database':
            self.skipTest('the folder store keeps its folder; the database store is the one that must survive a new server')
        token, h = self.shared()
        self.assertEqual(self.req('POST', '/api/forms/member-profile', self.profile_body('Synthetic Nidhi'), headers=h)[0], 200)
        stamp = self.stamp(30)
        fresh = self.make_app(admin_token=ADMIN, preview=True, build=False)   # a new server, as after a redeploy
        self.assertEqual(fresh.secret, self.app.secret)
        self.assertIsNotNone(fresh.started_age(stamp))
        inv, why = fresh.store.check_invite(token, 'member-profile')
        self.assertEqual((inv['member_id'], why), (None, None))
        sub = [s for s in fresh.store.submissions('member-profile', 'waiting') if s['values']['name'] == 'Synthetic Nidhi'][0]
        ext, data = fresh.store.file(sub['id'], 'photo_full')
        self.assertEqual(ext, 'webp')
        fresh.approve(sub['id'], member_id='nidhi')
        content, cleanup = fresh.store.materialize(self.tc.content)
        try:
            m = load(os.path.join(content, 'members', 'nidhi.json'))
            self.assertTrue(os.path.isabs(m['photo']) and os.path.exists(m['photo']))
        finally:
            cleanup()
        self.assertFalse(os.path.exists(content))


class Proxy(unittest.TestCase):
    """Only the host's proxy may say who the visitor is."""

    def ip(self, peer, headers, trust=True):
        app = App.__new__(App)
        app.trust_proxy = trust
        return app.client_ip(types.SimpleNamespace(client_address=(peer, 1234), headers=headers))

    def test_headers_count_only_when_the_request_came_through_a_non_public_address(self):
        self.assertEqual(self.ip('10.0.0.5', {'X-Real-IP': '203.0.113.9'}), '203.0.113.9')
        self.assertEqual(self.ip('fd12::1', {'X-Forwarded-For': '1.1.1.1, 203.0.113.9'}), '203.0.113.9')
        self.assertEqual(self.ip('8.8.4.4', {'X-Real-IP': '203.0.113.9'}), '8.8.4.4')
        self.assertEqual(self.ip('10.0.0.5', {'X-Real-IP': '203.0.113.9'}, trust=False), '10.0.0.5')
        self.assertEqual(self.ip('10.0.0.5', {}), '10.0.0.5')
        self.assertEqual(self.ip('100.64.3.4', {'X-Real-IP': '203.0.113.9'}), '203.0.113.9')   # shared address space


class NoStore(unittest.TestCase):
    def test_without_a_database_the_site_is_served_and_forms_stay_closed(self):
        tc = TempContent()
        try:
            f = tc.path('forms', 'member-profile.json')
            s = load(f)
            s.update(status='published')
            save(f, s)
            self.assertEqual(tc.build().returncode, 0)
            app = App(tc.out, None, tc.content, admin_token=ADMIN, build=False)
            self.assertIsNone(app.store)
            self.assertIsNone(app.form_on('member-profile'))
        finally:
            tc.cleanup()


@unittest.skipUnless(TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the server tests against PostgreSQL')
class ServerOnDatabase(Server):
    backend = 'database'


if __name__ == '__main__':
    unittest.main()
