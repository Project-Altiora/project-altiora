import json
import os
import re
import unittest

import tests.test_accounts as TC
import tests.test_admin_area as TA
import tests.test_server as T
from altiora import site as W
from altiora import site_settings
from altiora.util import load_json
from tests.browser_kit import BrowserArea
from tests.test_members import _skip_inherited

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Wording(unittest.TestCase):

    def test_a_page_that_went_off_by_itself_says_why(self):
        contact = {'id': 'contact', 'title': 'Contact', 'enabled': True, 'owner': 'web team'}
        self.assertEqual(site_settings._module(contact, [])['why'], 'Off by itself until a contact address is set below.')
        self.assertEqual(site_settings._module(contact, ['contact'])['why'], '')
        self.assertIn('ALTIORA_ENABLE', site_settings._module(dict(contact, enabled=False), ['contact'])['why'])
        spoken = {'id': 'search-languages', 'title': 'Search', 'enabled': True, 'status': 'published', 'owner': 'web team', 'switched_off_because': 'Nobody has checked the words yet.'}
        self.assertIn('content/search-words.json', site_settings._module(spoken, [])['why'])
        self.assertEqual(site_settings._module(dict(spoken, enabled=False, status='review'), [])['why'], 'Nobody has checked the words yet.')

    def test_every_place_the_page_names_is_there(self):
        owners = {m['id']: m.get('owner') for m in load_json(os.path.join(ROOT, 'content', 'modules.json'))['modules']}
        for w in load_json(os.path.join(ROOT, 'content', 'wording.json'))['wording']:
            with self.subTest(w['what']):
                self.assertTrue(bool(w.get('decides')) != bool(w.get('module')))
                self.assertTrue(w.get('decides') or owners.get(w['module']))
                self.assertTrue(bool(w.get('file')) != bool(w.get('place')))
                if not w.get('file'):
                    continue
                path = os.path.join(ROOT, w['file'])
                self.assertTrue(os.path.exists(path))
                if w.get('part') and path.endswith('.json'):
                    self.assertIn(w['part'], load_json(path))
                elif w.get('part'):
                    with open(path, encoding='utf-8') as f:
                        self.assertRegex(f.read(), r'(?m)^(def )?%s\b' % re.escape(w['part']))

    def test_every_words_file_in_content_is_on_the_list(self):
        named = {w.get('file', '') for w in load_json(os.path.join(ROOT, 'content', 'wording.json'))['wording']}
        records = {'countries.json', 'languages.json', 'legacy-routes.json', 'team-media.json', 'wording.json'}
        files = {n for n in os.listdir(os.path.join(ROOT, 'content')) if n.endswith('.json')} - records
        self.assertEqual({n for n in files if 'content/' + n not in named}, set())


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the settings tests')
@_skip_inherited
class Settings(TC.People, TA.RoleLimits.__bases__[0]):

    def test_editors_and_admins_read_what_is_on_and_who_decides(self):
        self.card('eve', 'Synthetic Eve')
        editor = self.make('eve', 'editor')
        for session in (self.admin, editor):
            code, j = self.call('GET', '/api/manage/settings', session=session)[:2]
            self.assertEqual(code, 200, j)
        built = set(load_json(os.path.join(self.app.site, W.MANIFEST))['modules'])
        self.assertEqual({m['id'] for m in j['modules'] if m['on']}, built)
        off = {m['id']: m for m in j['modules'] if not m['on']}
        self.assertTrue(all(m['why'] and m['owner'] for m in off.values()))
        self.assertIn('Ad Altiora, Towards higher', [o['value'] for o in j['organisation']])
        letter = next(w for w in j['wording'] if w['what'].startswith('The founder'))
        self.assertEqual((letter['file'], letter['decides']), ('content/home.json', 'the project lead'))

    def test_members_and_visitors_cannot(self):
        self.card('pat', 'Synthetic Pat')
        member = self.make('pat')
        self.assertEqual(self.call('GET', '/api/manage/settings', session=member)[0], 403)
        self.assertEqual(self.call('GET', '/api/manage/settings')[0], 401)


class SettingsInTheBrowser(TC.People, BrowserArea):

    def test_the_page_reads_well_and_changes_nothing(self):
        for width in (390, 1440):
            with self.subTest(width=width):
                self.setUp()
                got = self.drive('site_settings.js', width=width, session=self.admin)
                self.assertEqual([p for p in got['posts'] if not p.endswith('/log')], [])


if __name__ == '__main__':
    unittest.main()
