import json
import math
import os
import re
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO, TODAY, TempContent, load, save
from tests.test_every_page import serve


def finder(test, listings):
    tc = TempContent()
    test.addCleanup(tc.cleanup)
    names = sorted(f[:-5] for f in os.listdir(tc.path('opportunities')) if f.endswith('.json'))
    for i in range(listings):
        if i < len(names):
            tc.publish('opportunities', names[i])
            continue
        copy = load(tc.path('opportunities', names[i % len(names)] + '.json'))
        copy.update(id='synthetic-%d' % i, title='Synthetic listing number %d' % i, status='published')
        copy['checks'].update(human_checked_on=TODAY, human_checked_by='Test Editor')
        save(tc.path('opportunities', copy['id'] + '.json'), copy)
    tc.no_deadline_has_passed()
    p = tc.build()
    test.assertEqual(p.returncode, 0, p.stdout + p.stderr)
    return tc


class Stars(unittest.TestCase):

    def test_every_star_is_a_listing(self):
        for n in (0, 1, 39, 100):
            tc = finder(self, n)
            with open(os.path.join(tc.out, 'opportunities', 'index.html'), encoding='utf-8') as f:
                page = f.read()
            sky = re.search(r'<div class="sky" aria-hidden="true">(.*?)</div>', page, re.S)[1]
            stars = re.findall(r'<a class="star[^"]*" href="\.\./opportunities/([^/"]+)/" data-star="([^"]+)"', sky)
            self.assertEqual((n, len(stars)), (n, min(n, 85)))
            self.assertEqual([a for a, _ in stars], [b for _, b in stars])
            self.assertEqual(len(set(stars)), len(stars))
            for listing, _ in stars:
                self.assertTrue(os.path.exists(os.path.join(tc.out, 'opportunities', listing, 'index.html')))
            self.assertFalse(re.search(r'<circle|<image|<img|<use', sky))
            self.assertEqual(page.count('class="star'), len(stars))
            self.assertEqual('id="q"' in page, n > 0)
            self.assertEqual('class="waiting"' in page, not n)
            listed = re.findall(r'<article class="opp[^>]*data-id="([^"]+)"', page)
            self.assertEqual(listed[:len(stars)], [a for a, _ in stars])
        with open(os.path.join(tc.out, 'volunteer', 'index.html'), encoding='utf-8') as f:
            self.assertNotIn('class="sky"', f.read())

    def test_the_constellation_is_the_real_orion(self):
        with open(os.path.join(REPO, 'src', 'sky', 'orion.json'), encoding='utf-8') as f:
            orion = json.load(f)
        stars = [x[:2] for x in orion['stars']]
        rigel, betelgeuse, bellatrix, alnilam, alnitak, saiph, mintaka = stars[:7]
        for a, b, degrees in ((rigel, betelgeuse, 18.61), (alnilam, alnitak, 1.36), (alnilam, mintaka, 1.39), (betelgeuse, bellatrix, 7.54), (rigel, saiph, 8.5)):
            self.assertAlmostEqual(math.dist(a, b), degrees, delta=.2)
        self.assertGreater(min(math.dist(a, b) for i, a in enumerate(stars) for b in stars[23:] if a is not b and stars.index(b) != i), 1.85)
        ends = [tuple(p) for line in orion['figure'] for p in line]
        self.assertTrue({tuple(x) for x in stars[:7]} <= set(ends))


@unittest.skipIf(missing(), missing())
class Sky(unittest.TestCase):

    def sky(self, **cfg):
        return drive(self, 'sky_browser.js', none=serve(self, REPO, os.path.join(REPO, 'content')), **cfg)

    def test_two_or_sixty_listings_at_every_size(self):
        sites = {}
        for n in (2, 39, 60):
            tc = finder(self, n)
            sites[n] = serve(self, tc.out, tc.content)
        got = self.sky(parts=['places'], sites=sites)
        self.assertEqual(len([s for s in got['steps'] if s.endswith('the sky is in order')]), 36)

    def test_searching_by_mouse_keyboard_and_thumb(self):
        tc = finder(self, 39)
        self.sky(parts=['wide', 'phone'], base=serve(self, tc.out, tc.content))

    def test_with_less_and_without_a_listing(self):
        tc = finder(self, 39)
        self.sky(parts=['less'], base=serve(self, tc.out, tc.content))


if __name__ == '__main__':
    unittest.main()
