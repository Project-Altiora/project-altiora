"""The Team page in a browser: everybody on their ring around the Earth and in the plain list, under the name of their group; every card
opens the right profile, also the second card of somebody who is in two groups; Next shows each person once; the people on the other
pages open over the page they stand on. In English and Arabic, on a phone and a laptop, on paper and without scripts. Teams of one to
forty people find their seats at every window size without touching each other. A profile can be turned round at any moment.
Needs Playwright and axe (ALTIORA_AXE)."""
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
NAMES = ['Synthetic Founder', 'Amina Example', 'Bo Li', 'Synthetic Person-With-A-Rather-Long Double-Barrelled Name', 'شخص تجريبي للاختبار', 'Синтетический Человек', '李示例', 'Zoe Specimen',
         'Farid Placeholder', 'Grace Sample', 'Hannah Dummy', 'Ivan', 'João Exemplo', 'Kofi Trial', 'Lucía Muestra', 'Maximiliana Prototype', 'Nadia Test', 'Olu Fixture', 'Pavel', 'Quynh Mock']


@unittest.skipIf(missing(), missing())
class TeamPage(unittest.TestCase):

    def pictures(self, tc):
        for name, side in (('big', 512), ('small', 128)):
            with open(tc.path('members', name + '.png'), 'wb') as f:
                f.write(gradient(side))
        return {'photo': tc.path('members', 'big.png'), 'photo_small': tc.path('members', 'small.png')}

    def test_teams_of_one_to_forty_find_their_seats_at_every_size(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        pictures, works = self.pictures(tc), [GLOBAL, MIND, MONEY, YOUTH]
        for i in range(40):
            roles = ['founder'] if not i else ['executive'] if i < 5 else ['head'] if i < 10 else []
            focus = [] if 33 < i else [works[i % 4]]
            person = {'id': 'synthetic-%02d' % i, 'name': NAMES[i % len(NAMES)] + (' %d' % i if i >= len(NAMES) else ''), 'status': 'published', 'roles': roles, 'team': {'place': i + 1, 'shown': True},
                      'statement': 'Synthetic statement number %d.' % i, 'focus': [{'foundation': k.split('/')[0], 'interest': '', 'programme': k} for k in focus]}
            save(tc.path('members', person['id'] + '.json'), dict(person, **(pictures if i % 3 else {})))
        built = tc.build()
        self.assertEqual(built.returncode, 0, built.stdout + built.stderr)
        drive(self, 'team_seats.js', base=serve(self, tc.out, tc.content), languages=['', 'ar/', 'ru/'],
              teams=[[1, False], [2, False], [3, True], [6, False], [13, True], [22, False], [40, False], [40, True]])

    def test_a_profile_opens_turns_and_closes_and_can_be_turned_round(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        pictures, everybody = self.pictures(tc), {}
        for i, name in enumerate(['Amina', 'Bo', 'Carla', 'Daniel', 'Elif', 'Farid', 'Grace', 'Hana', 'Ivan']):
            mid = 'synthetic-%d' % i
            everybody[mid] = 'Synthetic ' + name
            save(tc.path('members', mid + '.json'), dict({'id': mid, 'name': everybody[mid], 'status': 'published', 'team': {'place': i + 1, 'shown': True},
                 'statement': 'A synthetic statement by number %d.' % i, 'bio': 'A synthetic introduction, written for this test only.'}, **(pictures if i % 2 else {})))
        built = tc.build()
        self.assertEqual(built.returncode, 0, built.stdout + built.stderr)
        drive(self, 'profile_moves.js', base=serve(self, tc.out, tc.content), people=everybody)

    def test_every_card_opens_its_person_and_nobody_is_two_people(self):
        tc = TempContent()
        self.addCleanup(tc.cleanup)
        site = load(tc.path('site.json'))
        site['contact'].update(email='team@example.org', email_checked_on='2026-12-01')
        save(tc.path('site.json'), site)
        pictures = self.pictures(tc)
        for i, (mid, name, roles, works, picture) in enumerate(PEOPLE, 1):
            person = {'id': mid, 'name': name, 'status': 'published', 'roles': roles, 'team': {'place': i, 'shown': True}, 'statement': STATEMENT,
                      'bio': 'A synthetic introduction.', 'activities': ['Synthetic activity'], 'links': [{'url': 'https://example.org/' + mid, 'kind': 'website'}],
                      'focus': [{'foundation': k.split('/')[0], 'interest': '', 'programme': k} for k in works]}
            if picture:
                person.update(pictures)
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
