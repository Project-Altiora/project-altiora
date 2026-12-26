"""Editor tools: approve.py, check.py and forms.py."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

from tests.helpers import REPO, TODAY, TempContent, load, save


def run(tool, *args, stdin=''):
    return subprocess.run([sys.executable, os.path.join(REPO, 'tools', tool)] + list(args), input=stdin,
                          capture_output=True, text=True, timeout=120)


class Approve(unittest.TestCase):
    def setUp(self):
        self.tc = TempContent()

    def tearDown(self):
        self.tc.cleanup()

    def rec(self, coll, rid):
        return load(self.tc.path(coll, rid + '.json'))

    def test_publishing_needs_a_name_and_a_typed_yes(self):
        p = run('approve.py', '--content', self.tc.content, 'opportunities/harvard-cs50x')
        self.assertNotEqual(p.returncode, 0)
        p = run('approve.py', '--content', self.tc.content, 'opportunities/harvard-cs50x', '--by', 'Test Editor', stdin='no\n')
        self.assertEqual(self.rec('opportunities', 'harvard-cs50x')['status'], 'review')
        p = run('approve.py', '--content', self.tc.content, '--today', TODAY, 'opportunities/harvard-cs50x', '--by', 'Test Editor', stdin='yes\n')
        r = self.rec('opportunities', 'harvard-cs50x')
        self.assertEqual(r['status'], 'published')
        self.assertEqual((r['checks']['human_checked_on'], r['checks']['human_checked_by']), (TODAY, 'Test Editor'))
        self.assertIn('Costs not known', p.stdout)

    def test_a_broken_record_is_not_published(self):
        r = self.rec('opportunities', 'harvard-cs50x')
        r['apply_url'] = 'http://insecure.example/'
        save(self.tc.path('opportunities', 'harvard-cs50x.json'), r)
        p = run('approve.py', '--content', self.tc.content, 'opportunities/harvard-cs50x', '--by', 'X', '--yes')
        self.assertIn('Fix these first', p.stdout)
        self.assertEqual(self.rec('opportunities', 'harvard-cs50x')['status'], 'review')

    def test_sensitive_help_records_carry_a_warning(self):
        p = run('approve.py', '--content', self.tc.content, 'help/qa-emergency-999', '--by', 'X', stdin='no\n')
        self.assertIn('SENSITIVE', p.stdout)

    def test_unpublish_archive_and_waiting(self):
        run('approve.py', '--content', self.tc.content, 'opportunities/harvard-cs50x', '--by', 'X', '--yes')
        self.assertNotIn('opportunities/harvard-cs50x', run('approve.py', '--content', self.tc.content, '--waiting').stdout)
        run('approve.py', '--content', self.tc.content, 'opportunities/harvard-cs50x', '--unpublish', '--yes')
        self.assertEqual(self.rec('opportunities', 'harvard-cs50x')['status'], 'review')
        run('approve.py', '--content', self.tc.content, 'opportunities/harvard-cs50x', '--archive', '--yes')
        self.assertEqual(self.rec('opportunities', 'harvard-cs50x')['status'], 'archived')

    def test_guides_record_who_checked_them(self):
        run('approve.py', '--content', self.tc.content, '--today', TODAY, 'learn/claim-check', '--by', 'X', '--yes')
        r = self.rec('learn', 'claim-check')
        self.assertEqual((r['status'], r['checked_on']), ('published', TODAY))

    def test_unknown_records_are_refused(self):
        p = run('approve.py', '--content', self.tc.content, 'opportunities/does-not-exist', '--by', 'X', '--yes')
        self.assertNotEqual(p.returncode, 0)
        p = run('approve.py', '--content', self.tc.content, '../etc/passwd', '--by', 'X', '--yes')
        self.assertNotEqual(p.returncode, 0)


class Check(unittest.TestCase):
    def setUp(self):
        self.tc = TempContent()

    def tearDown(self):
        self.tc.cleanup()

    def test_clean_content_passes_and_lists_the_setup_gaps(self):
        site = load(self.tc.path('site.json'))
        site['contact']['email'] = ''
        save(self.tc.path('site.json'), site)
        p = run('check.py', '--content', self.tc.content, '--today', TODAY)
        self.assertEqual(p.returncode, 0, p.stdout)
        self.assertIn('Contact email: empty', p.stdout)
        self.assertIn('Learn for free: switched off', p.stdout)

    def test_a_published_listing_past_its_deadline_must_be_fixed(self):
        self.tc.publish('opportunities', 'gates-cambridge-scholarship')
        p = run('check.py', '--content', self.tc.content, '--today', '2027-01-10')
        self.assertEqual(p.returncode, 1)
        self.assertIn('gates-cambridge-scholarship: the deadline (2027-01-06) has passed', p.stdout)

    def test_a_badly_shaped_record_is_named_and_the_rest_is_still_checked(self):
        path = self.tc.path('opportunities', 'harvard-cs50x.json')
        rec = load(path)
        rec.update(interests=[1], dates='soon')
        save(path, rec)
        with open(self.tc.path('opportunities', 'broken.json'), 'w') as f:
            f.write('{')
        p = run('check.py', '--content', self.tc.content, '--today', TODAY)
        self.assertEqual(p.returncode, 1, p.stderr)
        for words in ('opportunities/harvard-cs50x: interests item 1 must be text', 'harvard-cs50x: dates must be a group of fields',
                      'opportunities/broken.json: cannot be read'):
            self.assertIn(words, p.stdout)

    def test_deadlines_coming_up_are_listed(self):
        p = run('check.py', '--content', self.tc.content, '--today', '2026-12-30')
        self.assertIn('deadline on 2027-01-06', p.stdout)

    def test_json_output(self):
        import json
        p = run('check.py', '--content', self.tc.content, '--today', TODAY, '--json')
        rep = json.loads(p.stdout)
        import glob
        files = glob.glob(os.path.join(self.tc.content, 'opportunities', '*.json'))
        self.assertEqual(rep['counts']['opportunities'], {'review': len(files)})


class FormsTool(unittest.TestCase):
    def setUp(self):
        self.tc = TempContent()
        self.data = tempfile.mkdtemp(prefix='altiora-data-')

    def tearDown(self):
        self.tc.cleanup()
        shutil.rmtree(self.data, ignore_errors=True)

    def forms(self, *args):
        return run('forms.py', '--data', self.data, '--content', self.tc.content, *args)

    def states(self):
        return [line.split()[-1] for line in self.forms('list').stdout.splitlines() if line.strip()]

    def admin_area(self, on):
        path = self.tc.path('modules.json')
        cfg = load(path)
        next(m for m in cfg['modules'] if m['id'] == 'admin-area').update(enabled=on, status='published' if on else 'review')
        save(path, cfg)

    def test_the_shared_link_is_retired_while_the_admin_area_is_on(self):
        self.admin_area(True)
        p = self.forms('invite', '--base', 'https://example.org/')
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('retired', p.stderr)
        self.assertEqual(self.states(), [])

    def test_one_shared_link_list_and_switch_off(self):
        self.admin_area(False)
        p = self.forms('invite', '--base', 'https://example.org/')
        self.assertEqual(p.returncode, 0, p.stderr)
        self.assertIn('https://example.org/forms/member-profile/#t=', p.stdout)
        self.assertIn('group chat', p.stdout)
        token = p.stdout.split('#t=')[1].split()[0]
        lst = self.forms('list').stdout
        self.assertNotIn(token, lst)
        self.assertEqual(self.states(), ['on'])
        self.forms('invite', '--base', 'https://example.org/')
        self.assertEqual(sorted(self.states()), ['off', 'on'], 'a new link switches off the old one')
        ref = [line.split()[0] for line in self.forms('list').stdout.splitlines() if line.split()[-1] == 'on'][0]
        self.assertEqual(self.forms('revoke', ref).returncode, 0)
        self.assertEqual(self.states(), ['off', 'off'])

    def test_links_for_one_member_and_long_links_are_refused(self):
        p = self.forms('invite', '--member', 'ney')
        self.assertNotEqual(p.returncode, 0)
        self.assertIn('shared link', p.stderr)
        self.assertNotEqual(self.forms('invite', '--days', '365').returncode, 0)
        self.assertEqual(self.states(), [])

    def test_withdraw_removes_the_profile_and_pictures(self):
        media = self.tc.path('members', 'media')
        os.makedirs(media)
        pic = os.path.join(media, 'ney-full-abcdef12.webp')
        with open(pic, 'wb') as f:
            f.write(b'x')
        save(self.tc.path('members', 'ney.json'), {'id': 'ney', 'status': 'published', 'name': 'Ney',
                                                   'photo': os.path.relpath(pic, REPO)})
        p = self.forms('withdraw', '--member', 'ney')
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.assertFalse(os.path.exists(self.tc.path('members', 'ney.json')))
        self.assertFalse(os.path.exists(pic))

    def test_withdraw_never_deletes_outside_the_pictures_folder(self):
        outside = os.path.join(self.tc.root, 'keep-me.txt')
        with open(outside, 'w') as f:
            f.write('x')
        save(self.tc.path('members', 'ney.json'), {'id': 'ney', 'status': 'published', 'name': 'Ney',
                                                   'photo': os.path.relpath(outside, REPO)})
        self.forms('withdraw', '--member', 'ney')
        self.assertTrue(os.path.exists(outside))


if __name__ == '__main__':
    unittest.main()
