"""Problems found in the 18 December 2026 audit, each proven fixed: approvals, link counting, the rebuild
snapshot and schema updates. The review-flow tests run with the folder store and, when a test database is
given, with PostgreSQL too."""
import os
import threading
import unittest

from tests.helpers import load
from tests.test_server import TEST_DB, Server, drop_schema, new_schema


class Integrity(Server):

    def send(self, name, statement):
        token, h = self.shared()
        b = self.profile_body(name)
        b['values']['statement'] = statement
        st, j, _ = self.req('POST', '/api/forms/member-profile', b, headers=h)
        self.assertEqual(st, 200, j)
        return [s for s in self.waiting(name) if s['values']['statement'] == statement][0]['id']

    def test_an_answer_already_approved_cannot_be_approved_again(self):
        old = self.send('Integrity One', 'The first statement, long enough to pass.')
        st, j, _ = self.decide(old, member_id='new')
        self.assertEqual(st, 200, j)
        mid = self.app.store.get(old)['member_id']
        new = self.send('Integrity One', 'The second statement, long enough to pass.')
        st, j, _ = self.decide(new, member_id=mid, replace_live=True)
        self.assertEqual(st, 200, j)
        st, j, _ = self.decide(old)
        self.assertEqual(st, 409, j)
        self.assertIn('already decided', j['message'])
        self.assertEqual(self.app.store.get_member(mid)['statement'], 'The second statement, long enough to pass.')

    def test_a_rejected_answer_cannot_be_approved_later(self):
        sid = self.send('Integrity Two', 'A statement that will be marked not published.')
        self.assertEqual(self.decide(sid, 'reject')[0], 200)
        st, j, _ = self.decide(sid, member_id='new')
        self.assertEqual(st, 409, j)

    def test_an_approved_answer_cannot_be_marked_as_not_published(self):
        sid = self.send('Integrity Three', 'A statement that goes on the site first.')
        self.assertEqual(self.decide(sid, member_id='new')[0], 200)
        st, j, _ = self.decide(sid, 'reject')
        self.assertEqual((st, 'already decided' in j['message']), (409, True), j)
        self.assertEqual(self.app.store.get(sid)['status'], 'approved')

    def test_two_new_members_with_the_same_name_get_two_cards(self):
        a = self.send('Same Name Twin', 'The first twin statement, long enough.')
        b = self.send('Same Name Twin', 'The second twin statement, long enough.')
        codes = []
        threads = [threading.Thread(target=lambda s=s: codes.append(self.decide(s, member_id='new')[0])) for s in (a, b)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(sorted(codes), [200, 200])
        ids = {self.app.store.get(a)['member_id'], self.app.store.get(b)['member_id']}
        self.assertEqual(len(ids), 2, ids)
        statements = {self.app.store.get_member(i)['statement'] for i in ids}
        self.assertEqual(statements, {'The first twin statement, long enough.', 'The second twin statement, long enough.'})

    def test_a_link_can_never_be_used_more_than_its_limit(self):
        token, _ = self.app.store.create_invite('member-profile', None, days=1, max_uses=3)
        got = []
        threads = [threading.Thread(target=lambda: got.append(self.app.store.claim_invite(token, 'member-profile')))
                   for _ in range(12)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(sum(1 for rec, why in got if rec), 3)
        self.assertEqual({why for rec, why in got if not rec}, {'used'})
        ref = [i for i in self.app.store.list_invites() if i['max_uses'] == 3][-1]
        self.assertEqual(ref['uses'], 3)

    def test_a_used_up_link_refuses_the_answer_and_keeps_nothing(self):
        token, _ = self.app.store.create_invite('member-profile', None, days=1, max_uses=1)
        h = {'Authorization': 'Bearer ' + token}
        b = self.profile_body('Integrity Three')
        self.assertEqual(self.req('POST', '/api/forms/member-profile', b, headers=h)[0], 200)
        n = len(self.app.store.submissions())
        st, j, _ = self.req('POST', '/api/forms/member-profile', self.profile_body('Integrity Three'), headers=h)
        self.assertEqual((st, j['reason']), (403, 'used'))
        self.assertEqual(len(self.app.store.submissions()), n)

    def test_approving_keeps_fields_the_answer_does_not_carry(self):
        sid = self.send('Integrity Four', 'A statement for a member with activities.')
        self.assertEqual(self.decide(sid, member_id='new')[0], 200)
        mid = self.app.store.get(sid)['member_id']
        rec = dict(self.app.store.get_member(mid), activities=['Robotics club'])
        self.app.store.put_member(mid, rec, {})
        sid2 = self.send('Integrity Four', 'An updated statement from the shared link.')
        self.assertEqual(self.decide(sid2, member_id=mid, replace_live=True)[0], 200)
        m = self.app.store.get_member(mid)
        self.assertEqual((m['statement'], m['activities']), ('An updated statement from the shared link.', ['Robotics club']))


# run only this file's tests here, not the server tests this class inherits its setup from
for _name in dir(Server):
    if _name.startswith('test_') and _name not in Integrity.__dict__:
        setattr(Integrity, _name, None)


@unittest.skipUnless(TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the server tests against PostgreSQL')
class IntegrityOnDatabase(Integrity):
    backend = 'database'

    def test_approval_is_one_transaction(self):
        from altiora.store import Conflict
        sid = self.send('Integrity Five', 'A statement for the transaction test.')
        self.app.store.set_status(sid, 'rejected', by='test')
        with self.assertRaises(Conflict):
            self.app.store.approve_member(sid, 'integrity-five', {'id': 'integrity-five', 'name': 'X', 'status': 'published'}, {}, 'test')
        self.assertIsNone(self.app.store.get_member('integrity-five'))

    def test_every_replaced_profile_is_kept_in_history(self):
        import psycopg
        sid = self.send('Integrity Six', 'The first statement kept in history.')
        self.decide(sid, member_id='new')
        mid = self.app.store.get(sid)['member_id']
        sid2 = self.send('Integrity Six', 'The second statement replacing the first.')
        self.decide(sid2, member_id=mid, replace_live=True)
        with psycopg.connect(TEST_DB, autocommit=True, options='-c search_path=%s' % self.schema) as c:
            rows = c.execute('select record from altiora_member_history where member_id = %s order by id', (mid,)).fetchall()
        self.assertEqual([r[0]['statement'] for r in rows], ['The first statement kept in history.'])

    def test_the_rebuild_reads_one_snapshot(self):
        """A profile approved while the rebuild is reading is built whole (the old version with its picture),
        never a new record whose picture the rebuild did not read."""
        sid = self.send('Integrity Seven', 'A statement for the snapshot test.')
        self.decide(sid, member_id='new')
        mid = self.app.store.get(sid)['member_id']
        store = self.app.store
        other = type(store)(TEST_DB, schema=self.schema)
        real_conn = store._conn

        class Wrapped:
            def __init__(self, c):
                self.c, self.fired = c, False

            def __enter__(self):
                self.c.__enter__()
                return self

            def __exit__(self, *a):
                return self.c.__exit__(*a)

            def transaction(self):
                return self.c.transaction()

            def execute(self, sql, *a):
                r = self.c.execute(sql, *a)
                if 'from altiora_member_media' in sql and not self.fired:
                    self.fired = True
                    from tests.helpers import fixture
                    other.put_member(mid, dict(store.get_member(mid), statement='Changed during the rebuild.'),
                                     {'photo': ('%s-full-changed.webp' % mid, 'webp', fixture('avatar-512-exif.webp')),
                                      'photo_small': ('%s-small-changed.webp' % mid, 'webp', fixture('avatar-128-exif.webp'))})
                    r = r.fetchall()
                    return _Rows(r)
                return r

        class _Rows:
            def __init__(self, rows):
                self.rows = rows

            def fetchall(self):
                return self.rows

        store._conn = lambda: Wrapped(real_conn())
        try:
            folder, cleanup = store.materialize(self.tc.content)
        finally:
            store._conn = real_conn
        try:
            rec = load(os.path.join(folder, 'members', mid + '.json'))
            self.assertEqual(rec['statement'], 'A statement for the snapshot test.')
            self.assertTrue(rec.get('photo') and os.path.exists(rec['photo']), rec)
        finally:
            cleanup()


@unittest.skipUnless(TEST_DB, 'set ALTIORA_TEST_DATABASE_URL to run the database tests')
class SchemaUpdates(unittest.TestCase):

    def test_a_database_made_by_the_old_version_is_brought_up_to_date_and_keeps_its_data(self):
        import psycopg
        from altiora.pgstore import SCHEMA, PgStore
        from altiora import pgschema
        schema = new_schema()
        try:
            with psycopg.connect(TEST_DB, autocommit=True, options='-c search_path=%s' % schema) as c:
                c.execute(SCHEMA)
                c.execute("insert into altiora_settings values ('server-secret', 'kept-secret')")
                c.execute("""insert into altiora_members (id, record) values ('ney', '{"id": "ney", "name": "Ney", "status": "published"}')""")
            store = PgStore(TEST_DB, schema=schema)
            self.assertEqual(store.schema_version(), max(v for v, _ in pgschema.MIGRATIONS))
            self.assertEqual(store.secret, b'kept-secret')
            self.assertEqual(store.get_member('ney')['name'], 'Ney')
            PgStore(TEST_DB, schema=schema)          # a second start changes nothing and does not fail
            with psycopg.connect(TEST_DB, autocommit=True, options='-c search_path=%s' % schema) as c:
                versions = [r[0] for r in c.execute('select version from altiora_schema_version order by version')]
            self.assertEqual(versions, [1] + [v for v, _ in pgschema.MIGRATIONS])
        finally:
            drop_schema(schema)

    def test_two_servers_starting_together_update_the_tables_once(self):
        from altiora.pgstore import PgStore
        schema = new_schema()
        errors = []
        try:
            def start():
                try:
                    PgStore(TEST_DB, schema=schema)
                except Exception as e:
                    errors.append(e)
            ts = [threading.Thread(target=start) for _ in range(4)]
            for t in ts:
                t.start()
            for t in ts:
                t.join()
            self.assertEqual(errors, [])
        finally:
            drop_schema(schema)


del Server
