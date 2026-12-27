import unittest

from tests.browser_kit import drive, missing
from tests.test_every_page import pages, preview, serve


@unittest.skipIf(missing(), missing())
class Day(unittest.TestCase):

    def test_from_night_to_dusk_and_easy_to_read_all_the_way(self):
        tc = preview(self)
        found = [p for p in pages(tc.out) if not p.startswith('/opportunities/') or p.count('/') < 3][:60]
        listings = [p for p in pages(tc.out) if p.startswith('/opportunities/') and p.count('/') == 3][:3]
        self.assertGreater(len(found), 30)
        got = drive(self, 'day_browser.js', base=serve(self, tc.out, tc.content), pages=found + listings)
        self.assertGreater(got['data']['measured'], 2500)
