"""The whole build: what is published, what never is, and the switches in modules.json."""
import json
import os
import re
import unittest

from tests.helpers import REPO, TempContent, load, save

MOTTO = 'Ad Altiora, Towards higher'
NOTE = 'EDITOR-ONLY-NOTE: this sentence must never be published anywhere.'
LANGUAGE_CODES = {x['code'] for x in load(os.path.join(REPO, 'content', 'site.json'))['languages'] if x['code'] != 'en'}


class Production(unittest.TestCase):
    """One production build with a single approved listing."""

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        cls.tc.publish('opportunities', 'harvard-cs50x', editor_notes=NOTE)
        cls.tc.publish('help', 'qa-emergency-999')
        p = cls.tc.build()
        cls.proc = p
        cls.files = cls.tc.read_all()

    @classmethod
    def tearDownClass(cls):
        cls.tc.cleanup()

    def test_build_succeeds_without_problems(self):
        self.assertEqual(self.proc.returncode, 0, self.proc.stdout + self.proc.stderr)
        self.assertNotIn('PROBLEM', self.proc.stdout)

    def test_expected_pages_exist(self):
        for rel in ('index.html', 'start/index.html', 'opportunities/index.html', 'opportunities/harvard-cs50x/index.html',
                    'volunteer/index.html', 'help/index.html', 'team/index.html', 'about/index.html',
                    'privacy/index.html', 'terms/index.html', 'cookies/index.html', 'accessibility/index.html', '404.html',
                    'search-index.json', 'sitemap.xml', 'robots.txt'):
            self.assertTrue(rel in self.files, rel)

    def test_approved_listing_is_published_and_the_others_are_not(self):
        self.assertIn('CS50x', self.files['opportunities/index.html'])
        self.assertNotIn('Gates Cambridge', ''.join(self.files.values()))
        self.assertFalse(os.path.exists(os.path.join(self.tc.out, 'opportunities', 'gates-cambridge-scholarship')))
        self.assertIn('999', self.files['help/index.html'])

    def test_every_footer_shows_the_motto_once_and_no_page_shows_the_old_line(self):
        pages = {rel: text for rel, text in self.files.items() if rel.endswith('.html')}
        self.assertGreater(len(pages), 170)
        words = os.path.join(REPO, 'content', 'i18n')
        said = {n[:-5]: load(os.path.join(words, n))['strings'][MOTTO] for n in os.listdir(words)}
        self.assertEqual(len(said), 10)
        for rel, text in pages.items():
            footer, motto = re.search(r'<footer.*?</footer>', text, re.S).group(0), said.get(rel.split('/')[0], MOTTO)
            self.assertEqual(re.findall('ad altiora[^<]*', footer, re.I), [motto], rel)
            if not re.search('opportunities/|volunteer/', rel):
                self.assertNotRegex(text, 'Yale|YYGS', rel)
            self.assertNotIn('Yale Young Global Scholars', footer, rel)
            self.assertNotIn('towards greater things', text, rel)
            self.assertEqual({m for m in re.findall('ad altiora(?:[,،，]| —)[^<]*', text, re.I)}, {motto}, rel)
        for rel in ('index.html', 'about/index.html'):
            self.assertIn('Our name, derived from Latin, reflects a pursuit of higher things.', pages[rel], rel)
        for rel in ('README.md', 'content/site.json', 'content/home.json', 'content/team.json', 'src/home.html'):
            with open(os.path.join(REPO, rel), encoding='utf-8') as f:
                self.assertNotIn('Yale', f.read(), rel)

    def test_the_readme_carries_the_motto(self):
        with open(os.path.join(REPO, 'README.md'), encoding='utf-8') as f:
            self.assertIn('*%s*' % MOTTO, f.read())

    def test_editor_notes_and_checker_names_never_appear(self):
        everything = ''.join(self.files.values())
        self.assertNotIn('EDITOR-ONLY-NOTE', everything)
        self.assertNotIn('Test Editor', everything)
        self.assertNotIn('Waiting for review', everything)

    def test_switched_off_modules_are_absent(self):
        for rel in self.files:
            self.assertFalse(rel.startswith(('learn/', 'start-a-project/')), rel)
        self.assertNotIn('href="learn/"', self.files['index.html'])

    def test_only_the_open_profile_form_is_built_and_no_form_is_in_the_sitemap(self):
        self.assertEqual(sorted(r for r in self.files if r.startswith('forms/')), ['forms/member-profile/index.html'])
        self.assertIn('noindex', self.files['forms/member-profile/index.html'])
        self.assertNotIn('forms/', self.files['sitemap.xml'])

    def test_the_profile_form_page_asks_what_it_asked_before_and_describes_the_shared_link(self):
        page = self.files['forms/member-profile/index.html']
        for text in ('Your Altiora profile', 'This is what visitors will see about you on the team page.',
                     'Name to show', 'Your statement', 'A short introduction', 'Profile picture', 'data-avatar="photo"',
                     'If I am under 18, a parent or guardian agrees too.', 'This form opens from the link your group was given.'):
            self.assertIn(text, page)
        self.assertTrue([r for r in self.files if r.startswith('assets/avatar.') and r.endswith('.js')])
        for rel, text in self.files.items():
            self.assertNotIn('private link', text.lower(), rel)
            self.assertNotIn('private, expiring', text.lower(), rel)

    def test_no_link_points_at_a_page_that_was_not_built(self):
        for rel, text in self.files.items():
            if not rel.endswith('.html'):
                continue
            for u in re.findall(r'href="([^"#?]+)', text):
                if u.startswith(('http', 'mailto:', 'tel:', 'data:', '/')) or "'+" in u:
                    continue
                target = os.path.normpath(os.path.join(self.tc.out, os.path.dirname(rel), u))
                if u.endswith('/'):
                    target = os.path.join(target, 'index.html')
                self.assertTrue(os.path.exists(target) or 'frames/' in u, '%s -> %s' % (rel, u))

    def test_the_logo_leads_to_the_top_of_the_home_page(self):
        for rel, text in self.files.items():
            if not rel.endswith('.html') or 'class="brand"' not in text:
                continue
            href = re.search(r'<a class="brand" href="([^"]*)"', text).group(1)
            self.assertNotIn('#', href, rel)
            self.assertRegex(href, r'^(\./|(\.\./)+|/([a-z]{2}/)?)$', rel)

    def test_home_page_stays_small(self):
        self.assertLess(len(self.files['index.html'].encode()), 200_000)

    def test_home_keeps_its_pictures_in_local_fingerprinted_files(self):
        html = self.files['index.html']
        self.assertIn('<title>Project Altiora · Run by young people</title>', html)
        self.assertNotIn('base64', html)
        self.assertIsNone(re.search(r'/\*[A-Z_]+(:[a-z-]+)?\*/|<!--[A-Z]+(:[a-z]+)?-->|\{\{', html))
        film = re.search(r'<template class="film-script"><script src="(assets/film\.[0-9a-f]{10}\.js)"></script></template>', html).group(1)
        with open(os.path.join(self.tc.out, film), encoding='utf-8') as f:
            media = json.loads(re.search(r'MEDIA=.*?return m\}\)\((\{.*?\}),', f.read()).group(1))
        self.assertLessEqual({'person-lines', 'person-ink', 'wave-lines', 'mountain-lines', 'climber', 'earth-land'}, set(media))
        named = list(media.values()) + re.findall(r'\b(?:src|srcset|data-rtl)="(assets/[^"]+)"', html)
        self.assertGreater(len(named), 40)
        for url in named:
            self.assertRegex(url, r'^assets/[a-z0-9-]+\.[0-9a-f]{10}\.[a-z0-9]+$')
            self.assertTrue(os.path.exists(os.path.join(self.tc.out, url)), url)
        for url in re.findall(r'url\((assets/[^)]+)\)', html):
            self.assertTrue(os.path.exists(os.path.join(self.tc.out, url)), url)
        self.assertNotIn('target="_blank"', html)
        self.assertNotIn('project-altiora-production', html.split('<script>')[0])

    def test_right_to_left_copies_take_the_pictures_made_for_them(self):
        swaps = 0
        for rel, text in self.files.items():
            if not rel.endswith('.html') or rel.split('/')[0] in LANGUAGE_CODES:
                continue
            for tag in re.findall(r'<(?:img|source|link)\b[^>]*\bdata-(?:rtl|ru)="[^>]*>', text):
                was = re.search(r'\b(?:src|srcset|href)="([^"]+)"', tag).group(1)
                for code in ('ar', 'ur', 'ru', 'es'):
                    copy = self.files.get('%s/%s' % (code, rel))
                    if copy is None:
                        continue
                    own = re.search(r'\bdata-%s="([^"]+)"' % ('ru' if code == 'ru' else 'rtl' if code in ('ar', 'ur') else 'none'), tag)
                    want = '../' + (own.group(1) if own else was)
                    self.assertRegex(copy, r'\b(?:src|srcset|href)="%s"' % re.escape(want), '%s/%s' % (code, rel))
                    self.assertTrue(os.path.exists(os.path.normpath(os.path.join(self.tc.out, code, os.path.dirname(rel), want))), want)
                    swaps += bool(own)
        self.assertGreater(swaps, 8)

    def test_what_we_do_and_the_four_programme_pages(self):
        page = self.files['programmes/index.html']
        progs = json.load(open(os.path.join(REPO, 'src', 'data', 'programmes.json'), encoding='utf-8'))['programmes']
        self.assertEqual(len(progs), 4)
        for a in progs:
            self.assertIn('href="../programmes/%s/"' % a['slug'], page)
            own = self.files['programmes/%s/index.html' % a['slug']]
            self.assertIn(a['mission'].replace("'", '&#x27;'), own)
            for x in a['initiatives']:
                self.assertIn(x['name'].replace('&', '&amp;'), own)
            self.assertIn('not a crisis or medical service', own)
            self.assertNotIn('Draft page', own)
            self.assertIn('programmes/%s/' % a['slug'], self.files['sitemap.xml'])
        # no part of the old programmes page is left
        for gone in ('data-view="area"', 'id="climb"', 'CLIMB_FRAMES', 'Skip the intro', 'Health &amp; Medical</'):
            self.assertNotIn(gone, page)
        # old addresses (programmes/#health/health-medical and the earlier programme names) move on
        legacy = json.loads(re.search(r'var to=(\{.*?\}),k=', page).group(1))
        self.assertEqual(legacy['health/health-medical'], 'programmes/global-health-literacy/')
        self.assertEqual(legacy['knowledge/ai-literacy'], 'programmes/financial-digital-literacy/')
        self.assertNotIn('health', legacy)   # a foundation is a section of this page
        self.assertIsNone(re.search(r'(src|href)="assets/', page))

    def test_programme_links_lead_to_the_programme_pages(self):
        items = json.loads(self.files['search-index.json'])['items']
        progs = [i for i in items if i['type'] == 'programme']
        self.assertEqual(len(progs), 4)
        for i in progs:
            self.assertRegex(i['url'], r'^programmes/[a-z-]+/$')
            self.assertIn(i['kind'], ('health', 'knowledge', 'opportunity'))
            self.assertIn(i['url'] + 'index.html', self.files)
        for rel, text in self.files.items():
            if rel.endswith('.html'):
                self.assertIsNone(re.search(r'href="[^"]*#(health|knowledge|opportunity)/', text), rel)

    def test_calendar_file_for_a_listing_without_a_deadline_is_not_offered(self):
        self.assertNotIn('.ics', self.files['opportunities/harvard-cs50x/index.html'])


