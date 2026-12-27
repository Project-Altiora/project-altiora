import os
import time
import unittest

from altiora import arabic, orbit
from tests.browser_kit import drive, missing
from tests.helpers import TempContent, load, save
from tests.test_every_page import LANGUAGES, serve
from tests.test_light_pages import picture

NAMES = 'Amina Bo Carla Daniel Elif Farid Grace Hana Ivan Jade Kofi Lucia Milan Noor Olga Pavel Quinn Rosa Sami Tara Umar Vera Wen Xenia Yusuf Zoe'.split()
MADE_UP = 'Testing Sample Mockup Placeholder Example Specimen Trial Dummy Fixture Prototype'.split()
LONG = 'Synthetic Person-With-A-Rather-Long Double-Barrelled Name'
ARABIC = 'عضو تجريبي باسم عربي طويل جدا لفحص الصفحات'
HEALTH, MIND, MONEY, YOUTH = ('health/global-health-literacy', 'health/mental-health-wellbeing', 'knowledge/financial-digital-literacy', 'opportunity/youth-innovation-entrepreneurship')
AREAS = {k: {'key': k, 'title': t, 'sector': k.split('/')[0]} for k, t in (
    (HEALTH, 'Global Health Literacy & Engagement'), (MIND, 'Mental Health & Psychological Wellbeing'), (MONEY, 'Financial & Digital Literacy'), (YOUTH, 'Youth Innovation & Entrepreneurship'))}
TITLES = {'founder': 'Founder', 'executive': 'Executives', 'head': 'Heads', '': 'Team members'}


def people(many, tag, short=False):
    return [{'id': '%s-%d' % (tag, i), 'name': NAMES[(i * 5 + len(tag)) % 26] + ('' if short else ' ' + MADE_UP[i % 10])} for i in range(many)]


def long(tag, *names):
    return [{'id': '%s-%d' % (tag, i), 'name': name} for i, name in enumerate(names)]


def team(short=False, **groups):
    keys = {'founder': 'founder', 'executive': 'executive', 'head': 'head', 'health': HEALTH, 'mind': MIND, 'money': MONEY, 'youth': YOUTH, 'others': ''}
    return [(keys[k], people(n, k, short)) for k, n in groups.items()]


SHAPES = {
    'one': team(founder=1), 'two': team(founder=1, head=1), 'three': team(founder=1, others=2), 'like today': team(True, founder=1, others=12), 'thirteen with two names': team(founder=1, others=12),
    'mixed': team(founder=1, executive=2, head=1, health=1, youth=1, others=7), 'only programmes': team(health=4, money=3), 'nobody but members': team(others=9),
    'forty in groups': team(founder=1, executive=4, head=6, health=7, mind=6, money=4, youth=5, others=7), 'forty in one group': team(founder=1, others=39),
    'a programme of twelve': team(founder=1, health=12, others=4), 'fifteen heads': team(founder=1, executive=5, head=15, others=8),
    'long names in a programme': [(HEALTH, long('health', ARABIC, 'Synthetic Sam', LONG))], 'long names in orbit': [('founder', long('founder', ARABIC)), ('', long('others', LONG, 'Bo Sample', ARABIC, 'Zoe'))]}


def drawn(groups, weight=lambda p: 0, most=1):
    return tuple(arabic.mark(x) for x in orbit.orbits(groups, AREAS, lambda k: [TITLES.get(k) or AREAS[k]['title']], lambda p: '<span class="avatar"><span aria-hidden="true">%s</span></span>' % p['name'][0], weight, most))


