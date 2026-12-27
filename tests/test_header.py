import os
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO
from tests.test_every_page import serve


@unittest.skipIf(missing(), missing())
class Header(unittest.TestCase):

    def check(self, *parts):
        return drive(self, 'header_browser.js', base=serve(self, REPO, os.path.join(REPO, 'content')), parts=parts)

    def test_one_mark_shows_where_you_are_on_every_page(self):
        self.check('marks', 'keys')

    def test_the_sun_slides_and_the_bar_closes_without_a_ghost(self):
        self.check('slides', 'shrinks', 'carries', 'calm', 'rests', 'languages')
