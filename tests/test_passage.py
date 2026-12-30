"""Page changes without a load (docs/PASSAGE.md): the cloud between pages, the door of a programme and the listing that opens where it
lies. The heights and the addresses of the door's pictures are checked here; tests/passage_browser.js uses the pages in a browser:
forwards, backwards, interrupted at every moment, by keyboard, with a slow or a broken server, and compares the door with the page. The
doors are measured on the committed site, because the note above every page of a preview is not a whole number of pixels high."""
import json
import os
import re
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO, load
from tests.test_every_page import LANGUAGES, preview, serve

LOADED = ('account/', 'climb/', 'forms/', 'planner/')


def built():
    with open(os.path.join(REPO, '.altiora-build.json'), encoding='utf-8') as f:
        return [x[:-10] for x in json.load(f)['files'] if x.endswith('index.html')]


class Heights(unittest.TestCase):

    def test_every_public_page_has_a_height_and_no_other(self):
        heights = {k: v for k, v in load(os.path.join(REPO, 'content', 'heights.json'))['metres'].items()}
        own = [x for x in built() if x.split('/')[0] not in LANGUAGES]
        for x in own:
            known = x in heights or re.sub(r'[^/]+/$', '*', x) in heights
            self.assertEqual(known, not x.startswith(LOADED), x or 'the home page')
        self.assertEqual(len([x for x in heights if x.startswith('#')]), 3)
        for k, v in heights.items():
            self.assertIsInstance(v, int, k)
            self.assertGreaterEqual(v, 0, k)


class Doors(unittest.TestCase):

    def test_the_picture_of_every_door_is_there_in_every_language(self):
        seen = set()
        for x in built():
            with open(os.path.join(REPO, x, 'index.html'), encoding='utf-8') as f:
                page = f.read()
            for tag in re.findall(r'<a\b[^>]*\bdata-door="[^"]*"[^>]*>', page):
                at = re.search(r'data-door="([^"]*)"', tag)[1]
                path = os.path.normpath(os.path.join(REPO, x, at))
                self.assertTrue(os.path.isfile(path), '%s: %s' % (x, at))
                self.assertRegex(at, r'assets/print-\w+\.\w{10}\.svg$', x)
                to = os.path.normpath(os.path.join(x, re.search(r'href="([^"#]*)', tag)[1]))
                with open(os.path.join(REPO, to, 'index.html'), encoding='utf-8') as f:
                    hero = re.search(r'<div class="art"><img src="([^"]*)"', f.read())[1]
                self.assertEqual(os.path.basename(hero), os.path.basename(at), '%s leads to %s' % (x, to))
                seen.add(x)
        self.assertEqual(len(seen), 5 * (1 + len(LANGUAGES)))


@unittest.skipIf(missing(), missing())
class InTheBrowser(unittest.TestCase):

    def check(self, names, live=False, **more):
        tc = None if live else preview(self)
        base = serve(self, REPO, os.path.join(REPO, 'content')) if live else serve(self, tc.out, tc.content)
        return drive(self, 'passage_browser.js', base=base, check=names, **more)

    def test_a_link_changes_the_page_without_a_load(self):
        self.check('links,change,answer')

    def test_it_leaves_everything_else_to_the_browser(self):
        self.check('plain,others,broken,reload')

    def test_a_programme_opens_out_of_what_was_pressed(self):
        self.check('doors,fit', live=True)

    def test_a_listing_opens_where_it_lies(self):
        self.check('listings,finder')

    def test_the_film_sleeps_and_wakes_at_its_stage(self):
        self.check('home,arrive')

    def test_the_same_from_right_to_left(self):
        self.check('links,doors,fit', live=True, code='ar')


if __name__ == '__main__':
    unittest.main()
