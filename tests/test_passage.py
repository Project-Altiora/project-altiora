import json
import os
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO, TempContent, load, save
from tests.test_every_page import OFF, pages, serve

HEIGHTS = os.path.join(REPO, 'content', 'heights.json')


class Heights(unittest.TestCase):

    def test_every_page_has_a_height_and_every_height_a_page(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        p = tc.build('--preview', env={'ALTIORA_ENABLE': ','.join(OFF)})
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        heights = load(HEIGHTS)['heights']
        routes = [x[1:] for x in pages(tc.out) if x != '/404.html']
        used, without = {'', '*', '#health', '#knowledge', '#opportunity'}, []
        for r in routes:
            names = [n for n in (r, r.rsplit('/', 2)[0] + '/*' if r.count('/') > 1 else '', r.split('/')[0] + '/*') if n in heights]
            if names:
                used.add(names[0])
            else:
                without.append(r)
        self.assertEqual(without, [], 'pages without a height in content/heights.json')
        self.assertEqual(sorted(set(heights) - used), [], 'heights of pages that do not exist')

    def test_the_build_refuses_a_height_that_is_no_whole_number(self):
        for wrong in (-1, 12.5, '100', True, None):
            tc = TempContent()
            data = load(tc.path('heights.json'))
            data['heights']['team/'] = wrong
            save(tc.path('heights.json'), data)
            p = tc.build()
            tc.cleanup()
            self.assertNotEqual(p.returncode, 0, wrong)
            self.assertIn('heights.json: team/ needs a height in whole metres', p.stdout + p.stderr)


@unittest.skipIf(missing(), missing())
class Passages(unittest.TestCase):

    def change(self, *parts):
        drive(self, 'passage_browser.js', base=serve(self, REPO, os.path.join(REPO, 'content')), parts=parts)

    def test_going_from_page_to_page(self):
        self.change('fresh-1440', 'fresh-390')

    def test_going_back_to_a_page_the_browser_kept(self):
        self.change('kept-1440', 'kept-390')

    def test_a_page_that_arrives_in_pieces(self):
        self.change('pieces')

    def test_right_to_left_and_with_less(self):
        self.change('others')
