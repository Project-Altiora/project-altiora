"""The whole build: what is published, what never is, and the switches in modules.json."""
import os
import re
import unittest

from tests.helpers import TempContent, load, save

NOTE = 'EDITOR-ONLY-NOTE: this sentence must never be published anywhere.'


class Production(unittest.TestCase):
    """One production build with a single approved listing."""

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        cls.tc.publish('opportunities', 'harvard-cs50x', editor_notes=NOTE)
        cls.tc.publish('help', 'qa-emergency-999')
        p = cls.tc.build()
        cls.proc = p
        cls.files = cls.tc.read_all()

    @classmethod
    def tearDownClass(cls):
        cls.tc.cleanup()

    def test_build_succeeds_without_problems(self):
        self.assertEqual(self.proc.returncode, 0, self.proc.stdout + self.proc.stderr)
        self.assertNotIn('PROBLEM', self.proc.stdout)

    def test_expected_pages_exist(self):
        for rel in ('index.html', 'start/index.html', 'opportunities/index.html', 'opportunities/harvard-cs50x/index.html',
                    'volunteer/index.html', 'help/index.html', 'team/index.html', 'contact/index.html', 'about/index.html',
                    'privacy/index.html', 'accessibility/index.html', 'corrections/index.html', '404.html',
                    'search-index.json', 'sitemap.xml', 'robots.txt'):
            self.assertTrue(rel in self.files, rel)

    def test_approved_listing_is_published_and_the_others_are_not(self):
        self.assertIn('CS50x', self.files['opportunities/index.html'])
        self.assertNotIn('Gates Cambridge', ''.join(self.files.values()))
        self.assertFalse(os.path.exists(os.path.join(self.tc.out, 'opportunities', 'gates-cambridge-scholarship')))
        self.assertIn('999', self.files['help/index.html'])

    def test_editor_notes_and_checker_names_never_appear(self):
        everything = ''.join(self.files.values())
        self.assertNotIn('EDITOR-ONLY-NOTE', everything)
        self.assertNotIn('Test Editor', everything)
        self.assertNotIn('Waiting for review', everything)

    def test_switched_off_modules_are_absent(self):
        for rel in self.files:
            self.assertFalse(rel.startswith(('learn/', 'start-a-project/')), rel)
        self.assertNotIn('href="learn/"', self.files['index.html'])

    def test_forms_waiting_for_review_or_switched_off_are_not_built(self):
        self.assertFalse([r for r in self.files if r.startswith('forms/')])
        self.assertNotIn('forms/', self.files['sitemap.xml'])

    def test_no_link_points_at_a_page_that_was_not_built(self):
        for rel, text in self.files.items():
            if not rel.endswith('.html'):
                continue
            for u in re.findall(r'href="([^"#?]+)', text):
                if u.startswith(('http', 'mailto:', 'tel:', 'data:', '/')) or "'+" in u:
                    continue
                target = os.path.normpath(os.path.join(self.tc.out, os.path.dirname(rel), u))
                if u.endswith('/'):
                    target = os.path.join(target, 'index.html')
                self.assertTrue(os.path.exists(target) or 'frames/' in u, '%s -> %s' % (rel, u))

    def test_home_page_stays_small(self):
        self.assertLess(len(self.files['index.html'].encode()), 200_000)

    def test_calendar_file_for_a_listing_without_a_deadline_is_not_offered(self):
        self.assertNotIn('.ics', self.files['opportunities/harvard-cs50x/index.html'])


class Preview(unittest.TestCase):
    def test_preview_shows_waiting_records_and_says_so(self):
        tc = TempContent()
        try:
            p = tc.build('--preview')
            self.assertEqual(p.returncode, 0, p.stdout)
            files = tc.read_all()
            self.assertIn('Gates Cambridge', files['opportunities/index.html'])
            self.assertIn('Waiting for review', files['opportunities/gates-cambridge-scholarship/index.html'])
            self.assertIn('noindex', files['opportunities/index.html'])
            self.assertIn('noindex', files['forms/member-profile/index.html'])
            self.assertFalse('forms/feedback/index.html' in files)
        finally:
            tc.cleanup()

    def test_modules_can_be_switched_on_without_code(self):
        tc = TempContent()
        try:
            m = load(tc.path('modules.json'))
            for mod in m['modules']:
                if mod['id'] == 'learn':
                    mod.update(enabled=True, status='published')
            save(tc.path('modules.json'), m)
            for g in os.listdir(tc.path('learn')):
                if g.endswith('.json') and not g.startswith('_'):
                    r = load(tc.path('learn', g))
                    r['status'] = 'published'
                    save(tc.path('learn', g), r)
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout)
            files = tc.read_all()
            self.assertIn('learn/index.html', files)
            self.assertIn('learn/budget-worksheet/index.html', files)
            self.assertNotIn('start-a-project/index.html', files)
        finally:
            tc.cleanup()


class Refuses(unittest.TestCase):
    def test_a_broken_record_stops_the_build(self):
        tc = TempContent()
        try:
            r = load(tc.path('opportunities', 'harvard-cs50x.json'))
            r['apply_url'] = 'http://insecure.example/'
            save(tc.path('opportunities', 'harvard-cs50x.json'), r)
            p = tc.build()
            self.assertNotEqual(p.returncode, 0)
            self.assertIn('apply_url', p.stdout + p.stderr)
        finally:
            tc.cleanup()

    def test_an_unapproved_member_profile_is_not_published(self):
        tc = TempContent()
        try:
            save(tc.path('members', 'ney.json'), {'id': 'ney', 'status': 'review', 'name': 'Ney',
                                                  'statement': 'An unapproved synthetic statement for the tests.'})
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout)
            self.assertNotIn('unapproved synthetic statement', ''.join(tc.read_all().values()))
        finally:
            tc.cleanup()


if __name__ == '__main__':
    unittest.main()
