import os
import re
import subprocess
import sys
import tempfile
import unittest

from tests.helpers import REPO, TempContent, gradient, load, save, sign_as

try:
    import tests.test_admin_area as TA
    from tests.test_members import _skip_inherited
    HAVE_AREA = True
except Exception:
    HAVE_AREA = False

FOUNDER = 'Synthetic Founder'
HEALTH = [{'foundation': 'health', 'interest': '', 'programme': 'health/mental-health-wellbeing'}]


def people(team, home):
    return re.findall(r'<article class="member" id="([a-z0-9-]+)"', team), re.findall(r'<a href="team/#([a-z0-9-]+)"', home)


def card(mid, name, **more):
    return dict({'id': mid, 'name': name, 'approved_on': '2026-12-01'}, **more)


class Order(unittest.TestCase):

    def shown(self, *cards, founder=FOUNDER):
        from altiora.team import arrange
        return [c['id'] for c in arrange(list(cards), founder)[0]]

    def test_the_founder_is_first_under_any_id_and_with_a_shorter_name(self):
        others = [card('aaa', 'Aaa Synthetic'), card('synthetic-other', 'Synthetic Other')]
        for name in ('Synthetic Founder', 'synthetic  founder', 'Synthetic', 'Synthetic F', 'Synthetic F.'):
            self.assertEqual(self.shown(*others, card('zzz-2', name)), ['zzz-2', 'aaa', 'synthetic-other'], name)
        self.assertEqual(self.shown(*others, founder=''), ['aaa', 'synthetic-other'])

    def test_the_founder_is_known_by_the_card_id_when_the_name_shown_is_another(self):
        other = card('aaa', 'Aaa')
        for mid in ('synthetic', 'synthetic-2', 'synthetic-founder', 'synthetic-founder-3'):
            self.assertEqual(self.shown(other, card(mid, 'Nickname')), [mid, 'aaa'], mid)
        self.assertEqual(self.shown(other, card('synthetic', 'Nickname'), card('synthetic-2', 'Synthetic', approved_on='2026-12-09')), ['synthetic', 'aaa'])

    def test_a_card_with_only_the_founders_first_name_or_initial_never_pushes_out_the_founders_own(self):
        from altiora.team import arrange
        at = lambda n, shown=True: {'team': {'place': n, 'shown': shown}}
        newer = {'approved_on': '2026-12-09', 'photo': 'x'}
        other = card('ccc', 'Ccc', **at(2))
        for name in ('Synthetic', 'Synthetic F', 'Synthetic F.'):
            for own in (card('zzz', FOUNDER), card('zzz', FOUNDER, **at(3)), card('synthetic', 'Synthetic'), card('synthetic-founder', 'S. Founder')):
                shown, doubles = arrange([own, card('kkk-2', name, **newer), other], FOUNDER)
                self.assertIn(own['id'], [c['id'] for c in shown], (own, name))
                self.assertEqual(doubles, {'kkk-2': own['id']}, (own, name))
                self.assertEqual(shown[0]['id'], 'ccc' if own.get('team') else own['id'])
            shown, doubles = arrange([card('zzz', FOUNDER), card('kkk-2', name, **dict(newer, **at(1))), other], FOUNDER)
            self.assertEqual(([c['id'] for c in shown], doubles), (['zzz', 'kkk-2', 'ccc'], {}), 'an admin put the other card on the page: both are shown')
        shown, doubles = arrange([card('zzz', FOUNDER, **at(9, False)), card('kkk-2', 'Synthetic', **newer), other], FOUNDER)
        self.assertEqual(([c['id'] for c in shown], doubles), (['ccc', 'kkk-2'], {}))

    def test_nobody_is_listed_twice(self):
        old, new = card('person', 'Synthetic Person'), card('person-2', 'synthetic  PERSON', approved_on='2026-12-09')
        self.assertEqual(self.shown(old, new), ['person-2'])
        self.assertEqual(self.shown(dict(old, approved_on='2026-12-10'), new), ['person'])
        self.assertEqual(self.shown(dict(old, approved_on='2026-12-09'), new), ['person-2'])
        self.assertEqual(self.shown(dict(old, approved_on='2026-12-09', photo='x'), new), ['person'])
        self.assertEqual(self.shown(card('founder', 'Synthetic Founder'), card('founder-2', 'Synthetic', approved_on='2026-12-09')), ['founder'])

    def test_a_chosen_order_is_kept_and_new_people_join_at_the_end(self):
        at = lambda n: {'team': {'place': n, 'shown': True}}
        a, b, c = card('aaa', 'Aaa', **at(3)), card('bbb', 'Bbb', **at(1)), card('ccc', 'Ccc')
        self.assertEqual(self.shown(a, b, c), ['bbb', 'aaa', 'ccc'])
        self.assertEqual(self.shown(a, b, c, card('zzz', FOUNDER)), ['zzz', 'bbb', 'aaa', 'ccc'])
        self.assertEqual(self.shown(a, b, c, card('zzz', FOUNDER, **at(2))), ['bbb', 'zzz', 'aaa', 'ccc'])

    def test_a_card_an_admin_placed_is_not_pushed_out_by_a_newer_one_with_its_name(self):
        from altiora.team import arrange
        at = lambda n: {'team': {'place': n, 'shown': True}}
        a, b, newer = card('aaa', 'Aaa', **at(1)), card('bbb', 'Bbb', **at(2)), card('aaa-2', 'Aaa', approved_on='2026-12-09')
        shown, doubles = arrange([newer, a, b], FOUNDER)
        self.assertEqual(([c['id'] for c in shown], doubles), (['aaa', 'bbb'], {'aaa-2': 'aaa'}))
        self.assertEqual(self.shown(card('zzz', FOUNDER, **at(1)), card('aaa', 'Synthetic', approved_on='2026-12-09')), ['zzz'])

    def test_people_left_out_are_not_shown_and_two_chosen_cards_with_one_name_both_are(self):
        a, two = card('aaa', 'Aaa', team={'place': 1, 'shown': True}), card('aaa-2', 'Aaa', team={'place': 2, 'shown': True})
        out = card('bbb', 'Bbb', team={'place': 3, 'shown': False})
        self.assertEqual(self.shown(a, two, out), ['aaa', 'aaa-2'])
        self.assertEqual(self.shown(dict(a, team={'place': 1, 'shown': False}), card('aaa-2', 'Aaa')), ['aaa-2'])

    def test_a_double_names_the_card_that_is_shown(self):
        from altiora.team import arrange
        doubles = arrange([card('person', 'Person'), card('person-2', 'Person', approved_on='2026-12-09'), card('else', 'Else')], FOUNDER)[1]
        self.assertEqual(doubles, {'person': 'person-2'})


