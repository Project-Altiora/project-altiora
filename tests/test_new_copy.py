"""The words in tests/new_copy.txt against the English pages the build makes: nothing missing, nothing changed. The letter on the home page may
only leave words of the whole letter out."""
import html
import os
import re
import unittest

from tests.helpers import REPO, TempContent

PLAN = 'What we’re developing'
LETTER = 'Letter from the founder'
SHORT = LETTER + ', on the home page'
REPEATED = {'Global Health Literacy & Engagement': ['III', 'IV'],
            'Mental Health & Psychological Wellbeing': ['III', 'IV'],
            'Financial & Digital Literacy': ['II', 'III', 'IV']}
PAGES = {'Global Health Literacy & Engagement': 'global-health-literacy',
         'Mental Health & Psychological Wellbeing': 'mental-health-wellbeing',
         'Financial & Digital Literacy': 'financial-digital-literacy',
         'Youth Innovation & Entrepreneurship': 'youth-innovation-entrepreneurship'}


def words(markup):
    markup = re.sub(r'<(script|style|svg)\b.*?</\1>', ' ', markup, flags=re.S)
    text = html.unescape(re.sub(r'<[^>]+>', ' ', markup))
    return re.sub(r'\s+([?.,!])', r'\1', re.sub(r'\s+', ' ', text)).strip()


def part(markup, tag, name):
    return re.search(r'<%s class="%s.*?</%s>' % (tag, name, tag), markup, re.S).group(0)


