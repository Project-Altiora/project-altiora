import html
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
MONEY = [{'foundation': 'knowledge', 'interest': '', 'programme': 'knowledge/financial-digital-literacy'}]
MIND, MONEYS = 'Mental Health & Psychological Wellbeing', 'Financial & Digital Literacy'
GROUP = re.compile(r'<h2[^>]*id="group\.[^"]+"[^>]*>(.*?)</h2>(.*?)</section>', re.S)
ONE = re.compile(r'<article class="member" (?:id|data-person)="([a-z0-9-]+)"')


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


class Groups(unittest.TestCase):
    PROGRAMMES = ['health/one', 'health/two', 'knowledge/three']

    def grouped(self, *people, roles=None, lead=FOUNDER):
        from altiora.team import arrange, groups, roles_of
        shown = arrange([dict(card(mid, mid.title()), focus=[{'programme': k} for k in works]) for mid, works in people], lead)[0]
        given = roles_of(shown, roles or {}, lead)
        return [(k, [p['id'] for p in who]) for k, who in groups([dict(p, roles=given[p['id']]) for p in shown], self.PROGRAMMES)]

    def test_the_groups_stand_in_the_order_of_the_brief_and_empty_ones_are_left_out(self):
        people = [('aaa', ['knowledge/three']), ('bbb', []), ('ccc', ['health/one']), ('ddd', []), ('eee', []), ('fff', [])]
        self.assertEqual(self.grouped(*people, roles={'ddd': ['head'], 'eee': ['executive'], 'fff': ['founder']}),
                         [('founder', ['fff']), ('executive', ['eee']), ('head', ['ddd']), ('health/one', ['ccc']), ('knowledge/three', ['aaa']), ('', ['bbb'])])
        self.assertEqual(self.grouped(('aaa', ['health/two'])), [('health/two', ['aaa'])])
        self.assertEqual(self.grouped(('aaa', [])), [('', ['aaa'])])
        self.assertEqual(self.grouped(), [])

    def test_someone_in_two_programmes_or_with_two_roles_is_in_both_groups(self):
        self.assertEqual(self.grouped(('aaa', ['knowledge/three', 'health/one', 'health/one'])), [('health/one', ['aaa']), ('knowledge/three', ['aaa'])])
        self.assertEqual(self.grouped(('aaa', []), roles={'aaa': ['head', 'executive']}), [('executive', ['aaa']), ('head', ['aaa'])])

    def test_leaders_do_not_repeat_under_their_programmes(self):
        people = [('aaa', ['health/one']), ('bbb', ['health/one']), ('ccc', ['health/one'])]
        self.assertEqual(self.grouped(*people, roles={'aaa': ['executive'], 'bbb': ['head']}), [('executive', ['aaa']), ('head', ['bbb']), ('health/one', ['ccc'])])

    def test_the_card_with_the_name_under_the_letter_is_the_founders_only_until_an_admin_names_one(self):
        people = [('synthetic', ['health/one']), ('aaa', ['health/one'])]
        self.assertEqual(self.grouped(*people), [('founder', ['synthetic']), ('health/one', ['aaa'])])
        self.assertEqual(self.grouped(*people, roles={'aaa': ['founder']}), [('founder', ['aaa']), ('health/one', ['synthetic'])])
        self.assertEqual(self.grouped(*people, roles={'hidden-now': ['founder']}), [('health/one', ['synthetic', 'aaa'])])
        self.assertEqual(self.grouped(*people, lead=''), [('health/one', ['aaa', 'synthetic'])])

    def test_a_role_never_comes_from_anything_but_the_admins_list(self):
        self.assertEqual(self.grouped(('executive', []), ('head', [])), [('', ['executive', 'head'])])
        self.assertEqual(self.grouped(('aaa', []), roles={'aaa': ['admin', 'chair']}), [('', ['aaa'])])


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
        self.assertNotIn('class="faces"', files['index.html'])

    def groups(self, team):
        return [(html.unescape(title), ONE.findall(rows)) for title, rows in GROUP.findall(team)]

    def test_nobody_gets_a_role_from_their_profile_and_people_without_a_programme_are_team_members(self):
        self.put('synthetic-two', 'Synthetic Two', focus=HEALTH, role='Synthetic Title')
        self.put('synthetic-one', 'Synthetic One', role='executive')
        self.put('zz-founder-2', 'Synthetic')
        self.put('synthetic-waiting', 'Synthetic Waiting', status='review')
        files = self.built()
        team, home = files['team/index.html'], files['index.html']
        self.assertEqual(self.groups(team), [('Founder', ['zz-founder-2']), (MIND, ['synthetic-two']), ('Team members', ['synthetic-one'])])
        self.assertEqual(people(team, home), (['zz-founder-2', 'synthetic-two', 'synthetic-one'], ['zz-founder-2', 'synthetic-one', 'synthetic-two']))
        for page in (team, home):
            for absent in ('Synthetic Title', 'Synthetic Waiting', 'Executives', 'Heads'):
                self.assertNotIn(absent, page)
        self.assertNotIn('Introductions appear here once', team)
        self.assertNotRegex(team, '(?i)no programme|without a programme|not yet')

    def everyone(self):
        self.put('zz-founder', FOUNDER, focus=HEALTH + MONEY)
        self.put('aaa-both', 'Synthetic Both', focus=MONEY, roles=['head', 'executive'], activities=['Reads'], links=[{'url': 'https://example.org/', 'kind': 'website'}])
        self.put('bbb-head', 'Synthetic Head', roles=['head'])
        self.put('ccc-two', 'Synthetic Two', focus=MONEY + HEALTH + MONEY, activities=['Writes'], links=[{'url': 'https://example.org/', 'kind': 'website'}])
        self.put('ddd-one', 'Synthetic One', focus=HEALTH)
        self.put('eee-none', 'Synthetic None')
        return self.built()

    def test_the_team_stands_in_groups_and_leaders_name_their_programmes(self):
        files = self.everyone()
        team = files['team/index.html']
        self.assertEqual(self.groups(team), [('Founder', ['zz-founder']), ('Executives', ['aaa-both']), ('Heads', ['aaa-both', 'bbb-head']),
                                             (MIND, ['ccc-two', 'ddd-one']), (MONEYS, ['ccc-two']), ('Team members', ['eee-none'])])
        works = lambda mid: [[html.unescape(t) for t in re.findall('<li>(.*?)</li>', re.search('<ul class="works">(.*?)</ul>', card).group(1))] if 'class="works"' in card else []
                             for card in re.findall(r'<article class="member" (?:id|data-person)="%s"(.*?)</article>' % mid, team, re.S)]
        self.assertEqual(works('zz-founder'), [[MIND, MONEYS]])
        self.assertEqual(works('aaa-both'), [[MONEYS], [MONEYS]])
        self.assertEqual((works('bbb-head'), works('ccc-two'), works('eee-none')), ([[]], [[], []], [[]]))

    def test_a_person_shown_twice_has_one_address_and_no_id_is_used_twice(self):
        files = self.everyone()
        everyone = ['aaa-both', 'bbb-head', 'ccc-two', 'ddd-one', 'eee-none', 'zz-founder']
        for code in [''] + ['%s/' % n[:-5] for n in sorted(os.listdir(os.path.join(REPO, 'content', 'i18n'))) if n.endswith('.json')]:
            team, home = files[code + 'team/index.html'], files[code + 'index.html']
            ids = re.findall(r'\sid="([^"]+)"', team)
            self.assertEqual(sorted(x for x in set(ids) if ids.count(x) > 1), [], code)
            named = [x for refs in re.findall(r'aria-(?:labelledby|describedby)="([^"]+)"', team) for x in refs.split()]
            self.assertEqual(set(named) - set(ids), set(), code)
            own, linked = people(team, home)
            self.assertEqual((sorted(own), sorted(linked)), (everyone, everyone), code)
            self.assertEqual(len(ONE.findall(team)), 8, code)

    def test_the_groups_are_named_in_every_language(self):
        files = self.everyone()
        for name in sorted(os.listdir(os.path.join(REPO, 'content', 'i18n'))):
            words = load(os.path.join(REPO, 'content', 'i18n', name))['strings']
            self.assertEqual([t for t, _ in self.groups(files[name[:-5] + '/team/index.html'])],
                             [words[t] for t in ('Founder', 'Executives', 'Heads', MIND, MONEYS, 'Team members')], name)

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

    def test_no_member_can_have_the_name_of_a_part_of_the_page(self):
        from altiora.account_desk import RESERVED, USERNAME
        self.put('synthetic-one', 'Synthetic One', links=[{'label': 'Synthetic page', 'url': 'https://example.org/one'}])
        page, scripts = self.built()['team/index.html'], ''
        for name in ('person.js', 'team.js'):
            with open(os.path.join(REPO, 'static', name), encoding='utf-8') as f:
                scripts += f.read()
        used = set(re.findall(r'\bid="([^"]+)"', page)) | set(re.findall(r"\bid(?:: | = )'([^']+)'", scripts))
        self.assertIn('profile.parts', used)
        self.assertIn('profile.title', used)
        self.assertEqual({i for i in used if USERNAME.fullmatch(i) and not i.endswith('synthetic-one')} - RESERVED, set())

    def test_the_home_page_shows_each_persons_own_picture(self):
        for name, side in (('big', 512), ('small', 128)):
            with open(self.site.path('members', name + '.png'), 'wb') as f:
                f.write(gradient(side))
        self.put('synthetic-one', 'Synthetic <One>', photo=self.site.path('members', 'big.png'), photo_small=self.site.path('members', 'small.png'))
        self.put('synthetic-two', 'Synthetic Two')
        files = self.built()
        rows = re.findall(r'<a href="team/#[a-z0-9-]+">(.*?)</a>', files['index.html'], re.S)
        self.assertIn('Synthetic &lt;One&gt;', rows[0])
        card = re.search(r'<article class="member" id="synthetic-one".*?</article>', files['team/index.html'], re.S).group(0)
        large, small = (re.search(r'%s="\.\./(assets/[^"]+)"' % name, card).group(1) for name in ('data-full', 'src'))
        self.assertIn('<img src="%s" srcset="%s 128w, %s 512w"' % (small, small, large), rows[0])
        for picture in (small, large):
            self.assertTrue(os.path.exists(os.path.join(self.site.out, picture)), picture)
        self.assertNotIn('<img', rows[1])
        self.assertIn('<b aria-hidden="true"><span dir="auto">S</span></b>', rows[1])


