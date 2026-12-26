"""Every page of every translation, in a real browser at 320 and 1440 pixels, with the checks of tests/test_every_page.py: axe with the
WCAG 2.2 A and AA rules, no sideways scroll, text spacing, control sizes, field borders, focus, and names. Also here: nothing is cut
off or covered, Arabic letters are not spaced or slanted, arrows and the logo follow the reading direction, and the list of languages
opens. Needs Playwright and axe (ALTIORA_AXE)."""
import os
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO
from tests.test_every_page import LANGUAGES, pages, serve


@unittest.skipIf(missing(), missing())
class EveryLanguage(unittest.TestCase):

    def look(self, *codes):
        found = pages(REPO, *codes)
        self.assertGreaterEqual(len(found), 16 * len(codes))
        got = drive(self, 'every_page.js', base=serve(self, REPO, os.path.join(REPO, 'content')), pages=found, name='-'.join(codes), widths=[320, 1440], use=False,
                    menu=['/%s/about/' % c for c in codes], shoot=['/%s/%s' % (c, p) for c in codes for p in ('', 'help/', 'team/')], languages=True)
        self.assertGreater(got['data']['stops'], 500)

    def test_arabic(self):
        self.look('ar')

    def test_urdu(self):
        self.look('ur')

    def test_chinese(self):
        self.look('zh')

    def test_hindi(self):
        self.look('hi')

    def test_spanish(self):
        self.look('es')

    def test_french(self):
        self.look('fr')

    def test_bengali(self):
        self.look('bn')

    def test_portuguese(self):
        self.look('pt')

    def test_indonesian(self):
        self.look('id')

    def test_russian(self):
        self.look('ru')

    def test_no_language_is_left_out(self):
        self.assertEqual(set(LANGUAGES), {'ar', 'ur', 'zh', 'hi', 'es', 'fr', 'bn', 'pt', 'id', 'ru'})


if __name__ == '__main__':
    unittest.main()
