import os
import re
import unittest

from tests.helpers import TempContent, load, save
from tools import check

ADDRESS = 'hello@example.org'
LINK = re.compile(r'href="[^"]*(?:\bcontact/|\bcorrections/)[^"]*"|mailto:')
OFFER = re.compile(r'contact page|get in touch|connect with us|tell us|suggest it|suggestions and corrections|report something out of date|report a problem|'
                   r'(?:mistake|barrier)[^.<]{0,30}, <a|contact address yet|ready to copy', re.I)
SAID_PLAINLY = {'privacy/index.html': ['contact address yet', 'tell us', 'contact address yet']}
LEFT_ALONE = re.compile(r'<!--email_off-->(.*?)<!--/email_off-->|<head>.*?</head>|<(script|noscript|textarea)\b.*?</\2>', re.S)
WOULD_BE_HIDDEN = re.compile(r'<a [^>]*href="mailto:[^>]*>|[\w.+-]+@[\w-]+\.\w+(?=[^<>]*<)')


class WaysToWrite(unittest.TestCase):

    def setUp(self):
        self.tc = TempContent()
        self.addCleanup(self.tc.cleanup)
        self.tc.publish('opportunities', 'harvard-cs50x')
        self.tc.publish('help', 'qa-emergency-999')

    def site(self, address='', form=False):
        path = self.tc.path('site.json')
        s = load(path)
        s['contact']['email'] = address
        save(path, s)
        path = self.tc.path('forms', 'suggest-listing.json')
        save(path, dict(load(path), enabled=form, status='published' if form else 'draft'))
        p = self.tc.build()
        self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
        return {rel: text for rel, text in self.tc.read_all().items() if rel.endswith(('.html', '.xml')) or rel == 'search-index.json'}

    def test_with_no_way_to_write_no_page_offers_one(self):
        pages = self.site()
        self.assertGreater(len(pages), 20)
        self.assertNotIn('contact/index.html', pages)
        self.assertNotIn('corrections/index.html', pages)
        for rel, text in pages.items():
            self.assertEqual(LINK.findall(text) + OFFER.findall(text), SAID_PLAINLY.get(re.sub('^[a-z]{2}/', '', rel), []), rel)
        for rel in ('sitemap.xml', 'search-index.json'):
            self.assertNotRegex(pages[rel], r'(?:contact|corrections)/')

    def test_the_links_come_back_with_an_address(self):
        pages = self.site(ADDRESS)
        self.assertIn('mailto:' + ADDRESS, pages['contact/index.html'])
        for rel, words in (('opportunities/index.html', 'suggestions and corrections'), ('opportunities/harvard-cs50x/index.html', 'Report something out of date'),
                           ('help/index.html', 'Report a problem'), ('help/index.html', 'Suggest it'), ('about/index.html', 'tell us'),
                           ('privacy/index.html', 'contact page'), ('accessibility/index.html', 'Tell us about a barrier'),
                           ('team/index.html', 'contact page'), ('programmes/youth-innovation-entrepreneurship/index.html', 'get in touch'),
                           ('corrections/index.html', 'What to send')):
            self.assertIn(words, pages[rel], rel)
            self.assertRegex(pages[rel], LINK, rel)
        for name in ('global-health-literacy', 'mental-health-wellbeing', 'financial-digital-literacy'):
            self.assertEqual(re.findall(r'<a class="btn" href="([^"]*)">Connect with us', pages['programmes/%s/index.html' % name]), ['../../contact/#partner'], name)
        self.assertEqual(re.findall(r' id="partner"><h2[^>]*>([^<]*)', pages['contact/index.html']), ['Partnerships'])
        for rel in ('start/index.html', 'opportunities/harvard-cs50x/index.html'):
            foot = re.search('<footer.*?</footer>', pages[rel], re.S).group(0)
            self.assertRegex(foot, 'contact/')
            self.assertRegex(foot, 'corrections/')
        self.assertIn('corrections/', pages['sitemap.xml'])

    def test_an_address_stays_readable_behind_a_host_that_hides_addresses(self):
        self.tc.publish('help', 'qa-mada-assistive-technology')
        self.assertEqual(WOULD_BE_HIDDEN.findall(LEFT_ALONE.sub('', '<p>Write to <a href="mailto:%s?subject=Hello"><b>%s</b></a></p>' % (ADDRESS, ADDRESS))),
                         ['<a href="mailto:%s?subject=Hello">' % ADDRESS, ADDRESS])
        links = {}
        for rel, text in self.site(ADDRESS).items():
            if rel.endswith('.html'):
                self.assertEqual(WOULD_BE_HIDDEN.findall(LEFT_ALONE.sub('', text)), [], rel)
                kept = [m[1] for m in LEFT_ALONE.finditer(text) if m[1]]
                self.assertEqual([x for x in kept if not re.fullmatch(r'<a [^>]*href="mailto:[^"]*"[^>]*>(?:(?!</a>).)*</a>', x, re.S)], [], rel)
                if kept:
                    links.setdefault(re.sub('^[a-z]{2}/', '', rel), []).append(len(kept))
        self.assertEqual(links, {'contact/index.html': [6] * 11, 'help/index.html': [2] * 11})

    def test_a_public_form_is_also_a_way_to_write(self):
        pages = self.site(form=True)
        self.assertIn('href="../forms/suggest-listing/"', pages['contact/index.html'])
        self.assertNotRegex(pages['contact/index.html'], 'mailto:|contact address yet')
        self.assertIn('Report something out of date', pages['opportunities/harvard-cs50x/index.html'])

    def test_an_address_that_is_not_one_is_a_problem(self):
        path = self.tc.path('site.json')
        for bad in ('hello', 'hello at example.org', 'https://example.org', 5, 'a@b'):
            s = load(path)
            s['contact']['email'] = bad
            save(path, s)
            p = self.tc.build()
            self.assertNotEqual(p.returncode, 0, bad)
            self.assertIn('contact.email', p.stdout + p.stderr)
            self.assertNotIn('Traceback', p.stdout + p.stderr)

    def test_the_check_tool_says_what_really_happens(self):
        path = self.tc.path('site.json')

        def line(address):
            s = load(path)
            s['contact']['email'] = address
            save(path, s)
            return [x for x in check.setup_list(self.tc.content) if x.startswith('Contact email')]
        self.assertRegex(line('')[0], 'stay off the site')
        self.assertNotIn('instead', line('')[0])
        self.assertEqual(line(ADDRESS), [])


if __name__ == '__main__':
    unittest.main()
