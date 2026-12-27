import unittest

from tests.browser_kit import drive, missing
from tests.test_every_page import serve
from tests.test_sky import finder


@unittest.skipIf(missing(), missing())
class Tide(unittest.TestCase):

    def served(self, listings):
        tc = finder(self, listings)
        return serve(self, tc.out, tc.content)

    def test_random_changes_never_lay_one_line_over_another(self):
        got = drive(self, 'tide_browser.js', parts=['words'], base=self.served(39), few=self.served(3))
        self.assertEqual(len(got['steps']), 5)

    def test_the_new_list_is_real_from_the_first_frame(self):
        drive(self, 'tide_browser.js', parts=['first', 'phone', 'less'], base=self.served(39))


if __name__ == '__main__':
    unittest.main()
