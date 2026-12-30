"""The list of opportunities while it changes: the wave through the list, the pressed box that stays under the pointer, quick
changes of mind, the list as a sheet over the filters on small screens, the same without motion, and what the search loads
and when; and the star chart with any number of listings (docs/FINDER.md). Most of it runs in a real browser and needs Playwright
and axe (ALTIORA_AXE). Every listing beyond those in the repository is synthetic."""
import math
import os
import re
import unittest

from altiora import chart
from tests.browser_kit import drive, missing
from tests.helpers import TempContent, load, save
from tests.test_deadlines_browser import serve


class Stars(unittest.TestCase):
    """The chart as it is built, with synthetic listings."""
    ASSETS = {'sky:chart': 'assets/chart.svg', 'sky:chart-tall': 'assets/chart-tall.svg'}

    def plate(self, n):
        shown = [{'id': 'synthetic-%d' % i, 'title': 'Synthetic listing %d' % i, 'type': 'course', 'derived': {'status': 'open'}} for i in range(n)]
        page = chart.plate(self.ASSETS, '../', shown)
        return page, [(m[0], float(m[1]), float(m[2]), float(m[3])) for m in re.findall(r'data-star="([^"]+)"[^>]*style="--x:([-.\d]+);--y:([-.\d]+);--s:([.\d]+);', page)]

    def test_one_star_for_each_listing_and_none_beyond(self):
        for n in (0, 1, 2, 39, 60, 83, 120):
            with self.subTest(listings=n):
                page, stars = self.plate(n)
                self.assertEqual([s[0] for s in stars], ['synthetic-%d' % i for i in range(min(n, 83))])
                self.assertEqual(page.count('class="star"'), len(stars))
                self.assertEqual(page.count('<b>'), len(stars), 'something looks like a star and is none')
                self.assertEqual(page.count('<circle'), 3, 'only the rim is made of circles')

    def test_stars_keep_their_distance_and_the_first_are_the_brightest(self):
        stars = self.plate(83)[1]
        self.assertEqual(sorted((s[3] for s in stars), reverse=True), [s[3] for s in stars])
        for i, (name, x, y, size) in enumerate(stars):
            self.assertLess(math.hypot(x, y) + size / 10, chart.REACH, name)
            for other, x2, y2, size2 in stars[:i]:
                self.assertGreater(math.hypot(x - x2, y - y2), .55, '%s and %s lie on one spot' % (name, other))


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


@unittest.skipIf(missing(), missing())
class Chart(unittest.TestCase):

    def few(self, tc):
        """Two published listings, as many as the live site had in December 2026."""
        for rid in sorted(r[:-5] for r in os.listdir(tc.path('opportunities')) if r.endswith('.json'))[:2]:
            tc.publish('opportunities', rid)
        tc.no_deadline_has_passed()

    def many(self, tc, n):
        names = sorted(r for r in os.listdir(tc.path('opportunities')) if r.endswith('.json'))
        for i in range(n - len(names)):
            r = load(tc.path('opportunities', names[i % len(names)]))
            r.update(id='synthetic-%d' % i, title='Synthetic listing %d' % i)
            save(tc.path('opportunities', r['id'] + '.json'), r)

    def test_two_sixty_and_a_hundred_listings(self):
        for n, make, args in ((2, self.few, ()), (60, lambda tc: self.many(tc, 60), ('--preview',)), (100, lambda tc: self.many(tc, 100), ('--preview',))):
            with self.subTest(listings=n):
                tc = TempContent()
                self.addCleanup(tc.cleanup)
                make(tc)
                p = tc.build(*args)
                self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
                httpd = serve(tc.out)
                self.addCleanup(httpd.server_close)
                self.addCleanup(httpd.shutdown)
                drive(self, 'star_chart.js', base='http://127.0.0.1:%d' % httpd.server_address[1], listings=n)

    def test_no_listing_at_all(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        p = tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        with open(os.path.join(tc.out, 'opportunities', 'index.html'), encoding='utf-8') as f:
            page = f.read()
        self.assertIn('class="chart', page)
        for gone in ('class="star"', 'id="q"', 'id="filters"', 'id="cards"', 'Every star is an opportunity'):
            self.assertNotIn(gone, page)


if __name__ == '__main__':
    unittest.main()
