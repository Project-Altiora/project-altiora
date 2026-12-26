"""Every inner page with forced colours on (Windows contrast themes), dark at 390 pixels and light at 1440: the logo and every icon that
is a control's only sign are still drawn, fields, menus, trays and dialogs keep an edge, the current page and a disabled button still
look it, nothing lies on a picture, every control shows its focus, and axe finds nothing. The signed-in pages need PostgreSQL
(ALTIORA_TEST_DATABASE_URL). All people, apps and services here are synthetic."""
import os
import unittest

from tests.browser_kit import SHOTS, drive, missing
from tests.helpers import png
from tests.test_every_page import TITLE, pages, preview, serve
from tests.test_members import _skip_inherited
from tests import test_right_to_left as RTL


@unittest.skipIf(missing(), missing())
class InnerPages(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.photo = os.path.join(SHOTS, 'white.png')
        with open(cls.photo, 'wb') as f:
            f.write(png(800, 800, lambda y: bytes((250 if y < 400 else 10,)) * 2400))

    def check(self, home, menu, shoot, stops, width=0):
        tc = preview(self)
        found = [x for x in pages(tc.out, *home.split()) if x != ('/%s/' % home if home else '/')]
        got = drive(self, 'forced_colours.js', base=serve(self, tc.out, tc.content), pages=found, title=TITLE, photo=self.photo, menu=menu, shoot=shoot, width=width)
        self.assertGreater(got['data']['stops'], stops)
        return found

    def every_inner_page(self, width):
        found = self.check('', ['/about/', '/start/'], {'/start/': 'start', '/opportunities/': 'finder', '/team/': 'team', '/help/': 'help',
                                                         '/programmes/global-health-literacy/': 'programme', '/about/': 'about'}, 1000, width)
        self.assertGreater(len(found), 43)

    def test_every_inner_page_dark_at_390_pixels(self):
        self.every_inner_page(390)

    def test_every_inner_page_light_at_1440_pixels(self):
        self.every_inner_page(1440)

    def test_every_inner_page_in_arabic(self):
        found = self.check('ar', ['/ar/about/'], {'/ar/start/': 'start-ar', '/ar/team/': 'team-ar'}, 700)
        self.assertGreater(len(found), 14)


@_skip_inherited
class SignedIn(RTL.SignedIn):

    test_right_to_left_and_as_built = None

    def test_the_signed_in_pages(self):
        self.drive('forced_colours.js', **self.desks())


if __name__ == '__main__':
    unittest.main()
