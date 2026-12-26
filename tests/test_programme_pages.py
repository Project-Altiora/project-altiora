"""What a comparison of the words cannot see on What we do and the programme pages: planned work looks planned and cannot be pressed,
the four lessons and their three figures keep their shape in all eleven languages, small pictures wait until somebody gets near them,
the two buttons lead where they say, and the ready messages on Contact show every line. Needs Playwright and axe (ALTIORA_AXE)."""
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import TempContent, load, save
from tests.test_every_page import LANGUAGES, serve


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