class NewCopy(unittest.TestCase):
    maxDiff = None

    @classmethod
    def setUpClass(cls):
        site = TempContent()
        cls.addClassCleanup(site.cleanup)
        result = site.build()
        if result.returncode:
            raise AssertionError(result.stdout + result.stderr)
        cls.pages = {rel: text for rel, text in site.read_all().items() if rel.endswith('.html')}
        with open(os.path.join(REPO, 'tests', 'new_copy.txt'), encoding='utf-8') as f:
            cls.lines = [x.strip() for x in f if x.strip()]

    def copy(self, first, last=None):
        start = self.lines.index(first)
        return self.lines[start + 1:self.lines.index(last, start) if last else None]

    def main(self, page):
        return re.search(r'<main.*?</main>', self.pages[page], re.S).group(0)

    def programme(self, title):
        rest = self.lines[self.lines.index('Programme: ' + title) + 1:]
        return rest[:rest.index('Button: Connect with us') + 1]

    def test_the_first_screen(self):
        title, text, beside = [x.split(': ', 1)[1] if ': ' in x else x for x in self.copy('Home', 'Health')]
        whole = '%s %s Health Knowledge Opportunity' % (title, text)
        self.assertEqual(words(part(self.main('index.html'), 'section', 'scene hero')), whole)
        self.assertEqual(re.findall(r'<p class="byline">(.*?)</p>', self.pages['index.html']), [beside])
        for name in ('name="description"', 'property="og:description"'):
            said = re.search(r'<meta %s content="(.*?)"' % name, self.pages['index.html'])[1]
            self.assertEqual(html.unescape(said), whole.replace('Health Knowledge Opportunity', 'Health, Knowledge and Opportunity.'), name)

    def test_the_three_sectors(self):
        home, wide = self.main('index.html'), self.main('programmes/index.html')
        for name, after in (('Health', 'Knowledge'), ('Knowledge', 'Opportunity'), ('Opportunity', SHORT)):
            large, answer, *ways = self.copy(name, after)
            large = large.replace('Large: ', '')
            ways = [re.sub('^(Button|Link): ', '', x) for x in ways]
            self.assertEqual(words(part(home, 'section', 'scene ' + name.lower())), ' '.join([name, large, answer] + ways), name)
            pillar = re.search(r'<section[^>]* id="%s".*?</section>' % name.lower(), wide, re.S).group(0)
            self.assertIn(' '.join([name, large, answer]), words(pillar), name)

    def test_the_letter_on_about_and_the_short_one_on_the_home_page(self):
        whole = ' '.join([LETTER] + self.copy(LETTER, 'What we do'))
        self.assertEqual(words(part(self.main('about/index.html'), 'section', 'letter')), whole)
        *short, link = self.copy(SHORT, LETTER)
        self.assertEqual(words(part(self.main('index.html'), 'section', 'letter')), ' '.join([LETTER] + short + [link.replace('Link: ', '')]))
        rest = iter(whole.split())
        self.assertEqual([w for w in ' '.join(short).split() if w not in rest], [], 'the short letter says something the whole one does not')

    def test_what_we_do(self):
        page = self.main('programmes/index.html')
        lede, statement, *grouped = self.lines[self.lines.index('What we do') + 1:self.lines.index('Programme: Global Health Literacy & Engagement')]
        self.assertEqual(words(re.search(r'<h1.*?</h1>', page, re.S).group(0)), 'What we do')
        for text in (lede, statement):
            self.assertIn(text, words(page))
        listed = [(pillar, title) for pillar, titles in (x.split(': ') for x in grouped) for title in titles.split('; ')]
        self.assertEqual([title for _, title in listed], list(PAGES))
        self.assertEqual([(words(a), words(b)) for a, b in re.findall(r'<small>(.*?)</small><strong>(.*?)</strong>', page)], listed)
        for pillar, title in listed:
            entry = [x for x in re.findall(r'<article class="programme".*?</article>', page, re.S) if '>%s<' % html.escape(title) in x]
            self.assertEqual(len(entry), 1, title)
            block = re.search(r'<section[^>]* id="%s".*?</section>' % pillar.lower(), page, re.S).group(0)
            self.assertIn(entry[0], block, title)
            if title in REPEATED:
                mission, focus = self.programme(title)[:2]
                names = [words(x) for x in re.findall(r'</b><h3>(.*?)</h3>', self.main('programmes/%s/index.html' % PAGES[title]))]
                self.assertEqual(words(entry[0]), ' '.join([title, focus.replace(': ', ' '), mission.replace('Our mission: ', ''), 'Core initiatives'] + names))

    def test_each_programme_page_says_exactly_this(self):
        repeated = 0
        for title, among in REPEATED.items():
            said, left, people = [], 0, False
            for line in self.programme(title):
                if line in ('Who we’re here for', 'Core initiatives'):
                    people = line == 'Who we’re here for'
                elif people:
                    line = line.replace(': ', ' ', 1)
                number = re.match(r'Initiative ([IV]+): ', line)
                line = re.sub('^(Button|In one sentence|Initiative(?= [IV])):? ', '', re.sub(r'^(Our mission|Primary focus|Initiative [IV]+): ', r'\1 ', line)).replace(' / ', ' ')
                if number:
                    left = 3 if number[1] in among else 0
                elif left:
                    left -= 1
                    if not left:
                        said.append(PLAN)
                        repeated += 1
                said.append(line)
            page = words(self.main('programmes/%s/index.html' % PAGES[title]))
            start, end = page.index('Our mission'), page.index('Connect with us') + len('Connect with us')
            self.assertEqual(page[start:end], ' '.join(said), title)
            self.assertRegex(page[:start], r'^Home / What we do / %s (Health|Knowledge) %s $' % ((re.escape(title),) * 2))
            self.assertRegex(page[end:], r'^ Please note\..* More programmes ')
        self.assertEqual(repeated, 7)

    def test_the_fifteen_initiatives_in_one_sentence_each(self):
        seen = 0
        for title, slug in PAGES.items():
            start = self.lines.index('Programme: ' + title)
            told = [(a.split(': ', 1)[1], b.split(': ', 1)[1]) for a, b in zip(self.lines[start:], self.lines[start + 1:]) if b.startswith('In one sentence: ')]
            count = {'youth-innovation-entrepreneurship': 3}.get(slug, 4)
            found = re.findall(r'<summary><b aria-hidden="true">[IV]+</b><h3>(.*?)</h3> <span class="line">(.*?)</span>', self.main('programmes/%s/index.html' % slug))
            self.assertEqual([(words(a), words(b)) for a, b in found], told[:count], title)
            seen += len(found)
        self.assertEqual(seen, 15)

    def test_the_team_and_the_opportunities_page(self):
        headline, intro, own, enquiries = self.copy('Team', 'Opportunities')
        team = words(self.main('team/index.html'))
        self.assertEqual(words(re.search(r'<h1.*?</h1>', self.main('team/index.html'), re.S).group(0)), headline.replace('Headline: ', ''))
        for text in (intro.replace('Page intro: ', ''), own.split(': ')[1], enquiries):
            self.assertIn(text, team)
        title, empty, suggest = [x.split(': ', 1)[1] for x in self.copy('Opportunities')]
        page = self.main('opportunities/index.html')
        self.assertEqual(words(re.search(r'<h1.*?</h1>', page, re.S).group(0)), title)
        for text in (empty, suggest):
            self.assertIn(text, words(page))


if __name__ == '__main__':
    unittest.main()
