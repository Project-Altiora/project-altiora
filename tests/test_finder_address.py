"""The finder and Volunteer never put a visitor's age or country into the page's address or the browser's history. A visitor who
wants a link with them copies one, and links made before still work. Needs Playwright and axe (ALTIORA_AXE)."""
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import TempContent
from tests.test_deadlines_browser import serve


@unittest.skipIf(missing(), missing())
class FinderAddress(unittest.TestCase):

    def test_age_and_country_stay_out_of_the_address(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        p = tc.build('--preview')
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        httpd = serve(tc.out)
        self.addCleanup(httpd.server_close)
        self.addCleanup(httpd.shutdown)
        drive(self, 'finder_address.js', base='http://127.0.0.1:%d' % httpd.server_port)
