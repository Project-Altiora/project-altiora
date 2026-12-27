import os
import re
import unittest

from tests.browser_kit import drive, missing
from tests.test_every_page import LANGUAGES, serve
from tests.test_sky import finder

LISTINGS = {'scholarship': 'gates-cambridge-scholarship', 'volunteering': 'un-volunteers-online-volunteering', 'competition': 'international-astronomy-astrophysics-competition-2027'}


class Steps(unittest.TestCase):

    def test_the_plain_pages_lead_from_the_first_listing_to_the_last(self):
        for many in (1, 2, 5):
            tc = finder(self, many)

            def read(*at):
                with open(os.path.join(tc.out, 'opportunities', *at, 'index.html'), encoding='utf-8') as f:
                    return f.read()

            order = re.findall(r'<article class="opp[^>]*data-id="([^"]+)"', read())
            self.assertEqual(len(order), many)
            for i, one in enumerate(order):
                page = read(one)
                box = re.search(r'<nav class="pager"[^>]*>.*?</nav>', page, re.S).group(0)
                self.assertEqual('hidden' in box.split('>')[0], many == 1)
                self.assertIn('>%d / %d<' % (i + 1, many), box)
                ways = dict(re.findall(r'<a rel="(prev|next)"[^>]*? href="\.\./([^"/]+)/"', box))
                self.assertEqual(ways, {k: order[j] for k, j in (('prev', i - 1), ('next', i + 1)) if 0 <= j < many})
                self.assertEqual(box.count('aria-disabled="true"'), 2 - len(ways))
                shown = [a for a in re.findall(r'<a class="row-link"[^>]*>', page) if ' hidden' not in a]
                self.assertEqual(len(shown), 1)
                self.assertIn('href="../%s"' % (order[i + 1] + '/' if i + 1 < many else ''), shown[0])


@unittest.skipIf(missing(), missing())
class Pager(unittest.TestCase):

    def walk(self, *parts):
        tc = finder(self, 39)
        drive(self, 'pager_browser.js', parts=parts, base=serve(self, tc.out, tc.content), languages=LANGUAGES, listings=LISTINGS)

    def test_from_the_list_through_the_listings_and_back(self):
        self.walk('fresh-1440', 'fresh-390')

    def test_the_same_when_the_browser_keeps_the_pages(self):
        self.walk('kept-1440', 'kept-390')

    def test_steps_and_returns_over_a_slow_line(self):
        self.walk('late', 'loading')

    def test_without_scripts_or_motion_and_in_every_language(self):
        self.walk('without', 'fits')


if __name__ == '__main__':
    unittest.main()
