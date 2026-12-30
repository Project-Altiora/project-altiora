"""The list of opportunities while it changes: the wave through the list, the pressed box that stays under the pointer, quick
changes of mind, the list as a sheet over the filters on small screens, the same without motion, and what the search loads
and when (docs/FINDER.md). Runs in a real browser on a preview of every listing in the repository; needs Playwright and axe
(ALTIORA_AXE)."""
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import TempContent
from tests.test_deadlines_browser import serve


@unittest.skipIf(missing(), missing())
class Finder(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        p = cls.tc.build('--preview')
        assert p.returncode == 0, p.stdout + p.stderr
        cls.httpd = serve(cls.tc.out)

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tc.cleanup()

    def drive(self, script, **cfg):
        return drive(self, script, base='http://127.0.0.1:%d' % self.httpd.server_address[1], **cfg)

    def test_the_wave_through_the_list(self):
        self.drive('tide.js')

    def test_what_the_search_loads_and_when(self):
        self.drive('finder_search.js')


if __name__ == '__main__':
    unittest.main()
