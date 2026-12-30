"""The glass of the header, the phone's bar, the menus and the bar with the saved listings (docs/GLASS.md). What the styles and the
script share is checked here; what a visitor sees is measured in a browser by tests/glass_browser.js: where an edge behind the glass
appears for each colour, whether the glass shows what the page shows, the contrast of every word in the bar on every page, and that the
bar moves no word, never covers anything for good and costs nothing while the page rests."""
import os
import re
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO
from tests.test_every_page import pages, preview, serve

KINDS = ('/', '/about/', '/start/', '/help/', '/programmes/', '/programmes/global-health-literacy/', '/programmes/mental-health-wellbeing/',
         '/programmes/financial-digital-literacy/', '/programmes/youth-innovation-entrepreneurship/', '/opportunities/', '/volunteer/', '/team/', '/contact/',
         '/privacy/', '/ar/', '/ur/programmes/mental-health-wellbeing/', '/ru/start/')


def read(name):
    with open(os.path.join(REPO, 'src', 'header', name), encoding='utf-8') as f:
        return f.read()


def numbers(text):
    return [float(n) for n in re.findall(r'-?\d*\.?\d+', text)]


def light(colour):
    return sum(w * (c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for w, c in zip((.2126, .7152, .0722), (v / 255 for v in colour)))


def contrast(a, b):
    high, low = sorted((light(a), light(b)), reverse=True)
    return (high + .05) / (low + .05)


def hexed(text):
    return tuple(int(text[i:i + 2], 16) for i in (0, 2, 4))


class Numbers(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.css, look = read('header.css'), re.search(r'GLASS_LOOK = \{(.*?)\};', read('lens.js'))[1]
        cls.day, cls.dusk = ([v * 255 for v in numbers(re.search(r'%s: \[(.*?)\]' % n, look)[1])] for n in ('day', 'dusk'))
        cls.pane = numbers(re.search(r'--pane:([\d ]+)', cls.css)[1])
        cls.ink = hexed(re.search(r'\.bar,\.dock\{[^}]*?color:#(\w{6})', cls.css)[1])
        cls.cream = hexed(re.search(r'\.glassy \[data-night\]\{color:#(\w{6})', cls.css)[1])

    def test_the_plain_bar_and_the_glass_are_the_same_colour(self):
        for a, b in zip(self.pane, self.day):
            self.assertLess(abs(a - b), 1)

    def test_words_are_readable_before_the_glass_is_there(self):
        share = float(re.search(r'background:rgb\(var\(--pane\)/([\d.]+)\)', self.css)[1])
        for ground in ((0, 0, 0), (11, 10, 42), (232, 69, 47), (255, 255, 255)):
            self.assertGreaterEqual(contrast(self.ink, [p * share + g * (1 - share) for p, g in zip(self.pane, ground)]), 4.5)

    def test_words_are_readable_on_the_glass_itself_by_day_and_by_night(self):
        self.assertGreater(contrast(self.ink, self.day), 12)
        self.assertGreater(contrast(self.cream, self.dusk), 12)


@unittest.skipIf(missing(), missing())
class InTheBrowser(unittest.TestCase):

    def check(self, names, filled=False, **more):
        tc = preview(self) if filled else None
        return drive(self, 'glass_browser.js', base=serve(self, tc.out, tc.content) if tc else serve(self, REPO, os.path.join(REPO, 'content')), check=names, **more)['data']

    def test_the_rim_bends_and_splits_the_light_and_the_middle_is_calm(self):
        self.check('bending,follows')

    def test_the_glass_shows_what_the_page_shows(self):
        self.check('painter', filled=True, painted=KINDS)

    def test_every_word_in_the_bar_is_readable_on_every_kind_of_page(self):
        self.assertGreaterEqual(self.check('readable', filled=True, pages=KINDS)['contrast'], 4.5)

    def test_every_word_in_the_bar_is_readable_on_all_other_pages(self):
        others = [p for p in pages(REPO) if p not in KINDS and p != '/404.html']
        self.assertGreater(len(others), 8)
        self.assertGreaterEqual(self.check('readable', pages=others)['contrast'], 4.5)

    def test_the_menus_grow_out_of_it_and_shrink_back(self):
        self.check('menus')

    def test_a_quick_press_and_the_small_bar(self):
        self.check('first,pill')

    def test_it_turns_solid_when_asked_and_survives_a_lost_picture(self):
        self.check('solid,lost')

    def test_no_word_moves_and_nothing_stays_covered(self):
        self.check('still,inside')

    def test_one_sun_marks_the_page_and_can_be_dragged_to_another(self):
        self.check('sun')

    def test_nothing_runs_while_the_page_rests(self):
        self.check('rest')

    def test_the_bar_with_the_saved_listings(self):
        self.check('saved', filled=True)


if __name__ == '__main__':
    unittest.main()
