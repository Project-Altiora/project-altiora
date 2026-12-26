"""The Team page in its groups, in a browser: every row stands under its group and opens the right profile, also the second row of somebody
who is in two groups; Next shows each person once; links from the other pages find the person. In English and Arabic, on a phone and a laptop,
and without scripts. Needs Playwright and axe (ALTIORA_AXE)."""
import os
import unittest

from tests.browser_kit import drive, missing
from tests.helpers import REPO, TempContent, gradient, load, save
from tests.test_every_page import serve

GLOBAL, MIND, MONEY, YOUTH = ('health/global-health-literacy', 'health/mental-health-wellbeing', 'knowledge/financial-digital-literacy',
                              'opportunity/youth-innovation-entrepreneurship')
STATEMENT = 'A synthetic statement that stands on both cards.'
PEOPLE = [
    ('synthetic-founder', 'Synthetic Founder', ['founder'], [GLOBAL, MIND], True),
    ('synthetic-both', 'Synthetic Leader of Two', ['executive', 'head'], [MONEY, YOUTH], True),
    ('synthetic-head', 'Synthetic Head', ['head'], [], False),
    ('synthetic-two', 'Synthetic Two', [], [MIND, GLOBAL], True),
    ('synthetic-mind', 'Synthetic Mind', [], [MIND], False),
    ('synthetic-arabic', 'شخص تجريبي للاختبار', [], [MONEY], False),
    ('synthetic-youth', 'Synthetic Person-With-A-Rather-Long Double-Barrelled Name', [], [YOUTH], True),
    ('synthetic-none', 'Synthetic None', [], [], False),
]


@unittest.skipIf(missing(), missing())
class TeamPage(unittest.TestCase):

    def test_every_row_opens_its_person_and_nobody_is_two_people(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        site = load(tc.path('site.json'))
        site['contact'].update(email='team@example.org', email_checked_on='2026-12-01')
        save(tc.path('site.json'), site)
        for name, side in (('big', 512), ('small', 128)):
            with open(tc.path('members', name + '.png'), 'wb') as f:
                f.write(gradient(side))
        for i, (mid, name, roles, works, picture) in enumerate(PEOPLE, 1):
            person = {'id': mid, 'name': name, 'status': 'published', 'roles': roles, 'team': {'place': i, 'shown': True}, 'statement': STATEMENT,
                      'bio': 'A synthetic introduction.', 'activities': ['Synthetic activity'], 'links': [{'url': 'https://example.org/' + mid, 'kind': 'website'}],
                      'focus': [{'foundation': k.split('/')[0], 'interest': '', 'programme': k} for k in works]}
            if picture:
                person.update(photo=tc.path('members', 'big.png'), photo_small=tc.path('members', 'small.png'))
            save(tc.path('members', mid + '.json'), person)
        built = tc.build()
        self.assertEqual(built.returncode, 0, built.stdout + built.stderr)
        titles = {p['sector'] + '/' + p['slug']: p['title'] for p in load(os.path.join(REPO, 'src', 'data', 'programmes.json'))['programmes']}
        arabic = load(tc.path('i18n', 'ar.json'))['strings']
        drive(self, 'team_page.js', base=serve(self, tc.out, tc.content), people={mid: name for mid, name, *_ in PEOPLE},
              groups=[['synthetic-founder'], ['synthetic-both'], ['synthetic-both', 'synthetic-head'], ['synthetic-two'], ['synthetic-two', 'synthetic-mind'],
                      ['synthetic-arabic'], ['synthetic-youth'], ['synthetic-none']],
              works={mid: [titles[k] for k in titles if k in works] for mid, _, roles, works, _ in PEOPLE if roles and works},
              words={t: arabic[t] for t in titles.values()}, twice='synthetic-two', statement=STATEMENT,
              programme=['programmes/mental-health-wellbeing/', ['synthetic-founder', 'synthetic-two', 'synthetic-mind']])


if __name__ == '__main__':
    unittest.main()
