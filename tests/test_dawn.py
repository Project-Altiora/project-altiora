import os
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO
from tests.test_every_page import serve


@unittest.skipIf(missing(), missing())
class Dawn(unittest.TestCase):

    def check(self, *parts):
        return drive(self, 'dawn_browser.js', base=serve(self, REPO, os.path.join(REPO, 'content')), parts=parts)

    def test_the_site_opens_at_night_once_and_is_light_soon(self):
        self.check('opens', 'once', 'slow')

    def test_the_words_can_be_read_from_the_first_moment(self):
        self.check('words')

    def test_any_input_ends_it_and_still_counts(self):
        self.check('ends', 'same')
