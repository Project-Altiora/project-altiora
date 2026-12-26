"""Correcting listings from a sheet, and imports pressed twice. Needs PostgreSQL (ALTIORA_TEST_DATABASE_URL). Every listing and
member here is synthetic, or a copy of a file in content/opportunities/."""
import base64
import copy
import datetime
import os
import threading
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from altiora import api
from altiora import importer as M
from tests.browser_kit import BrowserArea
from tests.helpers import REPO
from tests.test_members import _listing, _skip_inherited

DAY = datetime.date.today()


class Sheets:

    def setUp(self):
        super().setUp()
        for table in ('altiora_listing_history', 'altiora_listings', 'altiora_events', 'altiora_pending_members'):
            self.db('delete from ' + table)

    def put(self, lid, live=True, **kw):
        rec = _listing(lid, status='published' if live else 'review', **kw)
        rec['checks'] = dict(rec['checks'], human_checked_on=DAY.isoformat() if live else None, human_checked_by='kole' if live else None,
                             next_check_by=(DAY + datetime.timedelta(days=60)).isoformat())
        return self.app.store.put_listing(lid, rec, 'member', 'account:kole', 'added')

    def read(self, session, rows, kind='opportunities', filename='corrected.csv'):
        headers = list(dict.fromkeys(h for r in rows for h in r))
        st, j, _ = self.call('POST', '/api/manage/input/preview', {'kind': kind, 'filename': filename,
                                                                   'data': base64.b64encode(TA.csv_bytes(rows, headers)).decode()}, session=session)
        self.assertEqual(st, 200, j)
        return j

    def bring(self, session, j, include=None):
        include = [r['row'] for r in j['preview'] if r['ok']] if include is None else include
        body = dict({k: j[k] for k in ('kind', 'source', 'file_kind', 'headers', 'rows', 'notes', 'mapping')}, include=include,
                    seen={str(r['row']): r['update'] for r in j['preview'] if 'update' in r})
        return self.call('POST', '/api/manage/input/import', body, session=session)[:2]


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the sheet correction tests')
@_skip_inherited
class SheetCorrections(Sheets, TA.RoleLimits.__bases__[0]):

    def test_a_corrected_sheet_changes_only_what_it_says(self):
        admin = self.make('simon', 'admin')
        quotes = [{'fact': 'fact %d' % i, 'quote': 'Synthetic words %d' % i, 'url': 'https://example.org/%d' % i} for i in range(5)]
        before = self.put('sheet-one', evidence=quotes, interests=['reading'], editor_notes='Kept.')
        rebuilt, self.app.rebuild = [], lambda: rebuilt.append(1) or (True, 'Published.')
        j = self.read(admin, [{'Id': 'sheet-one', 'Title': 'A corrected title', 'Oldest age': '19', 'Summary': '', 'Evidence 2: exact words from the page': 'Better words'}])
        row = j['preview'][0]
        self.assertEqual((row['ok'], row['update'], row['problems']), (True, before['version'], []), row)
        self.assertEqual([(c['label'], c['old'], c['new']) for c in row['changes']],
                         [('Title', before['record']['title'], 'A corrected title'), ('Oldest age', '', '19'),
                          ('Evidence 2: exact words from the page', 'Synthetic words 1', 'Better words')])
        self.assertIn('comes off the site until a member verifies it', ' '.join(row['warnings']))
        self.assertNotIn('Possible copy', ' '.join(row['warnings']))
        st, r = self.bring(admin, j)
        self.assertEqual((st, r.get('corrected')), (200, ['sheet-one']), r)
        after = self.app.store.get_listing('sheet-one')
        want = copy.deepcopy(before['record'])
        want.update(title='A corrected title', status='review')
        want['audience']['age_max'] = 19
        want['evidence'][1]['quote'] = 'Better words'
        want['checks'].update(human_checked_on=None, human_checked_by=None)
        self.assertEqual(after['record'], want)
        self.assertEqual((after['status'], after['added_by'], after['origin'], after['version']), ('review', 'account:kole', 'member', 2))
        self.assertEqual(rebuilt, [1])
        self.assertEqual(self.app.store.listing_history('sheet-one')[0]['by'], 'account:simon')
        log = [e for e in self.app.store.events() if e['event'] == 'listing-updated']
        self.assertEqual((log[0]['by'], log[0]['changed']), ('account:simon', ['Title', 'Oldest age', 'Evidence 2: exact words from the page']))

    def test_a_sheet_of_every_listing_file_as_it_is_changes_nothing(self):
        admin = self.make('simon', 'admin')
        api.import_files(self.app)
        rows = []
        for x in self.app.store.listings():
            rows.append(dict({'Id': x['id']}, **{label: M.in_words(x['record'], k) for k, label, _ in M.OPPORTUNITY_FIELDS if k != 'id'}))
        self.assertEqual(len(rows), len([n for n in os.listdir(os.path.join(REPO, 'content', 'opportunities')) if n.endswith('.json') and n[0] != '_']))
        j = self.read(admin, rows)
        self.assertEqual([(r['id'], r['changes'], r['problems']) for r in j['preview'] if r['changes'] or r['problems']], [])
        self.assertFalse(any(r['ok'] for r in j['preview']))

    def test_only_an_admin_who_saw_the_changes_can_correct_and_a_newer_version_is_never_overwritten(self):
        admin, editor = self.make('simon', 'admin'), self.make('sophia', 'editor')
        self.put('sheet-two', live=False)
        row = {'Id': 'sheet-two', 'Title': 'Corrected'}
        got = self.read(editor, [row])['preview'][0]
        self.assertFalse(got['ok'])
        self.assertIn('Only an admin can correct a listing from a file', ' '.join(got['problems']))
        j = self.read(admin, [row, TA.opp_row(Title='A new one in the same file')])
        cur = self.app.store.get_listing('sheet-two')
        self.app.store.put_listing('sheet-two', dict(cur['record'], summary='Changed meanwhile.'), 'member', 'account:kole', 'edited')
        st, r = self.bring(admin, j)
        self.assertEqual(st, 409, r)
        self.assertIn('Nothing was imported', r['error'])
        self.assertEqual([x['id'] for x in self.app.store.listings()], ['sheet-two'])
        self.assertEqual(self.app.store.get_listing('sheet-two')['record']['summary'], 'Changed meanwhile.')

    def test_deadlines_holds_and_archived_listings(self):
        admin = self.make('simon', 'admin')
        for lid in ('on-hold', 'in-archive', 'all-year'):
            self.put(lid, live=False)
        cur = self.app.store.get_listing('on-hold')
        self.app.store.put_listing('on-hold', cur['record'], 'member', 'account:sophia', 'editor-hide', held='Wrong page.')
        cur = self.app.store.get_listing('in-archive')
        self.app.store.put_listing('in-archive', dict(cur['record'], status='archived'), 'member', 'account:sophia', 'editor-archive')
        date = (DAY + datetime.timedelta(days=40)).isoformat()
        j = self.read(admin, [{'Id': 'on-hold', 'Title': 'Corrected on hold'}, {'Id': 'in-archive', 'Title': 'No'},
                              {'Id': 'all-year', 'Deadline date': date, 'Time zone the provider states': 'Europe/London'}])
        held, archived, dated = j['preview']
        self.assertIn('stays off until an editor releases it', ' '.join(held['warnings']))
        self.assertIn('archived listing', ' '.join(archived['problems']))
        self.assertEqual([(c['label'], c['old'], c['new']) for c in dated['changes']][:2], [('Deadline', 'Open all year', 'A date'), ('Deadline date', '', date)])
        st, r = self.bring(admin, j)
        self.assertEqual((st, r.get('corrected')), (200, ['on-hold', 'all-year']), r)
        self.assertEqual(self.app.store.get_listing('on-hold')['held_by'], 'account:sophia')
        self.assertEqual(self.app.store.get_listing('all-year')['record']['dates']['deadline'], {'date': date, 'time': '23:59', 'tz': 'Europe/London'})

    def test_ids_are_made_unique_and_the_same_listing_is_not_brought_in_twice(self):
        admin = self.make('simon', 'admin')
        rows = [TA.opp_row(Title='Same title', **{'Where to apply': 'https://example.org/a%d' % i, 'The page you checked': 'https://example.org/a%d' % i}) for i in range(3)]
        j = self.read(admin, rows + [rows[0]])
        self.assertEqual([r['id'] for r in j['preview']][:3], ['same-title', 'same-title-2', 'same-title-3'])
        self.assertIn('already here', ' '.join(j['preview'][3]['problems']))
        st, r = self.bring(admin, j)
        self.assertEqual((st, r.get('ids')), (200, ['same-title', 'same-title-2', 'same-title-3']), r)
        st, r = self.bring(admin, j)
        self.assertEqual(st, 422, r)
        self.assertEqual(len(self.app.store.listings()), 3)
        file_id = self.read(admin, [TA.opp_row(Id='harvard-cs50x')])['preview'][0]
        self.assertIn('Bring the listing files in first', ' '.join(file_id['problems']))

    def test_pressing_import_twice_never_adds_a_member_twice(self):
        admin = self.make('simon', 'admin')
        names = ['Synthetic One', 'Synthetic Two', '\u6d4b\u8bd5\u4e00', '\u6d4b\u8bd5\u4e8c', 'Synthetic Twin', 'Synthetic Twin']
        j = self.read(admin, [{'Name': n, 'Programmes': ''} for n in names], kind='members', filename='people.csv')
        got = []
        both = [threading.Thread(target=lambda: got.append(self.bring(admin, j))) for _ in range(2)]
        for t in both:
            t.start()
        for t in both:
            t.join()
        self.assertEqual([st for st, _ in got], [200, 200], got)
        self.assertEqual(sorted(r['count'] for _, r in got), [0, 6])
        self.assertIn('not added again: Synthetic One', next(r['message'] for _, r in got if not r['count']))
        self.assertEqual(sorted(p['name'] for p in self.app.store.pending_members()), sorted(names))
        first = self.app.store.pending_members()[0]
        self.assertEqual(self.call('POST', '/api/manage/pending/%d/approve' % first['id'], {}, session=admin)[0], 200)
        self.assertEqual(self.bring(admin, j)[1]['count'], 0)
        self.assertTrue(all(r.get('again') for r in self.read(admin, [{'Name': 'Synthetic Two'}], kind='members', filename='people.csv')['preview']))


class SheetCorrectionsInTheBrowser(Sheets, BrowserArea):

    def test_an_admin_reads_each_change_and_ticks_it(self):
        admin, files = self.make('simon', 'admin'), {}
        for width in (390, 1440):
            self.put('correct-me-%d' % width, title='Correct me %d' % width)
            files[width] = base64.b64encode(TA.csv_bytes([{'Id': 'correct-me-%d' % width, 'Title': 'A corrected title %d' % width, 'Oldest age': '19'}])).decode()
        self.drive('input_updates.js', admin=admin, files=files)
        for width in (390, 1440):
            row = self.app.store.get_listing('correct-me-%d' % width)
            self.assertEqual((row['status'], row['record']['title']), ('review', 'A corrected title %d' % width))


if __name__ == '__main__':
    unittest.main()
