import unittest

from tests.browser_kit import drive, missing
from tests.test_every_page import serve
from tests.test_sky import finder


@unittest.skipIf(missing(), missing())
class Finder(unittest.TestCase):

    def test_the_filters_stay_in_reach_and_the_comparison_can_be_read(self):
        tc = finder(self, 39)
        drive(self, 'finder_browser.js', parts=['panel', 'compare'], base=serve(self, tc.out, tc.content))


if __name__ == '__main__':
    unittest.main()
