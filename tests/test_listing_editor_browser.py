"""The listing editor, All listings and the members' reading view in a real browser, at 390 and 1440 pixels. Needs PostgreSQL
(ALTIORA_TEST_DATABASE_URL), Playwright and axe (ALTIORA_AXE). Every listing is synthetic or a copy of a file."""
import datetime
import json
import os
import unittest

import tests.test_admin_area as TA
from altiora import api
from tests.browser_kit import BrowserArea
from tests.helpers import load
from tests.test_members import _listing

DAY = datetime.date.today()


class ListingEditor(BrowserArea):

    def setUp(self):
        super().setUp()
        for table in ('altiora_listing_history', 'altiora_listings', 'altiora_events'):
            self.db('delete from ' + table)
        self.editor, self.member = self.make('sophia', 'editor'), self.make('victoria')
        self.other = self.make('kole')

    def put(self, lid, title, by='account:kole', live=True, **kw):
        rec = _listing(lid, title=title, status='published' if live else 'review', **kw)
        rec['checks'] = dict(rec['checks'], human_checked_on=DAY.isoformat() if live else None, human_checked_by='kole' if live else None,
                             next_check_by=kw.get('checks', {}).get('next_check_by') or (DAY + datetime.timedelta(days=60)).isoformat())
        self.app.store.put_listing(lid, rec, 'member', by, 'added')
        return rec

    def test_every_listing_file_survives_every_part_being_opened_and_saved(self):
        api.import_files(self.app)
        folder = self.tc.path('opportunities')
        files = {n[:-5]: load(os.path.join(folder, n)) for n in sorted(os.listdir(folder)) if n.endswith('.json') and not n.startswith('_')}
        self.assertEqual(max(len(r['evidence']) for r in files.values()), 8)
        self.drive('listing_editor.js', part='files', editor=self.editor, files=list(files), evidence={k: len(r['evidence']) for k, r in files.items()})
        for lid, record in files.items():
            saved = self.app.store.get_listing(lid)
            self.assertEqual(saved['version'], 2, lid)
            self.assertEqual(saved['record'].pop('editor_notes'), (record.pop('editor_notes') + ' Checked by the test.').strip(), lid)
            self.assertEqual(saved['record'], record, lid)

    def test_a_listing_is_changed_where_it_stands(self):
        for width in (390, 1440):
            rec = self.put('live-one-%d' % width, 'Live one %d' % width)
            self.put('flagged-one-%d' % width, 'Flagged one', live=False, summary='Win crypto in this giveaway.')
            self.drive('listing_editor.js', part='editing', width=width, editor=self.editor, apply=rec['apply_url'])
            saved = self.app.store.get_listing('live-one-%d' % width)
            self.assertEqual((saved['status'], saved['record']['title'], saved['record']['summary']),
                             ('published', 'A new title from the editor %d' % width, 'Changed in another window.'))
            self.assertEqual(self.app.store.get_listing('flagged-one-%d' % width)['status'], 'published')

    def test_every_listing_in_one_list(self):
        past = {'opens': None, 'deadline': {'date': (DAY - datetime.timedelta(days=5)).isoformat(), 'time': '23:59', 'tz': 'UTC'}, 'rolling': False,
                'starts': None, 'ends': None, 'notes': ''}
        for width in (390, 1440):
            self.put('hide-me-%d' % width, 'Hide me %d' % width)
            self.put('waiting-%d' % width, 'Waiting %d' % width, live=False)
            for n in 'ab':
                self.put('closed-%s-%d' % (n, width), 'Closed %s' % n, live=False, dates=past)
            self.drive('listing_editor.js', part='all', width=width, editor=self.editor)
            self.assertEqual([self.app.store.get_listing('closed-%s-%d' % (n, width))['status'] for n in 'ab'], ['archived'] * 2)
            row = self.app.store.get_listing('hide-me-%d' % width)
            self.assertEqual((row['status'], row['held_by']), ('review', None))

    def test_members_read_before_they_verify_and_never_lose_what_they_typed(self):
        quotes = [{'fact': 'fact %d' % i, 'quote': 'Synthetic words %d' % i, 'url': 'https://example.org/%d' % i} for i in range(6)]
        past = {'opens': None, 'deadline': {'date': (DAY - datetime.timedelta(days=5)).isoformat(), 'time': '23:59', 'tz': 'UTC'}, 'rolling': False,
                'starts': None, 'ends': None, 'notes': ''}
        self.put('someone-elses', 'Someone else\u2019s')
        for width in (390, 1440):
            self.member = self.make('victoria')
            self.put('to-read-%d' % width, 'To read %d' % width, live=False, evidence=quotes)
            self.put('mine-%d' % width, 'Mine %d' % width, by='account:victoria', live=False)
            self.put('closed-mine-%d' % width, 'Closed, mine', by='account:victoria', live=False, dates=past)
            self.put('due-%d' % width, 'Check due %d' % width, checks=dict(_listing('x')['checks'], next_check_by=(DAY + datetime.timedelta(days=4)).isoformat()))
            self.drive('listing_editor.js', part='member', width=width, member=self.member, memberId='victoria', password=TA.PASSWORD, quotes=len(quotes))
            self.assertEqual(self.app.store.get_listing('to-read-%d' % width)['status'], 'published')
            self.assertEqual(self.app.store.get_listing('due-%d' % width)['next_check_by'], (DAY + datetime.timedelta(days=90)).isoformat())
            self.assertEqual(self.app.store.get_listing('mine-%d' % width)['record']['commitment'], 'Typed before the session ended')


if __name__ == '__main__':
    unittest.main()