class Pages(unittest.TestCase):

    def setUp(self):
        self.site = TempContent()
        self.addCleanup(self.site.cleanup)
        sign_as(self.site.content, FOUNDER)

    def put(self, mid, name, status='published', **more):
        save(self.site.path('members', mid + '.json'), dict({'id': mid, 'name': name, 'status': status, 'statement': 'A synthetic statement by %s.' % mid}, **more))

    def built(self):
        result = self.site.build()
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        return self.site.read_all()

    def test_nobody_is_typed_into_the_site(self):
        words = load(os.path.join(REPO, 'content', 'team.json'))
        self.assertEqual(sorted(words), ['_about', 'enquiries', 'headline', 'intro', 'introductions'])
        files = self.built()
        self.assertEqual(people(files['team/index.html'], files['index.html']), ([], []))
        self.assertNotIn('class="member', files['team/index.html'])
        self.assertIn('Introductions appear here once', files['team/index.html'])
        self.assertIn('class="orbs"', files['index.html'])

    def test_everyone_with_an_approved_profile_is_in_one_list_without_roles(self):
        self.put('synthetic-two', 'Synthetic Two', focus=HEALTH, role='Synthetic Title')
        self.put('synthetic-one', 'Synthetic One')
        self.put('zz-founder-2', 'Synthetic')
        self.put('synthetic-waiting', 'Synthetic Waiting', status='review')
        files = self.built()
        team, home = files['team/index.html'], files['index.html']
        order = ['zz-founder-2', 'synthetic-one', 'synthetic-two']
        self.assertEqual(people(team, home), (order, order))
        for page in (team, home):
            for absent in ('Synthetic Title', 'member-role', 'Synthetic Waiting', 'team-group', 'class="orbs"'):
                self.assertNotIn(absent, page)
        self.assertEqual(team.count('<div class="team">'), 1)
        self.assertNotIn('Introductions appear here once', team)

    def test_a_double_is_nowhere_on_the_site(self):
        self.put('synthetic-one', 'Synthetic One', focus=HEALTH, approved_on='2026-12-01')
        self.put('synthetic-one-2', 'Synthetic One', focus=HEALTH, approved_on='2026-12-09')
        files = self.built()
        self.assertEqual(people(files['team/index.html'], files['index.html']), (['synthetic-one-2'], ['synthetic-one-2']))
        self.assertEqual(re.findall(r'team/#([a-z0-9-]+)', files['programmes/mental-health-wellbeing/index.html']), ['synthetic-one-2'])

    def test_hiding_a_double_with_the_same_words_does_not_stop_the_build(self):
        words = 'The same synthetic statement on both cards of one person.'
        self.put('synthetic-one', 'Synthetic One', status='hidden', statement=words)
        self.put('synthetic-one-2', 'Synthetic One', statement=words)
        files = self.built()
        self.assertEqual(people(files['team/index.html'], files['index.html']), (['synthetic-one-2'], ['synthetic-one-2']))

    def test_the_home_page_shows_each_persons_own_picture(self):
        for name, side in (('big', 512), ('small', 128)):
            with open(self.site.path('members', name + '.png'), 'wb') as f:
                f.write(gradient(side))
        self.put('synthetic-one', 'Synthetic <One>', photo=self.site.path('members', 'big.png'), photo_small=self.site.path('members', 'small.png'))
        self.put('synthetic-two', 'Synthetic Two')
        files = self.built()
        rows = re.findall(r'<a href="team/#[a-z0-9-]+">(.*?)</a>', files['index.html'], re.S)
        self.assertIn('Synthetic &lt;One&gt;', rows[0])
        pictures = [re.search(r'<img src="(assets/[^"]+)"', row).group(1) for row in rows]
        small = re.search(r'<img src="\.\./(assets/[^"]+)" data-full', files['team/index.html']).group(1)
        self.assertEqual(pictures[0], small)
        for picture in pictures:
            self.assertTrue(os.path.exists(os.path.join(self.site.out, picture)), picture)