class Seats(unittest.TestCase):

    def test_everybody_has_one_seat_in_the_order_of_the_groups(self):
        for name, groups in SHAPES.items():
            above, moons = drawn(groups)
            got = [x.split('"')[0] for x in (above + moons).split('href="#')[1:]]
            main = [p['id'] for k, some in groups if k not in AREAS for p in some]
            rest = [p['id'] for k, some in groups if k in AREAS for p in some]
            self.assertEqual(got, main + rest, name)
            self.assertEqual(moons.count('class="moon"'), 0 if not main else sum(k in AREAS for k, _ in groups), name)
            self.assertEqual((above + moons).count('aria-hidden="true"') - len(got), 1 + bool(moons), name)

    def test_somebody_in_two_groups_stands_in_the_first(self):
        both = people(1, 'both')
        above, moons = drawn([('founder', people(1, 'a')), ('executive', both), ('head', both + people(2, 'head')), (HEALTH, both), (MONEY, people(2, 'money'))])
        self.assertEqual((above + moons).count('href="#both-0"'), 1)
        self.assertIn('Executives', above)
        self.assertEqual(moons.count('class="moon"'), 1)

    def test_any_number_of_people_finds_room_quickly(self):
        for many in (1, 2, 3, 5, 8, 13, 21, 34, 45):
            for groups in (team(others=many), team(founder=1, others=many), team(founder=1, executive=1 + many // 9, head=1 + many // 6, others=many), team(founder=1, health=many)):
                began = time.time()
                above, moons = drawn(groups)
                self.assertEqual((above + moons).count('class="who'), sum(len(some) for _, some in groups))
                self.assertLess(time.time() - began, 20, (many, len(groups)))

    def test_a_team_too_large_for_a_picture_keeps_its_list(self):
        self.assertEqual(drawn(team(founder=1, head=60, others=200)), ('', ''))

    def test_the_lightest_faces_come_first_only_as_far_as_the_page_may_weigh(self):
        some = people(6, 'x')
        sizes = dict(zip((p['id'] for p in some), (9000, 9000, 9000, 9000, 3000, 0)))
        self.assertEqual(orbit.later(some, lambda p: sizes[p['id']], 30_000), {'x-3'})
        self.assertEqual(orbit.later(some, lambda p: sizes[p['id']], 0), {'x-0', 'x-1', 'x-2', 'x-3', 'x-4'})
        above, _ = drawn(team(founder=1, others=12), lambda p: 10_000, 32_000)
        self.assertEqual(above.count(' late"'), 10)
        self.assertNotIn('late', above.split('href="#others-0"')[0])


PEOPLE = [('founder', ['founder'], []), ('executive', ['executive'], [MONEY]), ('second', ['executive'], []), ('head', ['head'], [YOUTH]), ('health', [], [HEALTH]), ('youth', [], [YOUTH, HEALTH])] + [
    ('member-%d' % i, [], []) for i in range(7)]


@unittest.skipIf(missing(), missing())
class InABrowser(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.tc = TempContent()
        cls.addClassCleanup(cls.tc.cleanup)
        site = load(cls.tc.path('site.json'))
        site['contact'].update(email='team@example.org', email_checked_on='2026-12-01')
        save(cls.tc.path('site.json'), site)
        for i in range(len(PEOPLE)):
            for name, side, size in (('big', 512, 40_000), ('small', 128, 9_000)):
                with open(cls.tc.path('members', 'face-%s-%d.png' % (name, i)), 'wb') as f:
                    f.write(picture(side, size, 100 + 10 * i))
        names = ['Synthetic Founder', 'Kofi Trial', 'Farid Placeholder', 'Pavel Prototype', 'Zoe Specimen', 'Elif Fixture', LONG, 'شخص تجريبي للاختبار'] + [NAMES[i] + ' ' + MADE_UP[i % 10] for i in range(5)]
        for i, (mid, roles, works) in enumerate(PEOPLE):
            save(cls.tc.path('members', mid + '.json'), {
                'id': mid, 'name': names[i], 'status': 'published', 'roles': roles, 'team': {'place': i + 1, 'shown': True}, 'statement': 'A synthetic statement.', 'bio': 'A synthetic introduction.',
                'photo': cls.tc.path('members', 'face-big-%d.png' % i), 'photo_small': cls.tc.path('members', 'face-small-%d.png' % i),
                'focus': [{'foundation': k.split('/')[0], 'interest': '', 'programme': k} for k in works]})
        built = cls.tc.build()
        assert built.returncode == 0, built.stdout + built.stderr

    def go(self, *parts, **more):
        got = drive(self, 'orbit_browser.js', base=serve(self, self.tc.out, self.tc.content), parts=parts, people=len(PEOPLE), codes=[''] + [x + '/' for x in LANGUAGES], first=3, **more)
        with open(os.path.join(os.environ.get('ALTIORA_SHOTS') or '/tmp', 'orbit-%s.txt' % parts[0]), 'w', encoding='utf-8') as f:
            f.write('\n'.join(k + v for k, v in got['data'].items()) + '\n')

    def test_nothing_touches_in_any_language_at_any_width(self):
        self.go('pages')

    def test_nothing_touches_with_any_team(self):
        self.go('shapes', shapes=[[name, sum(len(some) for _, some in groups), *drawn(groups)] for name, groups in SHAPES.items()])

    def test_the_list_is_one_press_away_and_the_whole_team(self):
        self.go('list')

    def test_it_turns_by_hand_and_everybody_finds_their_place_again(self):
        self.go('turns')

    def test_faces_arrive_as_the_page_may_carry_them(self):
        self.go('faces')


if __name__ == '__main__':
    unittest.main()
