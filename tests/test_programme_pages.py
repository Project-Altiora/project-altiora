"""What a comparison of the words cannot see on What we do and the programme pages: every initiative is a name and one sentence until
somebody opens it, a plan is called a plan and cannot be pressed, the four lessons and their three figures keep their shape in all eleven
languages, no picture is fetched before it is needed, the two buttons lead where they say, and the ready messages on Contact show every
line. The browser part needs Playwright and axe (ALTIORA_AXE)."""
import os
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO, TempContent, load, save
from tests.test_every_page import LANGUAGES, serve


class Plans(unittest.TestCase):

    def test_every_initiative_is_one_sentence_that_does_not_sound_finished(self):
        found = [x for p in load(os.path.join(REPO, 'src', 'data', 'programmes.json'))['programmes'] for x in p['initiatives']]
        self.assertEqual(len(found), 15)
        for x in found:
            self.assertRegex(x['sentence'], r'^[^.!?]+\.$', x['name'])
            self.assertLessEqual(len(x['sentence'].split()), 20, x['name'])
            self.assertRegex(x['sentence'], r'(?i)\bwe (are|plan|want|have planned)\b', x['name'])


@unittest.skipIf(missing(), missing())
class ProgrammePages(unittest.TestCase):

    def test_the_shapes_the_pictures_and_the_buttons(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        site = load(tc.path('site.json'))
        site['contact'].update(email='team@example.org', email_checked_on='2026-12-01')
        save(tc.path('site.json'), site)
        built = tc.build()
        self.assertEqual(built.returncode, 0, built.stdout + built.stderr)
        got = drive(self, 'programme_pages.js', base=serve(self, tc.out, tc.content), codes=[''] + [x + '/' for x in LANGUAGES])
        self.assertEqual(got['data']['codes'], 11)


if __name__ == '__main__':
    unittest.main()
