"""Deadline countdowns, Closing soon, the opening date, most urgent first, last checked on cards and the saved list's
calendar file (the deadlines module), and the deadline rules the team's Input preview and Needs you use. The build
(altiora/records.py) and the browser (static/deadlines.js) are run on the same cases and must agree. Every listing
here is synthetic and exists only in the tests."""
import copy
import datetime
import json
import os
import re
import shutil
import subprocess
import unittest

from tests.helpers import REPO, TODAY, TempContent, load, save
from altiora import records as R

UTC = datetime.timezone.utc
NODE = shutil.which('node')


def at(s):
    return datetime.datetime.fromisoformat(s.replace('Z', '+00:00'))


def rec(deadline=None, opens=None, rolling=False):
    return {'dates': {'deadline': deadline, 'opens': opens, 'rolling': rolling}}


def facts(r):
    d = R.derive(r, datetime.date(2026, 12, 17))
    return {'deadline_utc': d['deadline_utc'], 'opens_utc': d['opens_utc'], 'rolling': bool(r['dates'].get('rolling')),
            'opens': r['dates'].get('opens')}


def browser(cases, tz):
    p = subprocess.run(['node', os.path.join(REPO, 'tests', 'deadlines_logic.js')], input=json.dumps(cases),
                       capture_output=True, text=True, env=dict(os.environ, TZ=tz), timeout=60)
    assert p.returncode == 0, p.stderr
    return json.loads(p.stdout)


LONDON = {'date': '2027-01-06', 'time': '23:59', 'tz': 'Europe/London'}
DEADLINE = at('2027-01-06T23:59:00Z')
MIN = datetime.timedelta(minutes=1)
DAYS14 = datetime.timedelta(days=14)


class Rules(unittest.TestCase):
    """The build's rules, at each boundary."""

    def test_exactly_fourteen_days_is_closing_soon_and_a_minute_more_is_not(self):
        r = rec(LONDON)
        self.assertTrue(R.closing_soon(r, DEADLINE - DAYS14))
        self.assertFalse(R.closing_soon(r, DEADLINE - DAYS14 - MIN))
        self.assertEqual(R.status_at(r, DEADLINE - DAYS14 - MIN), 'open')

    def test_the_last_minute_is_open_and_one_minute_after_is_closed(self):
        r = rec(LONDON)
        self.assertEqual(R.status_at(r, DEADLINE - MIN), 'open')
        self.assertTrue(R.closing_soon(r, DEADLINE - MIN))
        self.assertEqual(R.status_at(r, DEADLINE), 'closed')
        self.assertEqual(R.status_at(r, DEADLINE + MIN), 'closed')
        self.assertFalse(R.closing_soon(r, DEADLINE + MIN))

    def test_no_time_given_means_the_end_of_the_providers_day(self):
        r = rec({'date': '2027-01-06', 'time': None, 'tz': 'Asia/Tokyo'})
        self.assertEqual(R.derive(r, datetime.date(2027, 1, 1))['deadline_utc'], '2027-01-06T14:59:00Z')
        self.assertEqual(R.status_at(r, at('2027-01-06T14:58:00Z')), 'open')
        self.assertEqual(R.status_at(r, at('2027-01-06T14:59:00Z')), 'closed')

    def test_no_time_zone_or_no_date_never_gets_a_countdown(self):
        for r in (rec({'date': '2027-01-06', 'time': '12:00', 'tz': ''}), rec({'date': '2027-01-06', 'time': '12:00'}),
                  rec(None), rec({'date': '', 'tz': 'Europe/London'})):
            self.assertIsNone(R.derive(r, datetime.date(2027, 1, 1))['deadline_utc'])
            self.assertEqual(R.status_at(r, at('2027-01-05T12:00:00Z')), 'unconfirmed')
            self.assertFalse(R.closing_soon(r, at('2027-01-05T12:00:00Z')))

    def test_a_daylight_saving_change_inside_the_window(self):
        r = rec({'date': '2027-04-02', 'time': '12:00', 'tz': 'Europe/London'})
        inst = at('2027-04-02T11:00:00Z')
        self.assertEqual(R.derive(r, datetime.date(2027, 3, 1))['deadline_utc'], '2027-04-02T11:00:00Z')
        self.assertTrue(R.closing_soon(r, inst - DAYS14))
        self.assertFalse(R.closing_soon(r, inst - DAYS14 - MIN))

    def test_opening_day_starts_in_the_providers_time_zone(self):
        r = rec({'date': '2027-04-30', 'time': '17:00', 'tz': 'Asia/Tokyo'}, opens='2027-02-01')
        self.assertEqual(R.derive(r, datetime.date(2027, 1, 1))['opens_utc'], '2027-01-31T15:00:00Z')
        self.assertEqual(R.status_at(r, at('2027-01-31T14:59:00Z')), 'upcoming')
        self.assertEqual(R.status_at(r, at('2027-01-31T15:00:00Z')), 'open')
        self.assertEqual(R.derive(rec(None, opens='2027-02-01'), datetime.date(2027, 1, 1))['opens_utc'], '2027-02-01T00:00:00Z')

    def test_most_urgent_first(self):
        now = at('2026-12-17T12:00:00Z')
        items = {'late': rec(dict(LONDON, date='2027-03-01')), 'soon': rec(dict(LONDON, date='2026-12-20')),
                 'closed': rec(dict(LONDON, date='2026-12-01')), 'none': rec(None), 'year': rec(None, rolling=True),
                 'opens-late': rec(dict(LONDON, date='2027-05-01'), opens='2027-03-01'),
                 'opens-early': rec(dict(LONDON, date='2027-05-01'), opens='2027-02-01')}
        for k, v in items.items():
            v['title'] = k
        order = sorted(items, key=lambda k: R.urgency(items[k], now))
        self.assertEqual(order, ['soon', 'late', 'year', 'opens-early', 'opens-late', 'none', 'closed'])


