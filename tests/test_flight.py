import os
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO
from tests.test_every_page import serve


@unittest.skipIf(missing(), missing())
class Flight(unittest.TestCase):

    def check(self, *parts):
        return drive(self, 'flight_browser.js', base=serve(self, REPO, os.path.join(REPO, 'content')), parts=parts)

    def test_there_is_one_planet_and_it_crosses_no_word(self):
        self.check('flights')

    def test_it_can_be_turned_round_and_held(self):
        self.check('turns')

    def test_on_a_phone_it_comes_down_from_the_sky_in_every_language(self):
        self.check('hops')

    def test_the_stamp_has_its_planet_when_nothing_flies(self):
        self.check('without')
