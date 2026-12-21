"""The 15 hardcoded scholar entries (src/data/scholars.json) are gone. The roster lists the member cards in the store
and every account, the public team page lists only approved profiles, and nothing in the database is lost: cards,
profiles and accounts stay, including people whose names match a removed entry. Every name and id here is synthetic
and exists only in the tests. The database tests need PostgreSQL (ALTIORA_TEST_DATABASE_URL)."""
import os
import re
import subprocess
import sys
import tempfile
import unittest

from tests.helpers import REPO

try:
    import tests.test_admin_area as TA
    from tests.test_members import _skip_inherited
    from altiora import api
    from altiora import site
    HAVE_AREA = True
except Exception:
    HAVE_AREA = False

CODE = ('altiora', 'tools', 'static', 'build.py')


class SourceGone(unittest.TestCase):

    def test_the_hardcoded_list_is_gone_and_nothing_reads_it(self):
        self.assertFalse(os.path.exists(os.path.join(REPO, 'src', 'data', 'scholars.json')))
        found = []
        for top in CODE:
            path = os.path.join(REPO, top)
            files = [path] if os.path.isfile(path) else [os.path.join(d, f) for d, _, fs in os.walk(path) for f in fs]
            for f in files:
                if f.endswith(('.py', '.js')):
                    with open(f, encoding='utf-8') as fh:
                        if re.search(r'scholars\.json|scholar_name', fh.read()):
                            found.append(os.path.relpath(f, REPO))
        self.assertEqual(found, [])


if HAVE_AREA:
    @_skip_inherited
    class WithTheDatabase(TA.RoleLimits.__bases__[0]):
        """The roster, accounts and the public team page once only the database holds member cards."""

        def setUp(self):
            super().setUp()
            for t in ('altiora_sessions', 'altiora_account_links', 'altiora_accounts', 'altiora_member_media',
                      'altiora_members'):
                self.db('delete from %s' % t)

        def card(self, mid, name, status='card', focus=()):
            rec = {'id': mid, 'name': name, 'status': status, 'focus': list(focus)}
            if status == 'published':
                rec.update(statement='A synthetic statement for the test.', consent_recorded_on='2026-12-01')
            self.app.store.put_member(mid, rec, {})

        def roster(self, session):
            st, j, _ = self.call('GET', '/api/manage/roster', session=session)
            self.assertEqual(st, 200, j)
            return {c['id']: c for c in j['cards']}

        def built(self, preview=False):
            content, cleanup = self.app.store.materialize(self.tc.content)
            out = tempfile.mkdtemp(prefix='altiora-team-')
            try:
                p = subprocess.run([sys.executable, os.path.join(REPO, 'build.py'), '--content', content, '--out', out]
                                   + (['--preview'] if preview else []), capture_output=True, text=True, timeout=300)
                self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
                read = lambda *rel: open(os.path.join(out, *rel), encoding='utf-8').read()
                return read('team', 'index.html'), read('programmes', 'mental-health-wellbeing', 'index.html')
            finally:
                cleanup()

        def test_the_roster_lists_only_database_cards_and_accounts(self):
            admin = self.make('synthetic-admin', 'admin')
            self.card('ney', 'Ney')
            self.card('synthetic-live', 'Synthetic Live', 'published')
            self.app.store.create_account('synthetic-nocard', 'member', by='test')
            r = self.roster(admin)
            self.assertEqual(sorted(r), ['ney', 'synthetic-admin', 'synthetic-live', 'synthetic-nocard'])
            self.assertEqual((r['ney']['name'], r['ney']['no_card'], r['ney']['account']), ('Ney', False, None))
            self.assertEqual((r['synthetic-live']['profile'], r['synthetic-live']['focus']), (True, []))
            self.assertEqual((r['synthetic-nocard']['name'], r['synthetic-nocard']['no_card']), ('synthetic-nocard', True))
            self.assertEqual(r['synthetic-nocard']['account']['role'], 'member')
            self.assertEqual(r['synthetic-admin']['account']['role'], 'admin')
            self.db('delete from altiora_sessions')
            self.db('delete from altiora_accounts')
            self.db('delete from altiora_members')
            self.assertEqual(self.app.cards(), [])

        def test_an_account_without_a_card_still_signs_in_and_writes_its_profile(self):
            s = self.make('synthetic-nocard')
            values = {'name': 'Synthetic Person', 'statement': 'A synthetic statement for the test.', 'bio': ''}
            st, j, _ = self.call('POST', '/api/account/profile', {'values': values, 'consent': True}, session=s)
            self.assertEqual(st, 200, j)
            m = self.app.store.get_member('synthetic-nocard')
            self.assertEqual((m['name'], m['status']), ('Synthetic Person', 'published'))
            self.assertEqual([c['id'] for c in self.app.cards()], ['synthetic-nocard'])
            self.assertNotIn('no_card', self.app.cards()[0])

        def test_the_public_team_page_shows_only_approved_profiles(self):
            self.card('ney', 'Ney')
            self.card('sophia', 'Sophia', 'review')
            self.card('kimberly', 'Kimberly', 'published',
                      [{'foundation': 'health', 'interest': 'Synthetic interest', 'programme': 'health/mental-health-wellbeing'}])
            self.card('synthetic-nofocus', 'Synthetic Nofocus', 'published')
            self.app.store.create_account('synthetic-nocard', 'member', by='test')
            team, programme = self.built()
            names = re.findall(r'<h3 id="name-([a-z0-9-]+)"', team)
            self.assertEqual(sorted(names), ['kimberly', 'synthetic-nofocus'])
            self.assertIn('2 scholars from around the world', team)
            for absent in ('Ney', 'Sophia', 'synthetic-nocard'):
                self.assertNotIn(absent, team)
            self.assertIn('href="../../team/#kimberly"', programme)
            self.assertNotIn('synthetic-nofocus', programme)
            team, _ = self.built(preview=True)
            self.assertIn('name-sophia', team)
            self.assertNotIn('name-ney', team)

        def test_with_no_published_profile_the_team_page_says_so(self):
            self.card('ney', 'Ney')
            team, programme = self.built()
            self.assertIn('No profiles have been published yet.', team)
            self.assertNotIn('The scholars', programme)


if __name__ == '__main__':
    unittest.main()