if HAVE_AREA:
    @_skip_inherited
    class Assigned(TA.RoleLimits.__bases__[0]):

        def setUp(self):
            super().setUp()
            for t in ('altiora_sessions', 'altiora_account_links', 'altiora_accounts', 'altiora_member_media', 'altiora_members', 'altiora_events'):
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

        def assign(self, shown, left_out=(), **more):
            return self.call('POST', '/api/manage/team', dict({'shown': list(shown), 'left_out': list(left_out)}, **more), session=self.admin)[:2]

        def roles(self):
            reply = self.call('GET', '/api/manage/team', session=self.admin)[1]
            return reply['founder']['set'], {p['id']: p['roles'] for p in reply['people'] if p['roles']}

        def log(self, *events):
            rows = self.db("select event, detail from altiora_events where event = any(%s) order by id", (list(events),))
            return [(e, d.get('member'), d.get('role'), d.get('by')) for e, d in rows]

        def on_the_site(self, grouped=False):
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
                self.assertEqual(sorted(team), sorted(home))
                return [(html.unescape(title), ONE.findall(rows)) for title, rows in GROUP.findall(pages[0])] if grouped else home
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

        def test_an_admin_sets_the_founder_the_executives_and_the_heads_and_each_change_is_logged(self):
            everyone, by = ['zz-founder-2', 'synthetic-one', 'synthetic-two'], 'account:synthetic-admin'
            self.publish('synthetic-two', 'Synthetic Two', focus=HEALTH + MONEY)
            self.assertEqual(self.on_the_site(True), [('Founder', ['zz-founder-2']), (MIND, ['synthetic-two']), (MONEYS, ['synthetic-two']), ('Team members', ['synthetic-one'])])
            self.assertEqual(self.roles(), ('', {}))
            code, reply = self.assign(everyone, roles={'founder': 'synthetic-one', 'executive': ['synthetic-two'], 'head': ['synthetic-two', 'zz-founder-2']})
            self.assertEqual((code, reply['message']), (200, 'Team page saved. The site was updated.'), reply)
            self.assertEqual(self.roles(), ('synthetic-one', {'synthetic-two': ['executive', 'head'], 'zz-founder-2': ['head']}))
            self.assertEqual(self.on_the_site(True), [('Founder', ['synthetic-one']), ('Executives', ['synthetic-two']), ('Heads', ['zz-founder-2', 'synthetic-two'])])
            given = [('team-role-given', 'synthetic-one', 'founder', by), ('team-role-given', 'synthetic-two', 'executive', by),
                     ('team-role-given', 'synthetic-two', 'head', by), ('team-role-given', 'zz-founder-2', 'head', by)]
            self.assertEqual(self.log('team-role-given', 'team-role-taken'), given)
            self.assertEqual(self.assign(everyone, roles={'founder': 'synthetic-one', 'executive': ['synthetic-two'], 'head': ['zz-founder-2']})[0], 200)
            self.assertEqual(self.log('team-role-given', 'team-role-taken'), given + [('team-role-taken', 'synthetic-two', 'head', by)])
            self.assertEqual(len(self.log('team-arranged')), 1, 'the order was saved once and did not change after that')
            said = [r['what'] for r in self.call('POST', '/api/manage/log', {'kind': 'members'}, session=self.admin)[1]['rows']]
            for line in ('Set Synthetic One as the founder on the Team page.', 'Set Synthetic Two as an Executive on the Team page.',
                         'Set Synthetic Two as a Head on the Team page.', 'Set that Synthetic Two is no longer a Head on the Team page.'):
                self.assertIn(line, said)

        def test_an_account_role_or_a_typed_title_is_no_role_on_the_team_page(self):
            self.publish('synthetic-admin', 'Synthetic Admin', role='head', roles=['executive', 'founder'], focus=HEALTH)
            self.make('synthetic-one', 'editor')
            self.assertEqual(self.on_the_site(True), [('Founder', ['zz-founder-2']), (MIND, ['synthetic-admin']), ('Team members', ['synthetic-one', 'synthetic-two'])])

        def test_a_list_from_a_page_opened_before_there_were_roles_leaves_them_alone(self):
            everyone = ['zz-founder-2', 'synthetic-one', 'synthetic-two']
            self.assertEqual(self.assign(everyone, roles={'founder': 'zz-founder-2', 'executive': [], 'head': ['synthetic-one']})[0], 200)
            self.assertEqual(self.assign(everyone[::-1])[0], 200)
            self.assertEqual(self.roles(), ('zz-founder-2', {'synthetic-one': ['head']}))

        def test_an_older_list_never_undoes_a_newer_one(self):
            everyone = ['zz-founder-2', 'synthetic-one', 'synthetic-two']
            seen = lambda: self.call('GET', '/api/manage/team', session=self.admin)[1]['seen']
            first = seen()
            roles = {'founder': '', 'executive': ['synthetic-one'], 'head': []}
            self.assertEqual(self.assign(everyone, roles=roles, seen=first)[0], 200)
            code, reply = self.assign(everyone, roles=dict(roles, executive=[]), seen=first)
            self.assertEqual(code, 409)
            self.assertIn('Reload the page', reply['error'])
            self.assertEqual(self.roles(), ('', {'synthetic-one': ['executive']}))
            self.publish('synthetic-later', 'Synthetic Later')
            self.assertEqual(self.assign(everyone, roles=dict(roles, executive=[]), seen=seen())[0], 200)
            self.assertEqual(self.roles(), ('', {}))

        def test_a_role_stays_while_a_card_is_hidden_or_left_out_and_goes_with_the_card(self):
            everyone = ['zz-founder-2', 'synthetic-one', 'synthetic-two']
            roles = {'founder': 'synthetic-one', 'executive': [], 'head': ['synthetic-two']}
            self.assertEqual(self.assign(everyone, roles=roles)[0], 200)
            self.publish('synthetic-one', 'Synthetic One', hidden=True)
            self.publish('synthetic-two', 'Synthetic Two', hidden=True)
            self.assertEqual(self.on_the_site(True), [('Team members', ['zz-founder-2'])], 'a hidden founder is not replaced by a guess')
            reply = self.call('GET', '/api/manage/team', session=self.admin)[1]
            self.assertEqual((reply['founder']['set'], reply['founder']['name']), ('synthetic-one', 'Synthetic One'))
            self.assertEqual(self.assign(['zz-founder-2'], roles={'founder': 'synthetic-one', 'executive': [], 'head': []})[0], 200)
            self.publish('synthetic-one', 'Synthetic One')
            self.publish('synthetic-two', 'Synthetic Two')
            self.assertEqual(self.roles(), ('synthetic-one', {'synthetic-two': ['head']}))
            self.assertEqual(self.assign(['zz-founder-2', 'synthetic-one'], ['synthetic-two'], roles=roles)[0], 200)
            self.assertEqual(self.roles(), ('synthetic-one', {'synthetic-two': ['head']}))
            self.assertEqual(self.on_the_site(True), [('Founder', ['synthetic-one']), ('Team members', ['zz-founder-2'])])
            self.app.store.delete_member('synthetic-one')
            self.app.store.delete_member('synthetic-two')
            self.assertEqual(self.db('select * from altiora_team_roles'), [])
            self.assertEqual(self.on_the_site(True), [('Founder', ['zz-founder-2'])])

        def test_wrong_roles_change_nothing(self):
            everyone = ['zz-founder-2', 'synthetic-one', 'synthetic-two']
            good = {'founder': '', 'executive': ['synthetic-one'], 'head': []}
            self.assertEqual(self.assign(everyone, roles=good)[0], 200)
            for wrong in ([], 'head', {}, {'head': ['synthetic-two']}, dict(good, chair=['synthetic-two']), dict(good, head='synthetic-two'), dict(good, head=[['synthetic-two']]),
                          dict(good, head=['synthetic-two', 'synthetic-two']), dict(good, head=['synthetic-nobody']), dict(good, founder='synthetic-nobody'),
                          dict(good, founder=['synthetic-one']), dict(good, founder=None), dict(good, head=[None])):
                code, reply = self.assign(everyone[::-1], roles=wrong)
                self.assertEqual(code, 422, (wrong, reply))
                self.assertTrue(reply['error'])
            self.assertEqual(self.assign(everyone[:2], everyone[2:], roles=dict(good, founder='synthetic-two'))[0], 422, 'the founder is one of the people shown')
            self.assertEqual((self.listed()[0], self.roles()), (everyone, ('', {'synthetic-one': ['executive']})))

        def test_the_roster_flags_people_on_the_page_without_a_programme_and_the_site_says_nothing(self):
            self.publish('synthetic-two', 'Synthetic Two', focus=HEALTH)
            self.publish('synthetic-old', 'Synthetic Old', focus=[{'foundation': 'health', 'interest': '', 'programme': 'health/closed-long-ago'}])
            self.publish('synthetic-hidden', 'Synthetic Hidden', hidden=True)
            self.publish('synthetic-card', 'Synthetic Card', status='card')
            self.assertEqual(self.assign(['zz-founder-2', 'synthetic-one', 'synthetic-two', 'synthetic-old'], roles={'founder': '', 'executive': [], 'head': ['synthetic-one']})[0], 200)
            for role in ('admin', 'editor'):
                session = self.admin if role == 'admin' else self.make('synthetic-two', 'editor')
                cards = self.call('GET', '/api/manage/roster', session=session)[1]['cards']
                self.assertEqual(sorted(c['id'] for c in cards if c['no_programme']), ['synthetic-old', 'synthetic-one', 'zz-founder-2'], role)
            self.make('synthetic-one')
            row = next(c for c in self.call('GET', '/api/manage/roster', session=self.admin)[1]['cards'] if c['id'] == 'synthetic-one')
            self.assertEqual((row['next'], row['next_text']), ('programme', 'They have no programme yet. Choose one with Programmes.'))
            self.assertEqual(self.on_the_site(True), [('Founder', ['zz-founder-2']), ('Heads', ['synthetic-one']), (MIND, ['synthetic-two']), ('Team members', ['synthetic-old'])])

        def test_a_deleted_member_leaves_no_place_behind(self):
            self.assertEqual(self.assign(['synthetic-two', 'synthetic-one'], ['zz-founder-2'])[0], 200)
            self.app.store.delete_member('synthetic-two')
            self.app.store.delete_member('zz-founder-2')
            self.assertEqual(self.db('select member_id from altiora_team_places'), [('synthetic-one',)])
            self.publish('zz-founder-2', 'Synthetic')
            self.assertEqual(self.listed(), (['zz-founder-2', 'synthetic-one'], {}))


if __name__ == '__main__':
    unittest.main()