@unittest.skipUnless(NODE, 'needs Node.js to run the browser rules')
class SameInTheBrowser(unittest.TestCase):
    """static/deadlines.js against altiora/records.py, and the visitor's own calendar day."""

    def cases(self):
        recs = [rec(LONDON), rec({'date': '2027-01-06', 'time': None, 'tz': 'Asia/Tokyo'}),
                rec({'date': '2027-04-02', 'time': '12:00', 'tz': 'Europe/London'}), rec(None), rec(None, rolling=True),
                rec({'date': '2027-01-06', 'time': '12:00', 'tz': ''}),
                rec({'date': '2027-04-30', 'time': '17:00', 'tz': 'Asia/Tokyo'}, opens='2027-02-01'),
                rec({'date': '2027-01-06', 'time': '09:00', 'tz': 'Pacific/Kiritimati'}),
                rec({'date': '2027-01-06', 'time': '18:00', 'tz': 'Pacific/Pago_Pago'})]
        instants = [DEADLINE - DAYS14 - MIN, DEADLINE - DAYS14, DEADLINE - MIN, DEADLINE, DEADLINE + MIN,
                    at('2027-01-31T14:59:00Z'), at('2027-01-31T15:00:00Z'), at('2027-03-19T11:00:00Z'),
                    at('2027-03-19T10:59:00Z'), at('2027-03-28T00:30:00Z'), at('2027-01-05T20:00:00Z'), at('2026-12-01T00:00:00Z')]
        return [(r, t) for r in recs for t in instants]

    def test_status_and_closing_soon_agree_for_every_case_and_every_visitor(self):
        cases = self.cases()
        for tz in ('UTC', 'Europe/London', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Kolkata'):
            got = browser([{'facts': facts(r), 'now': t.strftime('%Y-%m-%dT%H:%M:%SZ')} for r, t in cases], tz)
            for (r, t), g in zip(cases, got):
                self.assertEqual(g['status'], R.status_at(r, t), (tz, r, t))
                self.assertEqual(g['soon'], R.closing_soon(r, t), (tz, r, t))
                if g['status'] != 'open':
                    self.assertIsNone(g['countdown'], (tz, r, t))

    def test_today_and_tomorrow_are_the_visitors_own_calendar_day(self):
        f = facts(rec(LONDON))
        now = '2027-01-06T10:00:00Z'
        words = {tz: browser([{'facts': f, 'now': now}], tz)[0]['countdown'] for tz in
                 ('Europe/London', 'Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Asia/Tokyo')}
        self.assertEqual(words, {'Europe/London': 'Closes today', 'Pacific/Kiritimati': 'Closes today',
                                 'Pacific/Pago_Pago': 'Closes tomorrow', 'Asia/Tokyo': 'Closes tomorrow'})
        later = browser([{'facts': f, 'now': '2027-01-06T23:58:00Z'}], 'Pacific/Pago_Pago')[0]
        self.assertEqual((later['countdown'], later['soon']), ('Closes today', True))
        far = browser([{'facts': f, 'now': '2026-12-28T10:00:00Z'}], 'Europe/London')[0]
        self.assertEqual((far['countdown'], far['soon']), ('Closes in 9 days', True))
        far = browser([{'facts': f, 'now': '2026-11-28T10:00:00Z'}], 'Europe/London')[0]
        self.assertEqual((far['countdown'], far['soon']), ('Closes in 39 days', False))
        done = browser([{'facts': f, 'now': '2027-01-07T00:00:00Z'}], 'Europe/London')[0]
        self.assertEqual((done['status'], done['countdown']), ('closed', None))

    def test_across_a_daylight_saving_change_the_days_are_calendar_days(self):
        f = facts(rec({'date': '2027-04-02', 'time': '12:00', 'tz': 'Europe/London'}))
        got = browser([{'facts': f, 'now': '2027-03-27T12:00:00Z'}, {'facts': f, 'now': '2027-03-28T12:00:00Z'}], 'Europe/London')
        self.assertEqual([g['countdown'] for g in got], ['Closes in 6 days', 'Closes in 5 days'])

    def test_the_saved_calendar_file_has_every_deadline_still_ahead_and_two_reminders_each(self):
        items = [dict(facts(rec(LONDON)), id='synthetic-open', title='Synthetic, Open; Listing', apply_url='https://example.org/apply'),
                 dict(facts(rec(dict(LONDON, date='2026-12-01'))), id='synthetic-closed', title='Synthetic Closed',
                      apply_url='https://example.org/closed'),
                 dict(facts(rec(dict(LONDON, date='2027-02-01'))), id='synthetic-later',
                      title='Synthetic ' + 'Long ' * 30 + '\u0645\u0646\u062d\u0629', apply_url='https://example.org/later'),
                 dict(facts(rec(dict(LONDON, date='2027-03-01'), opens='2027-02-01')), id='synthetic-opens-later',
                      title='Synthetic Opens Later', apply_url='https://example.org/opens'),
                 dict(facts(rec(None, opens='2027-02-01')), id='synthetic-no-deadline', title='Synthetic No Deadline',
                      apply_url='https://example.org/none')]
        cal = browser([{'facts': facts(rec(None)), 'now': '2026-12-17T12:00:00Z', 'calendar': items}], 'UTC')[0]['calendar']
        self.assertTrue(cal.startswith('BEGIN:VCALENDAR\r\n') and cal.endswith('END:VCALENDAR\r\n'))
        self.assertEqual(cal.count('BEGIN:VEVENT'), 3)
        self.assertNotIn('synthetic-closed', cal)
        self.assertNotIn('synthetic-no-deadline', cal)
        self.assertIn('UID:synthetic-opens-later-deadline@project-altiora', cal)
        self.assertEqual(cal.count('TRIGGER:-P7D'), 3)
        self.assertEqual(cal.count('TRIGGER:-P3D'), 3)
        self.assertIn('DTSTART:20270106T235900Z', cal)
        self.assertIn('SUMMARY:Deadline: Synthetic\\, Open\\; Listing', cal)
        for line in cal.split('\r\n'):
            self.assertLessEqual(len(line.encode('utf-8')), 75, line)
        unfolded = cal.replace('\r\n ', '')
        self.assertIn('\u0645\u0646\u062d\u0629', unfolded)


def listing(base, lid, title, deadline=None, opens=None, rolling=False, human=True):
    r = copy.deepcopy(base)
    r.update(id=lid, title=title, status='published' if human else 'review', apply_url='https://example.org/%s/apply' % lid,
             source_url='https://example.org/%s' % lid)
    r['dates'] = dict(r['dates'], deadline=deadline, opens=opens, rolling=rolling, notes='')
    r['checks'] = dict(r['checks'], human_checked_on='2026-12-15' if human else None,
                       human_checked_by='Synthetic Editor' if human else None, research_checked_on='2026-12-10',
                       next_check_by='2027-03-01')
    return r


STATES = {
    'synthetic-far-off': ('Synthetic Far Off Scholarship', {'date': '2027-03-01', 'time': '23:59', 'tz': 'Europe/London'}, None, False),
    'synthetic-closing-soon': ('Synthetic Closing Soon Prize', {'date': '2026-12-26', 'time': '17:00', 'tz': 'America/New_York'}, None, False),
    'synthetic-closes-today': ('Synthetic Closes Today Course', {'date': '2026-12-17', 'time': '23:59', 'tz': 'Europe/London'}, None, False),
    'synthetic-closed': ('Synthetic Closed Internship', {'date': '2026-12-10', 'time': '12:00', 'tz': 'Europe/London'}, None, False),
    'synthetic-opens-soon': ('Synthetic Opens Soon Fellowship', {'date': '2027-04-30', 'time': '17:00', 'tz': 'Asia/Tokyo'}, '2027-02-01', False),
    'synthetic-not-announced': ('Synthetic Dates Not Announced Programme', None, None, False),
}


def fill(tc, research_only=()):
    base = load(tc.path('opportunities', 'harvard-cs50x.json'))
    for lid, (title, dl, opens, rolling) in STATES.items():
        save(tc.path('opportunities', lid + '.json'), listing(base, lid, title, dl, opens, rolling, human=lid not in research_only))


class Pages(unittest.TestCase):
    """What the build writes, with the module on and off. Built for 17 December 2026 at midday UTC, as a preview so a
    listing checked only by the research check (never published) is on the page too."""

    @classmethod
    def setUpClass(cls):
        cls.on, cls.off = TempContent(), TempContent()
        for tc in (cls.on, cls.off):
            fill(tc, research_only=('synthetic-far-off',))
        p = cls.on.build('--preview', env={'ALTIORA_ENABLE': 'deadlines'})
        assert p.returncode == 0, p.stdout + p.stderr
        p = cls.off.build('--preview')
        assert p.returncode == 0, p.stdout + p.stderr

    @classmethod
    def tearDownClass(cls):
        cls.on.cleanup()
        cls.off.cleanup()

    def page(self, tc, *path):
        with open(os.path.join(tc.out, *path), encoding='utf-8') as f:
            return f.read()

    def visible(self, html):
        html = re.sub(r'<script\b.*?</script>', '', html, flags=re.S)
        return html

    def test_without_javascript_no_page_shows_a_countdown_and_the_fixed_date_stays(self):
        for path in (('opportunities', 'index.html'), ('volunteer', 'index.html')) + tuple(
                ('opportunities', lid, 'index.html') for lid in STATES):
            if not os.path.exists(os.path.join(self.on.out, *path)):
                continue
            html = self.visible(self.page(self.on, *path))
            for words in ('Closes today', 'Closes tomorrow', 'Closes in', 'Closing soon(?!est)', 'days left'):
                self.assertNotRegex(html, words, path)
            for m in re.finditer(r'<span class="badge" data-countdown([^>]*)>([^<]*)</span>', html):
                self.assertEqual((m.group(1), m.group(2)), (' hidden', ''), path)
        page = self.visible(self.page(self.on, 'opportunities', 'synthetic-closing-soon', 'index.html'))
        self.assertIn('26 December 2026, 17:00 (New York time)', page)
        self.assertIn('data-countdown', page)
        self.assertNotIn('data-countdown', self.page(self.on, 'opportunities', 'synthetic-not-announced', 'index.html'))

    def test_dates_not_announced_and_closed_keep_their_words(self):
        html = self.page(self.on, 'opportunities', 'synthetic-not-announced', 'index.html')
        self.assertIn('data-status-badge>Dates not announced<', html)
        html = self.page(self.on, 'opportunities', 'synthetic-closed', 'index.html')
        self.assertIn('data-status-badge>Closed<', html)

    def test_an_upcoming_listing_says_when_it_opens(self):
        finder = self.page(self.on, 'opportunities', 'index.html')
        card = finder[finder.index('id="o-synthetic-opens-soon"'):]
        card = card[:card.index('</article>')]
        self.assertIn('data-status-badge>Opens 1 February 2027<', card)
        off = self.page(self.off, 'opportunities', 'index.html')
        self.assertNotIn('Opens 1 February 2027', off)

    def test_the_default_order_is_most_urgent_first(self):
        ids = re.findall(r'<article class="opp" id="o-([a-z0-9-]+)"', self.page(self.on, 'opportunities', 'index.html'))
        ours = [i for i in ids if i in STATES]
        self.assertEqual(ours, ['synthetic-closes-today', 'synthetic-closing-soon', 'synthetic-far-off', 'synthetic-opens-soon',
                                'synthetic-not-announced', 'synthetic-closed'])
        data = json.loads(re.search(r'id="page-data">(.*?)</script>', self.page(self.on, 'opportunities', 'index.html')).group(1))
        self.assertTrue(data['deadlines'])
        self.assertEqual([o['id'] for o in data['opps'] if o['id'] in STATES], ours)

    def test_cards_say_when_and_by_whom_each_listing_was_last_checked(self):
        finder = self.page(self.on, 'opportunities', 'index.html')
        self.assertIn('Last checked 15 December 2026 by a team member.', finder)
        self.assertIn('Last checked 10 December 2026 by the research check against the official website. Not yet checked by a team member.', finder)
        self.assertNotIn('Last checked', self.page(self.off, 'opportunities', 'index.html'))

    def test_every_calendar_file_reminds_a_week_and_three_days_before(self):
        ics = self.page(self.on, 'opportunities', 'synthetic-far-off', 'deadline.ics')
        self.assertIn('TRIGGER:-P7D', ics)
        self.assertIn('TRIGGER:-P3D', ics)
        ics = self.page(self.off, 'opportunities', 'synthetic-far-off', 'deadline.ics')
        self.assertNotIn('TRIGGER:-P7D', ics)

    def test_the_saved_tray_has_the_calendar_button_only_with_the_module_on(self):
        self.assertIn('id="saved-ics"', self.page(self.on, 'opportunities', 'index.html'))
        self.assertNotIn('id="saved-ics"', self.page(self.off, 'opportunities', 'index.html'))

    def test_with_the_module_off_cards_and_pages_are_as_before(self):
        off = self.page(self.off, 'opportunities', 'index.html')
        self.assertNotIn('data-countdown', off)
        self.assertIn('data-status-badge>Opens soon<', off)
        mods = {m['id']: m for m in load(os.path.join(REPO, 'content', 'modules.json'))['modules']}
        self.assertEqual((mods['deadlines']['enabled'], mods['deadlines']['status']), (False, 'review'))


if __name__ == '__main__':
    unittest.main()


try:
    import tests.test_admin_area as TA
    from tests.test_members import _skip_inherited
    from altiora import api
    from altiora import importer as M
    HAVE_AREA = True
except Exception:
    HAVE_AREA = False


if HAVE_AREA:
    @_skip_inherited
    class ForTheTeam(TA.RoleLimits.__bases__[0]):
        """The Input preview and Needs you, with real dates around now."""

        def test_the_input_preview_refuses_a_past_deadline_and_marks_a_near_one(self):
            editor = self.make('sophia', 'editor')
            today = datetime.datetime.now(UTC).date()
            rows = [TA.opp_row(Title='Synthetic Past Row', **{'Deadline date': (today - datetime.timedelta(days=2)).isoformat()}),
                    TA.opp_row(Title='Synthetic Near Row', **{'Deadline date': (today + datetime.timedelta(days=5)).isoformat(),
                                                             'Where to apply': 'https://example.org/near'}),
                    TA.opp_row(Title='Synthetic Far Row', **{'Deadline date': (today + datetime.timedelta(days=60)).isoformat(),
                                                            'Where to apply': 'https://example.org/far'})]
            data = TA.csv_bytes(rows)
            st, j, _ = self.call('POST', '/api/manage/input/preview', {'kind': 'opportunities', 'filename': 'list.csv',
                                                                        'data': __import__('base64').b64encode(data).decode()}, session=editor)
            self.assertEqual(st, 200, j)
            past, near, far = j['preview']
            self.assertFalse(past['ok'])
            self.assertTrue(any('has already passed, so this row cannot be imported' in p for p in past['problems']), past['problems'])
            self.assertTrue(near['ok'], near['problems'])
            self.assertTrue(near.get('closing_soon'))
            self.assertTrue(any(w.startswith('Closing soon') for w in near['warnings']), near['warnings'])
            self.assertFalse(far.get('closing_soon'))
            self.assertFalse(any(w.startswith('Closing soon') for w in far['warnings']))
            body = dict({k: j[k] for k in ('kind', 'source', 'file_kind', 'headers', 'rows', 'notes', 'mapping')}, include=[2])
            before = self.listings_count()
            st, r, _ = self.call('POST', '/api/manage/input/import', body, session=editor)
            self.assertEqual(st, 422, r)
            self.assertEqual(self.listings_count(), before)
            st, r, _ = self.call('POST', '/api/manage/input/import', dict(body, include=[3]), session=editor)
            self.assertEqual(st, 200, r)

        def test_needs_you_lists_waiting_listings_closing_soonest_first(self):
            s = self.make('amaroo')
            self.db('delete from altiora_listing_history')
            self.db('delete from altiora_listings')
            rec0, problems = M.opportunity({f: TA.opp_row().get(label, '') for f, label, _ in M.OPPORTUNITY_FIELDS}, 'csv', TA.DAY)
            today = datetime.datetime.now(UTC).date()

            def put(lid, days=None, rolling=False):
                r = copy.deepcopy(rec0)
                r['title'] = 'Synthetic ' + lid
                if days is None:
                    r['dates'] = dict(r['dates'], deadline=None, rolling=rolling)
                else:
                    r['dates'] = dict(r['dates'], deadline=dict(r['dates']['deadline'], date=(today + datetime.timedelta(days=days)).isoformat()))
                r = api.prepare(dict(r, id=lid), {'id': 'amaroo'}, False)
                self.app.store.put_listing(lid, r, 'member', 'account:amaroo', 'added')
            put('a-far', 40)
            put('b-none')
            put('c-soon', 3)
            put('d-closed', -3)
            put('e-year', rolling=True)
            put('f-mid', 10)
            j = self.call('GET', '/api/drafts', session=s)[1]
            self.assertEqual([x['id'] for x in j['waiting']], ['c-soon', 'f-mid', 'a-far', 'e-year', 'b-none', 'd-closed'])
            states = {x['id']: x['deadline_state'] for x in j['waiting']}
            self.assertEqual((states['c-soon'], states['f-mid'], states['a-far'], states['d-closed']), ('soon', 'soon', 'open', 'closed'))
            self.assertEqual(next(x for x in j['waiting'] if x['id'] == 'b-none')['deadline_text'], '')
