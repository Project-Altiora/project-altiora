"""Listings in the editors' queue: archive only after a confirmation that names the listing, see archived listings and
every earlier version, and bring one back to waiting, never straight to live. Verifying from the queue uses the
members' own verify address (tests/test_editor_queue_browser.py shows it in a browser). Needs PostgreSQL
(ALTIORA_TEST_DATABASE_URL). Every listing here is synthetic or a copy of a file in content/opportunities/."""
import datetime
import unittest

import tests.test_admin_area as TA
import tests.test_server as T
from tests.test_members import _listing, _skip_inherited
from altiora import api

YALE = 'yale-young-global-scholars-2027'
ARCHIVED_BY = 'account:simon'


def archive_as_before(store, lid, by=ARCHIVED_BY):
    """Archive exactly as the editors' queue did before this change (POST .../archive with the queue's reason), which is
    the state yale-young-global-scholars-2027 is in on the live site."""
    cur = store.get_listing(lid)
    store.put_listing(lid, dict(cur['record'], status='archived'), cur['origin'], by, 'editor-archive', note='Archived by an editor.')


@unittest.skipUnless(T.TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the editor listing tests')
@_skip_inherited
class EditorListings(TA.RoleLimits.__bases__[0]):

    def setUp(self):
        super().setUp()
        self.db('delete from altiora_listing_history')
        self.db('delete from altiora_listings')
        self.db('delete from altiora_events')
        self.tc.no_deadline_has_passed()
        api.import_files(self.app)

    def queue(self, session):
        st, j, _ = self.call('GET', '/api/editor/queue', session=session)
        self.assertEqual(st, 200, j)
        return j

    def history(self, session, lid):
        st, j, _ = self.call('GET', '/api/editor/listings/%s/history' % lid, session=session)
        self.assertEqual(st, 200, j)
        return j['history']

    def events(self, name, lid):
        return [e for e in self.app.store.events() if e['event'] == name and e.get('listing') == lid]

    # ---------------------------------------------------------------------------------------------- 2: archive
    def test_archive_needs_a_confirmation_that_names_the_listing(self):
        editor = self.make('sophia', 'editor')
        lid = 'harvard-cs50x'
        for body in ({}, {'reason': 'Archived by an editor.'}, {'confirm': True}, {'confirm': 'yes'}, {'confirm': YALE}):
            st, j, _ = self.call('POST', '/api/editor/listings/%s/archive' % lid, body, session=editor)
            self.assertEqual(st, 422, (body, j))
            self.assertEqual(self.app.store.get_listing(lid)['status'], 'review', body)
        self.assertEqual(self.events('listing-editor-archive', lid), [])
        st, j, _ = self.call('POST', '/api/editor/listings/%s/archive' % lid, {'confirm': lid}, session=editor)
        self.assertEqual(st, 200, j)
        self.assertEqual(self.app.store.get_listing(lid)['status'], 'archived')
        self.assertEqual([e['by'] for e in self.events('listing-editor-archive', lid)], ['account:sophia'])

    # ---------------------------------------------------------------------------------------------- 3: archived, versions
    def test_editors_see_archived_listings_newest_first_and_every_earlier_version(self):
        editor = self.make('sophia', 'editor')
        archive_as_before(self.app.store, 'harvard-cs50x')
        self.db("update altiora_listings set updated = now() - interval '1 hour' where id = 'harvard-cs50x'")
        archive_as_before(self.app.store, YALE)
        q = self.queue(editor)
        self.assertEqual([x['id'] for x in q['listings_archived']], [YALE, 'harvard-cs50x'])
        self.assertNotIn(YALE, [x['id'] for x in q['listings_waiting']])
        hist = self.history(editor, YALE)
        self.assertEqual([(h['version'], h['status'], h['action']) for h in hist], [(1, 'review', 'editor-archive')])
        self.assertEqual(hist[0]['record']['title'], 'Yale Young Global Scholars (YYGS)')
        st, j, _ = self.call('GET', '/api/editor/listings/no-such-listing/history', session=editor)
        self.assertEqual(st, 404, j)

    def test_waiting_listings_in_the_queue_carry_their_version_and_deadline_closing_soonest_first(self):
        editor = self.make('sophia', 'editor')
        waiting = self.queue(editor)['listings_waiting']
        self.assertEqual(sorted(x['id'] for x in waiting), sorted(x['id'] for x in self.app.store.listings(status='review')))
        for x in waiting:
            self.assertIsInstance(x['version'], int)
            self.assertIn(x['deadline_state'], ('open', 'soon', 'closed', 'upcoming', 'rolling', 'unconfirmed'), x['id'])
        st, j, _ = self.call('GET', '/api/drafts', session=editor)
        self.assertEqual([x['id'] for x in waiting], [x['id'] for x in j['waiting']])

    def test_restoring_any_version_brings_it_back_to_waiting_never_live(self):
        editor = self.make('sophia', 'editor')
        member = self.make('amaroo')
        rec = _listing('restore-listing', summary='The good version.')
        self.assertEqual(self.call('POST', '/api/listings', {'record': rec, 'verify': True, 'confirm': True}, session=member)[0], 200)
        st, j, _ = self.call('POST', '/api/listings/restore-listing', {'record': dict(rec, summary='A bad edit.'), 'version': 1,
                                                                       'verify': True, 'confirm': True}, session=member)
        self.assertEqual(st, 200, j)
        good = [h for h in self.history(editor, 'restore-listing') if h['record']['summary'] == 'The good version.'][0]
        self.assertEqual(good['status'], 'published')
        st, j, _ = self.call('POST', '/api/editor/listings/restore-listing/restore', {'history_id': good['id']}, session=editor)
        self.assertEqual(st, 200, j)
        got = self.app.store.get_listing('restore-listing')
        self.assertEqual((got['record']['summary'], got['status']), ('The good version.', 'review'))
        self.assertEqual((got['record']['checks']['human_checked_on'], got['record']['checks']['human_checked_by']), (None, None))
        self.assertIn('Version %d' % good['version'], got['note'])
        self.assertIn('restore-listing', [x['id'] for x in self.queue(editor)['listings_waiting']])
        st, j, _ = self.call('POST', '/api/listings/restore-listing/verify', {'confirm': True, 'version': got['version']}, session=member)
        self.assertEqual((st, j['listing']['status']), (200, 'published'), j)

    def test_a_restore_is_checked_by_the_same_rules_and_a_bad_request_changes_nothing(self):
        editor = self.make('sophia', 'editor')
        cur = self.app.store.get_listing('harvard-cs50x')
        self.app.store.put_listing('harvard-cs50x', cur['record'], 'file', 'test', 'test')
        broken = self.history(editor, 'harvard-cs50x')[0]
        self.db("update altiora_listing_history set record = jsonb_set(record, '{type}', '\"not-a-type\"') where id = %s", (broken['id'],))
        before = self.app.store.get_listing('harvard-cs50x')
        for body, code in (({'history_id': broken['id']}, 422), ({}, 422), ({'history_id': 'one'}, 422), ({'history_id': True}, 422),
                           ({'history_id': 999999}, 404)):
            st, j, _ = self.call('POST', '/api/editor/listings/harvard-cs50x/restore', body, session=editor)
            self.assertEqual(st, code, (body, j))
        self.assertEqual(self.app.store.get_listing('harvard-cs50x'), before)
        self.assertEqual(self.events('listing-editor-restore', 'harvard-cs50x'), [])

    # ---------------------------------------------------------------------------------------------- 4: the live listing
    def test_the_listing_archived_on_the_live_site_comes_back_to_waiting_from_the_queue(self):
        admin = self.make('simon', 'admin')
        member = self.make('amaroo')
        archive_as_before(self.app.store, YALE)
        archived = [x for x in self.queue(admin)['listings_archived'] if x['id'] == YALE]
        self.assertEqual(len(archived), 1)
        latest = self.history(admin, YALE)[0]
        st, j, _ = self.call('POST', '/api/editor/listings/%s/restore' % YALE, {'history_id': latest['id']}, session=admin)
        self.assertEqual(st, 200, j)
        got = self.app.store.get_listing(YALE)
        self.assertEqual((got['status'], got['record']['checks']['human_checked_on']), ('review', None))
        self.assertEqual(got['record']['title'], 'Yale Young Global Scholars (YYGS)')
        q = self.queue(admin)
        self.assertIn(YALE, [x['id'] for x in q['listings_waiting']])
        self.assertNotIn(YALE, [x['id'] for x in q['listings_archived']])
        restored = self.events('listing-editor-restore', YALE)
        self.assertEqual([(e['by'], e['status'], e['restored_version']) for e in restored], [('account:simon', 'review', latest['version'])])
        st, j, _ = self.call('POST', '/api/listings/%s/verify' % YALE, {'confirm': True, 'version': got['version']}, session=member)
        self.assertEqual((st, j['listing']['status'], j['listing']['verified_by']), (200, 'published', 'amaroo'), j)

    # ---------------------------------------------------------------------------------------------- 5: roles
    def test_only_editors_and_admins_with_two_step_see_archived_listings_and_versions_and_restore(self):
        member = self.make('amaroo')
        no_two_step = self.make('neer', 'editor', two_step=False)
        admin_no_two_step = self.make('kole', 'admin', two_step=False)
        editor = self.make('sophia', 'editor')
        admin = self.make('simon', 'admin')
        archive_as_before(self.app.store, YALE)
        hid = self.history(editor, YALE)[0]['id']
        before = self.app.store.get_listing(YALE)
        calls = [('GET', '/api/editor/queue', None), ('GET', '/api/editor/listings/%s/history' % YALE, None),
                 ('POST', '/api/editor/listings/%s/restore' % YALE, {'history_id': hid}),
                 ('POST', '/api/editor/listings/harvard-cs50x/archive', {'confirm': 'harvard-cs50x'})]
        for method, path, body in calls:
            self.assertEqual(self.call(method, path, body)[0], 401, path)
            st, j, _ = self.call(method, path, body, session=member)
            self.assertEqual(st, 403, (path, j))
            for s in (no_two_step, admin_no_two_step):
                st, j, _ = self.call(method, path, body, session=s)
                self.assertEqual((st, j.get('needs_two_step')), (403, True), path)
        self.assertEqual(self.app.store.get_listing(YALE), before)
        self.assertEqual(self.app.store.get_listing('harvard-cs50x')['status'], 'review')
        self.assertEqual(self.events('listing-editor-restore', YALE), [])
        for s in (member, no_two_step):
            self.assertEqual(self.call('GET', '/api/listings/%s' % YALE, session=s)[0], 404)
            self.assertNotIn(YALE, [x['id'] for x in self.call('GET', '/api/listings/queue', session=s)[1]['listings']])
            self.assertNotIn(YALE, [x['id'] for x in self.call('GET', '/api/drafts', session=s)[1]['waiting']])
            st, j, _ = self.call('POST', '/api/listings/%s/verify' % YALE, {'confirm': True, 'version': before['version']}, session=s)
            self.assertEqual(st, 409, j)
        self.assertEqual(self.call('GET', '/api/listings/%s' % YALE, session=editor)[0], 200)
        self.assertEqual(len(self.history(admin, YALE)), 1)
        st, j, _ = self.call('POST', '/api/editor/listings/%s/restore' % YALE, {'history_id': hid}, session=editor)
        self.assertEqual(st, 200, j)
        self.assertEqual([e['by'] for e in self.events('listing-editor-restore', YALE)], ['account:sophia'])

    def test_the_member_who_added_a_listing_still_sees_it_among_their_own_once_archived(self):
        editor = self.make('sophia', 'editor')
        member = self.make('amaroo')
        self.call('POST', '/api/listings', {'record': _listing('own-listing')}, session=member)
        self.assertEqual(self.call('POST', '/api/editor/listings/own-listing/archive', {'confirm': 'own-listing'}, session=editor)[0], 200)
        mine = self.call('GET', '/api/listings/mine', session=member)[1]['listings']
        self.assertEqual([(x['id'], x['status']) for x in mine], [('own-listing', 'archived')])
        self.assertEqual(self.call('GET', '/api/listings/own-listing', session=member)[0], 200)


if __name__ == '__main__':
    unittest.main()