if HAVE_AREA:
    @_skip_inherited
    class Assigned(TA.RoleLimits.__bases__[0]):

        def setUp(self):
            super().setUp()
            for t in ('altiora_sessions', 'altiora_account_links', 'altiora_accounts', 'altiora_member_media', 'altiora_members'):
                self.db('delete from %s' % t)
            sign_as(self.tc.content, FOUNDER)
            self.admin = self.make('synthetic-admin', 'admin')
            for mid, name in (('synthetic-one', 'Synthetic One'), ('synthetic-two', 'Synthetic Two'), ('zz-founder-2', 'Synthetic')):
                self.publish(mid, name)

        def publish(self, mid, name, status='published', **more):
            self.app.store.put_member(mid, dict({'id': mid, 'name': name, 'status': status, 'statement': 'A synthetic statement by %s.' % mid,
                                                 'approved_on': '2026-12-01'}, **more), {})

        def listed(self):
            code, reply, _ = self.call('GET', '/api/manage/team', session=self.admin)
            self.assertEqual(code, 200, reply)
            return ([p['id'] for p in reply['people'] if p['shown']],
                    {p['id']: p.get('double') for p in reply['people'] if not p['shown']})

        def assign(self, shown, left_out=()):
            return self.call('POST', '/api/manage/team', {'shown': list(shown), 'left_out': list(left_out)}, session=self.admin)[:2]

        def on_the_site(self):
            content, cleanup = self.app.store.materialize(self.tc.content)
            out = tempfile.mkdtemp(prefix='altiora-team-')
            try:
                p = subprocess.run([sys.executable, os.path.join(REPO, 'build.py'), '--content', content, '--out', out], capture_output=True, text=True, timeout=300)
                self.assertEqual(p.returncode, 0, p.stdout + p.stderr)
                pages = []
                for rel in ('team/index.html', 'index.html'):
                    with open(os.path.join(out, rel), encoding='utf-8') as f:
                        pages.append(f.read())
                team, home = people(*pages)
                self.assertEqual(team, home)
                return team
            finally:
                cleanup()

        def test_an_admin_assigns_who_appears_and_in_which_order(self):
            self.publish('synthetic-hidden', 'Synthetic Hidden', hidden=True)
            self.publish('synthetic-card', 'Synthetic Card', status='card')
            first = ['zz-founder-2', 'synthetic-one', 'synthetic-two']
            self.assertEqual(self.listed(), (first, {}))
            self.assertEqual(self.on_the_site(), first)
            code, reply = self.assign(['synthetic-two', 'zz-founder-2'], ['synthetic-one'])
            self.assertEqual((code, reply['ok']), (200, True), reply)
            self.assertEqual(self.listed(), (['synthetic-two', 'zz-founder-2'], {'synthetic-one': None}))
            self.assertEqual(self.on_the_site(), ['synthetic-two', 'zz-founder-2'])
            self.publish('synthetic-later', 'Synthetic Later')
            self.assertEqual(self.on_the_site(), ['synthetic-two', 'zz-founder-2', 'synthetic-later'])

        def test_doubles_are_named_and_can_both_be_shown(self):
            self.publish('synthetic-one-2', 'Synthetic One', approved_on='2026-12-09')
            shown = ['zz-founder-2', 'synthetic-one-2', 'synthetic-two']
            self.assertEqual(self.listed(), (shown, {'synthetic-one': 'synthetic-one-2'}))
            self.assertEqual(self.assign(shown)[0], 200)
            self.assertEqual(self.listed(), (shown, {'synthetic-one': 'synthetic-one-2'}))
            self.assertEqual(self.assign(shown + ['synthetic-one'])[0], 200)
            self.assertEqual(self.listed(), (shown + ['synthetic-one'], {}))
            self.assertEqual(self.on_the_site(), shown + ['synthetic-one'])

        def test_a_profile_an_editor_hid_is_not_offered(self):
            self.assertEqual(self.assign(['zz-founder-2', 'synthetic-two'], ['synthetic-one'])[0], 200)
            self.publish('synthetic-one', 'Synthetic One', hidden=True)
            self.assertEqual(self.listed(), (['zz-founder-2', 'synthetic-two'], {}))
            self.assertEqual(self.assign(['synthetic-one'])[0], 409)

        def test_a_member_who_is_left_out_is_told_so_when_they_save(self):
            session = self.make('synthetic-one')
            values = {'name': 'Synthetic One', 'statement': 'A synthetic statement for the test.', 'bio': ''}
            save_it = lambda: self.call('POST', '/api/account/profile', {'values': values, 'consent': True}, session=session)[1]['message']
            self.assertEqual(save_it(), 'Saved. Your profile is updated on the site.')
            self.assertEqual(self.assign(['synthetic-two'], ['synthetic-one'])[0], 200)
            self.assertIn('not on the team page', save_it())

        def test_a_wrong_list_changes_nothing(self):
            order = ['synthetic-two', 'synthetic-one', 'zz-founder-2']
            self.assertEqual(self.assign(order)[0], 200)
            self.publish('synthetic-card', 'Synthetic Card', status='card')
            for body, code in (({}, 422), ({'shown': 'synthetic-one', 'left_out': []}, 422), ({'shown': [1], 'left_out': []}, 422),
                               ({'shown': ['synthetic-one', 'synthetic-one'], 'left_out': []}, 422),
                               ({'shown': ['synthetic-one'], 'left_out': ['synthetic-one']}, 422),
                               ({'shown': ['synthetic-nobody'], 'left_out': []}, 409), ({'shown': ['synthetic-card'], 'left_out': []}, 409)):
                got, reply, _ = self.call('POST', '/api/manage/team', body, session=self.admin)
                self.assertEqual(got, code, (body, reply))
                self.assertTrue(reply['error'])
            self.assertEqual(self.listed()[0], order)

        def test_a_deleted_member_leaves_no_place_behind(self):
            self.assertEqual(self.assign(['synthetic-two', 'synthetic-one'], ['zz-founder-2'])[0], 200)
            self.app.store.delete_member('synthetic-two')
            self.app.store.delete_member('zz-founder-2')
            self.assertEqual(self.db('select member_id from altiora_team_places'), [('synthetic-one',)])
            self.publish('zz-founder-2', 'Synthetic')
            self.assertEqual(self.listed(), (['zz-founder-2', 'synthetic-one'], {}))


if __name__ == '__main__':
    unittest.main()