class Preview(unittest.TestCase):
    def test_preview_shows_waiting_records_and_says_so(self):
        tc = TempContent()
        try:
            p = tc.build('--preview')
            self.assertEqual(p.returncode, 0, p.stdout)
            files = tc.read_all()
            self.assertIn('Gates Cambridge', files['opportunities/index.html'])
            self.assertIn('Waiting for review', files['opportunities/gates-cambridge-scholarship/index.html'])
            self.assertIn('noindex', files['opportunities/index.html'])
            self.assertIn('noindex', files['forms/member-profile/index.html'])
            self.assertFalse('forms/feedback/index.html' in files)
        finally:
            tc.cleanup()

    def test_modules_can_be_switched_on_without_code(self):
        tc = TempContent()
        try:
            m = load(tc.path('modules.json'))
            for mod in m['modules']:
                if mod['id'] == 'learn':
                    mod.update(enabled=True, status='published')
            save(tc.path('modules.json'), m)
            for g in os.listdir(tc.path('learn')):
                if g.endswith('.json') and not g.startswith('_'):
                    r = load(tc.path('learn', g))
                    r['status'] = 'published'
                    save(tc.path('learn', g), r)
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout)
            files = tc.read_all()
            self.assertIn('learn/index.html', files)
            self.assertIn('learn/budget-worksheet/index.html', files)
            self.assertNotIn('start-a-project/index.html', files)
        finally:
            tc.cleanup()


