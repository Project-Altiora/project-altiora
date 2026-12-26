"""The rules for editing, hiding and publishing listings. Needs PostgreSQL (ALTIORA_TEST_DATABASE_URL). Every listing here
is synthetic or a copy of a file in content/opportunities/."""
import datetime
import json
import os
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from altiora import api
from altiora import safety as S
from altiora.util import dump_json as dump
from tests.helpers import load
from tests.test_members import _listing, _skip_inherited

FLAGGED = 'Win crypto in this giveaway.'


def dated(day):
    return {'opens': None, 'deadline': {'date': day.isoformat(), 'time': '23:59', 'tz': 'UTC'}, 'rolling': False, 'starts': None, 'ends': None, 'notes': ''}


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the listing rules tests')
@_skip_inherited
class ListingRules(TA.RoleLimits.__bases__[0]):

    def setUp(self):
        super().setUp()
        for table in ('altiora_listing_history', 'altiora_listings', 'altiora_events'):
            self.db('delete from ' + table)

    def add(self, session, lid, live=True, **kw):
        body = {'record': _listing(lid, **kw)}
        if live:
            body.update(verify=True, confirm=True)
        st, j, _ = self.call('POST', '/api/listings', body, session=session)
        self.assertEqual(st, 200, j)
        return j['listing']

    def row(self, lid):
        return self.app.store.get_listing(lid)

    def act(self, session, lid, act, **body):
        return self.call('POST', '/api/editor/listings/%s/%s' % (lid, act), body, session=session)[:2]

    def verify(self, session, lid, **body):
        return self.call('POST', '/api/listings/%s/verify' % lid, dict({'confirm': True, 'version': self.row(lid)['version']}, **body), session=session)[:2]

    def edit(self, session, lid, record=None, **body):
        cur = self.row(lid)
        return self.call('POST', '/api/listings/' + lid, dict({'record': record or cur['record'], 'version': cur['version']}, **body), session=session)[:2]

    def test_a_listing_an_editor_hid_stays_off_until_an_editor_releases_it(self):
        author, other, editor = self.make('victoria'), self.make('kole'), self.make('sophia', 'editor')
        self.add(author, 'hidden-one')
        st, j = self.act(editor, 'hidden-one', 'hide', reason='The page changed.')
        self.assertEqual(st, 200, j)
        row = self.row('hidden-one')
        self.assertEqual((row['status'], row['held_by'], row['held_reason']), ('review', 'account:sophia', 'The page changed.'))
        for who in (author, other, editor):
            st, j = self.verify(who, 'hidden-one')
            self.assertEqual(st, 409, j)
            self.assertIn('releases', j['error'])
        self.assertNotIn('hidden-one', [x['id'] for x in self.call('GET', '/api/listings/queue', session=other)[1]['listings']])
        st, j = self.edit(author, 'hidden-one', dict(row['record'], summary='Put right by its author.'), verify=True, confirm=True)
        self.assertEqual((st, j['listing']['status'], j['listing']['held_by']), (200, 'review', 'account:sophia'), j)
        self.assertIn('until an editor releases it', j['message'])
        self.assertEqual(self.act(author, 'hidden-one', 'release')[0], 403)
        self.assertEqual(self.act(editor, 'hidden-one', 'archive', confirm='hidden-one')[0], 200)
        history = self.app.store.listing_history('hidden-one')
        self.assertEqual(self.act(editor, 'hidden-one', 'restore', history_id=history[0]['id'])[0], 200)
        self.assertEqual(self.verify(author, 'hidden-one')[0], 409)
        st, j = self.act(editor, 'hidden-one', 'release')
        self.assertEqual(st, 200, j)
        self.assertEqual((self.row('hidden-one')['status'], self.row('hidden-one')['held_by']), ('review', None))
        self.assertEqual(self.act(editor, 'hidden-one', 'release')[0], 409)
        st, j = self.verify(author, 'hidden-one')
        self.assertEqual((st, j['listing']['status']), (200, 'published'), j)
        self.assertEqual([e['by'] for e in self.app.store.events() if e['event'] == 'listing-editor-release'], ['account:sophia'])

    def test_only_an_editor_with_two_step_on_edits_what_someone_else_added(self):
        author, half = self.make('victoria'), self.make('ney', 'editor', two_step=False)
        self.add(author, 'not-yours')
        api.import_files(self.app)
        for lid in ('not-yours', 'harvard-cs50x'):
            st, j = self.edit(half, lid, dict(self.row(lid)['record'], summary='Changed without two-step.'))
            self.assertEqual((st, j.get('needs_two_step')), (403, True), j)
        full = self.make('ney', 'editor')
        for lid in ('not-yours', 'harvard-cs50x'):
            st, j = self.edit(full, lid, dict(self.row(lid)['record'], summary='Changed with two-step.'))
            self.assertEqual((st, self.row(lid)['record']['summary']), (200, 'Changed with two-step.'), j)

    def test_editor_notes_reach_only_editors_and_the_author(self):
        author, other, editor = self.make('victoria'), self.make('kole'), self.make('sophia', 'editor')
        self.add(author, 'with-notes', live=False, editor_notes='Only for editors.')
        for who, session, sees in (('other', other, False), ('author', author, True), ('editor', editor, True)):
            got = {'read': self.call('GET', '/api/listings/with-notes', session=session)[1]['listing'],
                   'page': self.call('GET', '/api/listings/with-notes/page', session=session)[1]['listing'], 'verified': self.verify(session, 'with-notes')[1]['listing']}
            self.assertEqual({k: x['record'].get('editor_notes') == 'Only for editors.' for k, x in got.items()}, dict.fromkeys(got, sees), who)
            self.assertEqual(got['verified']['status'], 'published')

    def test_two_editors_at_once_get_the_reload_message(self):
        author, editor = self.make('victoria'), self.make('sophia', 'editor')
        first = self.add(author, 'busy-one')
        st, j = self.edit(author, 'busy-one', dict(first['record'], summary='A newer edit.'), verify=True, confirm=True)
        self.assertEqual(st, 200, j)
        history = self.app.store.listing_history('busy-one')
        for act, body in (('hide', {}), ('archive', {'confirm': 'busy-one'}), ('restore', {'history_id': history[0]['id']}), ('release', {})):
            st, j = self.act(editor, 'busy-one', act, version=first['version'], **body)
            self.assertEqual((st, 'Reload' in j['error']), (409, True), (act, j))
        self.assertEqual((self.row('busy-one')['status'], self.row('busy-one')['record']['summary']), ('published', 'A newer edit.'))

    def test_an_editor_publishes_past_the_flags_they_read_and_the_log_keeps_them(self):
        author, editor = self.make('victoria'), self.make('sophia', 'editor')
        self.add(author, 'flagged-one', summary=FLAGGED)
        flags = self.call('GET', '/api/listings/flagged-one/page', session=editor)[1]['flags']
        self.assertTrue(flags)
        st, j = self.verify(author, 'flagged-one', accept_flags=flags)
        self.assertEqual((st, j['listing']['status']), (200, 'review'), j)
        st, j = self.verify(editor, 'flagged-one', accept_flags=['something else'])
        self.assertEqual((st, j['listing']['status']), (200, 'review'), j)
        st, j = self.verify(editor, 'flagged-one', accept_flags=flags)
        self.assertEqual((st, j['listing']['status']), (200, 'published'), j)
        logged = [e for e in self.app.store.events() if e.get('flags_accepted')]
        self.assertEqual([(e['listing'], e['by'], e['flags_accepted']) for e in logged], [('flagged-one', 'account:sophia', S.for_log(flags))])

    def test_a_verify_sets_the_next_check_to_ninety_days_or_the_deadline(self):
        author = self.make('victoria')
        day = datetime.date.today()
        plus = lambda n: day + datetime.timedelta(days=n)
        soon = dict(_listing('x')['checks'], next_check_by=plus(3).isoformat())
        for lid, dates, expected in (('open-ended', None, plus(90)), ('closes-soon', dated(plus(20)), plus(20)), ('closes-later', dated(plus(200)), plus(90))):
            row = self.add(author, lid, checks=soon, **({'dates': dates} if dates else {}))
            self.assertEqual(row['next_check_by'], expected.isoformat(), lid)
            self.db('update altiora_listings set next_check_by = %s, record = jsonb_set(record, %s, %s) where id = %s',
                    (plus(2), ['checks', 'next_check_by'], json.dumps(plus(2).isoformat()), lid))
            st, j = self.verify(author, lid)
            self.assertEqual((st, j['listing']['status'], j['listing']['next_check_by']), (200, 'published', expected.isoformat()), j)

    def test_closed_listings_are_archived_together_or_not_at_all(self):
        author, editor = self.make('victoria'), self.make('sophia', 'editor')
        past = dated(datetime.date.today() - datetime.timedelta(days=9))
        closed = [self.add(author, 'closed-%d' % i, live=False, dates=past) for i in range(3)]
        still = self.add(author, 'still-open')
        pick = lambda rows: [{'id': r['id'], 'version': r['version']} for r in rows]
        send = lambda session, rows, n=None: self.call('POST', '/api/editor/listings/archive-closed',
                                                       {'listings': rows, 'confirm': len(rows) if n is None else n}, session=session)[:2]
        self.assertEqual(send(author, pick(closed))[0], 403)
        self.assertEqual(send(editor, pick(closed), 2)[0], 422)
        for rows in (pick(closed + [still]), [dict(pick(closed)[0], version=9)] + pick(closed)[1:], []):
            self.assertIn(send(editor, rows)[0], (409, 422))
            self.assertEqual([self.row(r['id'])['status'] for r in closed], ['review'] * 3)
        st, j = send(editor, pick(closed))
        self.assertEqual((st, j['count']), (200, 3), j)
        self.assertEqual([self.row(r['id'])['status'] for r in closed], ['archived'] * 3)
        self.assertEqual(self.row('still-open')['status'], 'published')

    def test_bringing_the_files_in_checks_every_one_and_is_all_or_nothing(self):
        admin = self.make('sophia', 'admin')
        path = self.tc.path('opportunities', 'harvard-cs50x.json')
        good = load(path)
        evidence = [dict(good['evidence'][0], url='javascript:alert(1)')] + good['evidence'][1:]
        try:
            for spoiled, words in ((dict(good, evidence=evidence), 'https'), (dict(good, interests=[1]), 'interests'), (dict(good, id='other-name'), 'file name')):
                dump(path, spoiled)
                st, j, _ = self.call('POST', '/api/manage/listings/import-files', {}, session=admin)
                self.assertEqual(st, 422, j)
                self.assertTrue(any('harvard-cs50x.json' in p and words in p for p in j['problems']), j)
                self.assertEqual(self.db('select count(*) from altiora_listings')[0][0], 0)
        finally:
            dump(path, good)
        st, j, _ = self.call('POST', '/api/manage/listings/import-files', {}, session=admin)
        self.assertEqual((st, 'harvard-cs50x' in j['imported']), (200, True), j)
        st, j, _ = self.call('POST', '/api/manage/listings/import-files', {}, session=admin)
        self.assertEqual((st, j['imported']), (200, []), j)

    def test_ids_are_made_unique_without_asking(self):
        author = self.make('victoria')
        nameless = {k: v for k, v in _listing('x', title='Synthetic Summer Lab').items() if k != 'id'}
        got = [self.call('POST', '/api/listings', {'record': dict(nameless)}, session=author)[1]['listing']['id'] for _ in range(3)]
        self.assertEqual(got, ['synthetic-summer-lab', 'synthetic-summer-lab-2', 'synthetic-summer-lab-3'])
        st, j, _ = self.call('POST', '/api/listings', {'record': dict(nameless, title='Harvard CS50x')}, session=author)
        self.assertEqual((st, j['listing']['id']), (200, 'harvard-cs50x-2'), 'a listing file already has this id')
        st, j, _ = self.call('POST', '/api/listings', {'record': dict(nameless, id='broken-line\n')}, session=author)
        self.assertEqual((st, j['listing']['id']), (200, 'synthetic-summer-lab-4'), j)
        st, j, _ = self.call('POST', '/api/listings', {'record': dict(nameless, title='منحة صيفية')}, session=author)
        self.assertEqual(st, 200, j)
        self.assertRegex(j['listing']['id'], r'^[a-z0-9]+(-[a-z0-9]+)*$')
        for title, expected in (('Mine', 'mine-2'), ('منحة صيفية ثانية', None)):
            d = self.call('POST', '/api/drafts', {'address': nameless['source_url']}, session=author)[1]['draft']
            record = {k: v for k, v in dict(nameless, title=title).items() if k not in ('status', 'checks')}
            self.call('POST', '/api/drafts/%d' % d['id'], {'record': record}, session=author)
            st, j, _ = self.call('POST', '/api/drafts/%d/submit' % d['id'], {}, session=author)
            self.assertEqual(st, 200, j)
            self.assertEqual(j['listing']['record']['title'], title)
            self.assertIn(expected, (None, j['listing']['id']))

    def test_saving_a_live_listing_unchanged_leaves_it_live(self):
        author, editor = self.make('victoria'), self.make('sophia', 'editor')
        self.add(author, 'steady-one')
        before = self.row('steady-one')
        st, j = self.edit(editor, 'steady-one')
        self.assertEqual((st, j.get('unchanged')), (200, True), j)
        self.assertEqual(self.row('steady-one'), before)

    def test_versions_say_who_wrote_each_one(self):
        author, editor = self.make('victoria'), self.make('sophia', 'editor')
        self.add(author, 'two-hands', summary='Written by the author.')
        self.edit(editor, 'two-hands', dict(self.row('two-hands')['record'], summary='Written by the editor.'))
        self.act(editor, 'two-hands', 'hide')
        st, j, _ = self.call('GET', '/api/editor/listings/two-hands/history', session=editor)
        self.assertEqual([(x['record']['summary'], x['made_by']) for x in j['history']],
                         [('Written by the editor.', 'account:sophia'), ('Written by the author.', 'account:victoria')])


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the listing rules tests')
class HoldsFromBefore(unittest.TestCase):

    def test_listings_hidden_before_this_change_are_held_and_others_are_not(self):
        import psycopg
        from altiora import pgschema, pgstore
        name = T.new_schema()
        try:
            opts = '-c search_path=%s' % name
            with psycopg.connect(T.TEST_DB, autocommit=True, options=opts) as c:
                c.execute('create table altiora_schema_version (version integer primary key, applied timestamptz not null default now())')
                for v, sql in pgstore.MIGRATIONS + [m for m in pgschema.MIGRATIONS if m[0] <= 6]:
                    c.execute(sql)
                    c.execute('insert into altiora_schema_version (version) values (%s)', (v,))
                rows = {'hidden': ('review', [('published', 'editor-hide')]),
                        'hidden-then-edited': ('review', [('published', 'editor-hide'), ('review', 'edited')]),
                        'hidden-then-live': ('published', [('published', 'editor-hide'), ('review', 'verified')]),
                        'live-then-swept': ('review', [('published', 'editor-hide'), ('review', 'verified'), ('published', 'hidden-by-check')]),
                        'hidden-then-restored': ('review', [('published', 'editor-hide'), ('review', 'editor-restore')]),
                        'only-waiting': ('review', [])}
                for lid, (status, history) in rows.items():
                    c.execute("insert into altiora_listings (id, record, status, origin, note) values (%s, '{}', %s, 'member', 'A note.')", (lid, status))
                    for i, (old, action) in enumerate(history):
                        c.execute("insert into altiora_listing_history (listing_id, version, record, status, action, by) values (%s, %s, '{}', %s, %s, 'account:sophia')",
                                  (lid, i + 1, old, action))
            st = pgstore.PgStore(T.TEST_DB, name)
            held = {r['id']: r['held_by'] for r in st.listings() if r['held_by']}
            self.assertEqual(held, {'hidden': 'account:sophia', 'hidden-then-edited': 'account:sophia'})
            self.assertEqual({r['status'] for r in st.listings() if r['held_by']}, {'review'})
        finally:
            T.drop_schema(name)


if __name__ == '__main__':
    unittest.main()
