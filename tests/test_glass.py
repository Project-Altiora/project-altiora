"""The glass of the header, the phone menu, the language list and the saved-listings tray (docs/GLASS.md). The numbers the styles and
the script share, and the contrast of the tints over black and over white, are checked here; everything a visitor sees is checked in a
browser by tests/glass_browser.js, which needs Playwright and axe (ALTIORA_AXE) and measures pixels: what bends, what softens, which
tone the bar takes, how it forms, and the contrast of the header's words at every step of every trip through the film."""
import os
import re
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import OWN_DESIGN, REPO
from tests.test_every_page import pages, preview, serve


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


class Numbers(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.css, cls.script = read('header.css'), read('glass.js')
        steps = numbers(re.search(r'TINTS = \[(\[.*?\])\];', cls.script)[1])
        cls.tints = [steps[i:i + 5] for i in range(0, len(steps), 5)]

    def style(self, start, name):
        return re.search(re.escape(start) + r'[^}]*?--%s:([^;}]+)' % name, self.css)[1]

    def test_the_styles_and_the_script_agree(self):
        self.assertEqual(len(self.tints), 4)
        for start, tint in (('.bar,.tray{', self.tints[0]), ('.tray[data-tone="dark"]){', self.tints[3])):
            self.assertEqual([x for n in ('tint', 'base', 'core') for x in numbers(self.style(start, n))], tint)
        slim, thick = (float(re.search(r'%s = \{ band: ([\d.]+)' % n, self.script)[1]) for n in ('SLIM', 'THICK'))
        self.assertEqual(self.style('.glass{', 'band'), 'calc(var(--bar-h)*%s)' % ('%g' % slim).lstrip('0'))
        self.assertEqual(self.style('.langs-bar .glass{display', 'band'), '%gpx' % thick)
        radius, band = (numbers(self.style('.tray .glass{', n))[0] for n in ('r', 'band'))
        self.assertLess(abs(band - slim * 2 * radius), 1)

    def test_words_stay_readable_over_anything_at_every_step_from_light_to_dark(self):
        ink, cream = (55, 26, 38), (255, 245, 230)
        self.assertIn('color:#%02x%02x%02x' % ink, self.css)
        self.assertIn('[data-tone="dark"] .bar{color:#%02x%02x%02x}' % cream, self.css)
        worst = 99
        for i in range(201):
            tone = i / 200
            a, b, t = (*self.tints[:2], tone * 2) if tone < .5 else (*self.tints[2:], tone * 2 - 1)
            *tint, base, core = (x + (y - x) * t for x, y in zip(a, b))
            for ground in (0, 128, 255):
                seen = [v + (ground - v) * (1 - base) * (1 - core) for v in tint]
                worst = min(worst, contrast(ink if tone < .5 else cream, seen))
        self.assertGreaterEqual(round(worst, 2), 4.5)


@unittest.skipIf(missing(), missing())
class InTheBrowser(unittest.TestCase):

    def check(self, names, **more):
        return drive(self, 'glass_browser.js', base=serve(self, REPO, os.path.join(REPO, 'content')) + '/', check=names, **more)['data']

    def tray(self):
        tc = preview(self)
        return serve(self, tc.out, tc.content) + '/'

    def test_the_rim_bends_light_moves_and_text_softens_under_the_bar(self):
        self.check('bending,light,edge')

    def test_the_bar_takes_the_tone_of_what_is_behind_it_on_every_page(self):
        found = [p[1:] for p in pages(REPO) if p != '/' and p[1:] + 'index.html' not in OWN_DESIGN]
        self.assertGreater(len(found), 20)
        self.assertGreaterEqual(self.check('tones', pages=found)['contrast'], 4.5)

    def test_it_forms_by_bending_and_never_lies_on_other_glass(self):
        self.check('forming,single', tray=self.tray())

    def test_the_menus_grow_out_of_it_and_it_turns_solid_when_asked(self):
        self.check('menu,solid,elsewhere')

    def test_words_stay_readable_at_every_step_of_every_trip(self):
        trips = self.check('trips')['trips']
        self.assertEqual(len(trips), 16)

    def test_the_film_hands_the_glass_over_and_the_page_can_take_it_back(self):
        self.check('handover,letgo')

    def test_it_keeps_the_tone_of_the_film_and_costs_no_extra_pass(self):
        self.check('along,cost,places')


if __name__ == '__main__':
    unittest.main()
