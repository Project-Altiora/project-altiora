import os
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO, TempContent
from tests.test_every_page import LANGUAGES, pages, serve


@unittest.skipIf(missing(), missing())
class Pocket(unittest.TestCase):

    def check(self, *parts, **more):
        return drive(self, 'pocket_browser.js', base=serve(self, REPO, os.path.join(REPO, 'content')), parts=parts, pages=pages(REPO), languages=[''] + LANGUAGES, **more)

    def test_the_bar_stands_in_one_place_and_covers_no_words(self):
        self.check('stands')

    def test_the_name_reads_well_at_the_top_of_every_page(self):
        self.check('tops')

    def test_the_menu_answers_a_tap_a_pull_and_a_slide(self):
        self.check('pulls', 'keys', 'turning')

    def test_the_menu_follows_a_page_that_changes_under_it(self):
        self.check('late')

    def test_the_light_slides_between_the_stages_of_the_film(self):
        self.check('slides')

    def test_the_bar_without_scripts_motion_or_colours(self):
        self.check('bare')

    def test_the_words_of_every_language_fit(self):
        self.check('languages')

    def test_saved_listings_share_the_row_with_the_menu(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        p = tc.build('--preview')
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        self.check('saved', tray=serve(self, tc.out, tc.content))