class Refuses(unittest.TestCase):
    def test_a_broken_record_stops_the_build(self):
        tc = TempContent()
        try:
            r = load(tc.path('opportunities', 'harvard-cs50x.json'))
            r['apply_url'] = 'http://insecure.example/'
            save(tc.path('opportunities', 'harvard-cs50x.json'), r)
            p = tc.build()
            self.assertNotEqual(p.returncode, 0)
            self.assertIn('apply_url', p.stdout + p.stderr)
        finally:
            tc.cleanup()

    def test_a_member_added_at_review_gets_a_card_on_the_team_page(self):
        tc = TempContent()
        try:
            save(tc.path('members', 'synthetic-newcomer.json'), {'id': 'synthetic-newcomer', 'status': 'published', 'name': 'Synthetic Newcomer',
                                                                 'statement': 'A synthetic statement from a member added at review.'})
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            team = tc.read_all()['team/index.html']
            card = team[team.index('id="synthetic-newcomer"'):]
            card = card[:card.index('</article>')]
            self.assertIn('Synthetic Newcomer', card)
            self.assertIn('A synthetic statement from a member added at review.', card)
            self.assertNotIn('programme', card)
            self.assertEqual(team.count('<div class="team">'), 1)
            self.assertNotIn('Each card shows the programmes', team)
        finally:
            tc.cleanup()

    def test_programme_pages_name_only_members_with_an_approved_profile(self):
        tc = TempContent()
        try:
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            page = tc.read_all()['programmes/mental-health-wellbeing/index.html']
            self.assertNotIn('Kimberly', page)
            self.assertNotIn('The scholars', page)
            save(tc.path('members', 'kimberly.json'), {'id': 'kimberly', 'status': 'published', 'name': 'Kimberly', 'statement': 'A synthetic statement.',
                                                       'focus': [{'foundation': 'health', 'interest': 'Synthetic interest', 'programme': 'health/mental-health-wellbeing'}]})
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            files = tc.read_all()
            self.assertIn('href="../../team/#kimberly"', files['programmes/mental-health-wellbeing/index.html'])
            self.assertNotIn('Kimberly', files['programmes/financial-digital-literacy/index.html'])
        finally:
            tc.cleanup()

    def test_the_team_page_shows_only_members_with_an_approved_profile(self):
        tc = TempContent()
        try:
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            team = tc.read_all()['team/index.html']
            self.assertNotIn('class="member"', team)
            self.assertIn('Introductions appear here once', team)
            save(tc.path('members', 'kimberly.json'), {'id': 'kimberly', 'status': 'published', 'name': 'Kimberly', 'statement': 'A synthetic statement.'})
            save(tc.path('members', 'synthetic-two.json'), {'id': 'synthetic-two', 'status': 'published', 'name': 'Synthetic Two', 'bio': 'A synthetic bio.',
                                                          'focus': [{'foundation': 'health', 'interest': 'Synthetic', 'programme': 'health/mental-health-wellbeing'}]})
            save(tc.path('members', 'synthetic-waiting.json'), {'id': 'synthetic-waiting', 'status': 'review', 'name': 'Synthetic Waiting'})
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            team = tc.read_all()['team/index.html']
            self.assertEqual(team.count('<article class="member"'), 2)
            self.assertLess(team.index('id="synthetic-two"'), team.index('id="kimberly"'))
            self.assertNotIn('Introductions appear here once', team)
            self.assertNotIn('Synthetic Waiting', team)
            self.assertNotIn('programme</p>', team)
            self.assertNotIn('id="ney"', team)
        finally:
            tc.cleanup()

    def test_the_team_page_gives_the_larger_picture_for_the_home_page_profile_panel(self):
        tc = TempContent()
        try:
            from tests.helpers import gradient
            big, small = tc.path('members', 'synthetic-big.png'), tc.path('members', 'synthetic-small.png')
            with open(big, 'wb') as f:
                f.write(gradient(512))
            with open(small, 'wb') as f:
                f.write(gradient(128))
            save(tc.path('members', 'kimberly.json'), {'id': 'kimberly', 'status': 'published', 'name': 'Kimberly',
                                                       'photo': big, 'photo_small': small})
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
            team = tc.read_all()['team/index.html']
            m = re.search(r'data-full="\.\./(assets/[^"]+)" data-size="\d+"><span aria-hidden="true">K</span><img src="\.\./(assets/[^"]+)"', team)
            self.assertIsNotNone(m, team)
            self.assertNotEqual(m.group(1), m.group(2))
            for rel in m.groups():
                self.assertTrue(os.path.exists(os.path.join(tc.out, rel)), rel)
        finally:
            tc.cleanup()

    def test_an_unapproved_member_profile_is_not_published(self):
        tc = TempContent()
        try:
            save(tc.path('members', 'ney.json'), {'id': 'ney', 'status': 'review', 'name': 'Ney',
                                                  'statement': 'An unapproved synthetic statement for the tests.'})
            p = tc.build()
            self.assertEqual(p.returncode, 0, p.stdout)
            self.assertNotIn('unapproved synthetic statement', ''.join(tc.read_all().values()))
        finally:
            tc.cleanup()


if __name__ == '__main__':
    unittest.main()
