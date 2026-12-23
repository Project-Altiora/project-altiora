import json
import os
import re
import unittest

import tests.test_rebuild as RB
import tests.test_server as T
from tests.browser_kit import BrowserArea
from tests.helpers import REPO, fixture, load
from tests.test_accounts import People
from tests.test_members import _skip_inherited
from tests.test_switch_on import WayBackIn

SCRIPTS = {'latin': 'Synthetic' * 11 + 'S', 'arabic': 'م\u064e' * 100, 'adlam': '\U0001e900' * 100, 'chinese': '测试' * 50, 'devanagari': 'नमूना' * 20}
LIMIT = 200


class Limits(unittest.TestCase):

    def test_every_place_has_the_same_limit(self):
        from altiora import forms
        self.assertEqual(forms.NAME_MAX, LIMIT)
        for script, name in SCRIPTS.items():
            self.assertGreaterEqual(len(name), 100, script)
            self.assertLessEqual(len(name.encode('utf-16-le')) // 2, LIMIT, script)
        fields = {f['name']: f for f in load(os.path.join(REPO, 'content', 'forms', 'member-profile.json'))['fields']}
        self.assertEqual(fields['name']['max'], LIMIT)
        for script, box in (('member-desk.js', r"\['name', 'Name to show', (\d+)\]"), ('account-admin.js', r'name\.maxLength = (\d+)'), ('contact.js', r'name="name" maxlength="(\d+)"')):
            with open(os.path.join(REPO, 'static', script), encoding='utf-8') as f:
                self.assertEqual(re.findall(box, f.read()), [str(LIMIT)], script)

    def test_a_name_is_kept_as_it_is_and_only_a_longer_one_is_refused(self):
        from altiora import importer, safety
        words = {'statement': 'A synthetic statement, long enough.'}
        for script, name in SCRIPTS.items():
            clean, errors, _ = safety.clean_words(dict(words, name=name))
            self.assertEqual((clean['name'], errors), (name, {}), script)
            self.assertEqual(importer.member({'name': name}, {}), ({'name': name, 'focus': []}, []), script)
        long = 'S' * (LIMIT + 1)
        self.assertEqual(safety.clean_words(dict(words, name=long))[1], {'name': 'Please keep this to 200 characters.'})
        self.assertEqual(importer.member({'name': long}, {})[1], ['Name is longer than 200 characters.'])


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the tests on long names')
@_skip_inherited
class EveryWayIn(RB.Failing, People, BrowserArea):

    PROGRAMME = 'health/mental-health-wellbeing'
    url, cli = WayBackIn.url, WayBackIn.cli

    def name_of(self, mid):
        return self.app.store.get_member(mid)['name']

    def member(self, mid, name):
        self.card(mid, 'Synthetic', focus=[{'foundation': 'health', 'interest': '', 'programme': self.PROGRAMME}])
        session = self.make(mid)
        st, j = self.post('/api/account/profile', {'values': {'name': name, 'statement': 'A synthetic statement, long enough.'}, 'consent': True}, session)
        self.assertEqual((st, self.name_of(mid)), (200, name), j)
        return session

    def test_through_the_server_and_the_database(self):
        editor = self.make('sophia', 'editor')
        for i, (script, name) in enumerate(SCRIPTS.items()):
            with self.subTest(script=script):
                mid = 'person-' + script
                self.member(mid, name)
                card = self.call('GET', '/api/editor/profiles/' + mid, session=editor)[1]
                st, j = self.post('/api/editor/profiles/%s/edit' % mid, {'values': dict(card['words'], name=name[::-1].strip()), 'mark': card['mark'], 'waiting': []}, editor)
                self.assertEqual((st, len(self.name_of(mid))), (200, len(name)), j)
                st, j = self.post('/api/manage/members', {'name': name, 'username': 'added-' + script})
                self.assertEqual((st, self.name_of('added-' + script)), (200, name), j)
                self.app.store.add_pending_members([('Synthetic %d' % i, [])], 'sheet-%d.csv' % i, 'account:ada')
                pid = next(p['id'] for p in self.app.store.pending_members('waiting') if p['name'] == 'Synthetic %d' % i)
                self.assertEqual(self.post('/api/manage/pending/%d/edit' % pid, {'name': name, 'focus': []})[0], 200)
                st, j = self.post('/api/manage/pending/%d/approve' % pid, {'username': 'waited-' + script})
                self.assertEqual((st, self.name_of('waited-' + script)), (200, name), j)
                self.app.store.add_pending_members([(name, [])], 'names-%d.csv' % i, 'account:ada')
                rid = self.app.store.add_contact(mid, name, 'someone@example.org', 'A synthetic message, long enough.', 'screening', 'x')
                self.assertEqual(self.app.store.contact(rid)['sender_name'], name)
        self.assertEqual({p['name'] for p in self.app.store.pending_members('waiting')}, set(SCRIPTS.values()))
        self.assertEqual(self.post('/api/manage/members', {'name': 'S' * (LIMIT + 1)})[1]['error'], 'Give the name to show, at most 200 characters.')

    def test_from_the_command_line(self):
        for script, name in SCRIPTS.items():
            self.cli('create', 'first-' + script, '--role', 'admin', '--name', name)
            self.assertEqual(self.name_of('first-' + script), name)
        with self.assertRaisesRegex(SystemExit, 'Keep the name to 200 characters or fewer.'):
            self.cli('create', 'longer', '--role', 'admin', '--name', 'S' * (LIMIT + 1))

    def test_long_names_on_every_page_and_in_every_box(self):
        cards = ['latin', 'arabic', 'adlam']
        sessions = [self.member(s, SCRIPTS[s]) for s in cards]
        pics = {'photo': ('photo.webp', 'webp', fixture('avatar-512-exif.webp')), 'photo_small': ('small.webp', 'webp', fixture('avatar-128-exif.webp'))}
        self.app.store.put_member('latin', self.app.store.get_member('latin'), pics)
        self.app.store.add_pending_members([(SCRIPTS[s], []) for s in cards], 'sheet.csv', 'account:ada')
        ok, why, _ = self.rebuild()
        self.assertTrue(ok, why)
        cfg = {'names': SCRIPTS, 'cards': cards, 'member': 'latin', 'programme': '/programmes/%s/' % self.PROGRAMME.split('/')[1],
               'sessions': {'member': sessions[0], 'editor': self.make('sophia', 'editor'), 'admin': self.admin}}
        for width in (390, 1440):
            for part in ('shown', 'desks'):
                with self.subTest(width=width, part=part):
                    self.drive('names.js', part=part, width=width, **cfg)


del WayBackIn


if __name__ == '__main__':
    unittest.main()
