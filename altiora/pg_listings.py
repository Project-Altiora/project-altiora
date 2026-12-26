"""Opportunity listings kept in PostgreSQL, with every earlier version kept for restoring.

Part of PgStore (pgstore.py). The record is the same JSON as a file in content/opportunities/, checked by
records.validate_opportunity. status is the record's own status (review, published, archived); the
verification columns copy what records.py needs into columns that can be searched and swept daily.
"""
import datetime

from psycopg.types.json import Jsonb

from .shapes import OPPORTUNITY, typed
from .store import Taken as _Taken, iso
from .util import parse_date

LISTING_COLS = ('id, record, status, origin, added_by, verified_by, verified_on, next_check_by, note, version, created, updated, '
                'held_by, held_on, held_reason')
KEEP = object()


def usable(record):
    return typed(record, OPPORTUNITY, 'the listing')[0] or {}


def _listing(row):
    if not row:
        return None
    d = dict(zip([c.strip() for c in LISTING_COLS.split(',')], row))
    d['record'] = usable(d['record'])
    for k in ('created', 'updated', 'held_on'):
        d[k] = d[k] and iso(d[k].astimezone(datetime.timezone.utc).replace(microsecond=0))
    for k in ('verified_on', 'next_check_by'):
        d[k] = d[k].isoformat() if d[k] else None
    return d


class ListingsMixin:
    def listings(self, status=None, added_by=None):
        with self._conn() as c:
            return [_listing(r) for r in c.execute(
                'select %s from altiora_listings where (%%s::text is null or status = %%s) and '
                '(%%s::text is null or added_by = %%s) order by id' % LISTING_COLS,
                (status, status, added_by, added_by)).fetchall()]

    def listings_taken_down(self, added_by):
        with self._conn() as c:
            return [r[0] for r in c.execute(
                "select l.id from altiora_listings l join lateral (select action from altiora_listing_history h where h.listing_id = l.id "
                "order by h.id desc limit 1) last on true where l.added_by = %s and l.status = 'review' and l.held_by is null "
                "and last.action = 'hidden-by-check' order by l.id", (added_by,)).fetchall()]

    def get_listing(self, listing_id):
        with self._conn() as c:
            return _listing(c.execute('select %s from altiora_listings where id = %%s' % LISTING_COLS,
                                      (str(listing_id),)).fetchone())

    def put_listing(self, listing_id, record, origin, by, action, note='', create_only=False, expect_version=None, detail=None,
                    held=KEEP):
        """Save a listing. The status comes from the record. The version it replaces goes to the history.
        create_only refuses an id that exists; expect_version refuses a listing someone else changed meanwhile.
        detail adds to the audit log entry. held: a reason holds the listing off the site until it is released, None releases it.
        Returns the saved listing, or None when one of those refusals applies."""
        with self._conn() as c:
            with c.transaction():
                row = self._put_listing(c, listing_id, record, origin, by, action, note, create_only, expect_version, held)
        if row is None:
            return None
        self.log('listing-' + action, listing=listing_id, by=by, status=row['status'], **(detail or {}))
        return row

    def put_listings_together(self, items, origin, by, action):
        """Save several new listings in one transaction: every one, or none (None when an id is already taken)."""
        with self._conn() as c:
            with c.transaction():
                saved = []
                for lid, rec, note in items:
                    row = self._put_listing(c, lid, rec, origin, by, action, note, True, None)
                    if row is None:
                        raise _Taken(lid)
                    saved.append(row)
        for row in saved:
            self.log('listing-' + action, listing=row['id'], by=by, status=row['status'])
        return saved

    def import_listings(self, added, corrected, by):
        with self._conn() as c:
            with c.transaction():
                for lid, rec, note in added:
                    if self._put_listing(c, lid, rec, 'input', by, 'imported', note, True, None) is None:
                        raise _Taken(lid)
                for lid, rec, note, version, _ in corrected:
                    if self._put_listing(c, lid, rec, 'input', by, 'updated', note, False, version) is None:
                        raise _Taken(lid)
        for lid, _, _ in added:
            self.log('listing-imported', listing=lid, by=by, status='review')
        for lid, _, _, _, changed in corrected:
            self.log('listing-updated', listing=lid, by=by, status='review', changed=changed)

    def change_listings_together(self, items, by, action):
        with self._conn() as c:
            with c.transaction():
                saved = []
                for lid, rec, origin, note, version in items:
                    row = self._put_listing(c, lid, rec, origin, by, action, note, False, version)
                    if row is None:
                        raise _Taken(lid)
                    saved.append(row)
        for row in saved:
            self.log('listing-' + action, listing=row['id'], by=by, status=row['status'])
        return saved

    def taken_listing_ids(self):
        with self._conn() as c:
            return {r[0] for r in c.execute('select id from altiora_listings').fetchall()}

    @staticmethod
    def _put_listing(c, listing_id, record, origin, by, action, note='', create_only=False, expect_version=None, held=KEEP):
        record = dict(record, id=listing_id)
        record.pop('_file', None)
        checks = record.get('checks') or {}
        old = c.execute('select %s from altiora_listings where id = %%s for update' % LISTING_COLS,
                        (listing_id,)).fetchone()
        old = _listing(old)
        if old and (create_only or (expect_version is not None and old['version'] != expect_version)):
            return None
        if old:
            c.execute('insert into altiora_listing_history (listing_id, version, record, status, action, by) '
                      'values (%s, %s, %s, %s, %s, %s)',
                      (listing_id, old['version'], Jsonb(old['record']), old['status'], action, by))
        row = c.execute(
            'insert into altiora_listings (id, record, status, origin, added_by, verified_by, verified_on, next_check_by, note) '
            'values (%s, %s, %s, %s, %s, %s, %s, %s, %s) on conflict (id) do update set record = excluded.record, '
            'status = excluded.status, verified_by = excluded.verified_by, verified_on = excluded.verified_on, '
            'next_check_by = excluded.next_check_by, note = excluded.note, version = altiora_listings.version + 1, '
            'updated = now() returning ' + LISTING_COLS,
            (listing_id, Jsonb(record), record['status'], origin, by, checks.get('human_checked_by'),
             parse_date(checks.get('human_checked_on')), parse_date(checks.get('next_check_by')), note)).fetchone()
        if held is not KEEP:
            row = c.execute('update altiora_listings set held_by = %s, held_on = case when %s::text is null then null else now() end, '
                            'held_reason = %s where id = %s returning ' + LISTING_COLS,
                            (by if held is not None else None, held, held or '', listing_id)).fetchone()
        return _listing(row)

    def listing_history(self, listing_id):
        with self._conn() as c:
            first = c.execute('select added_by, created from altiora_listings where id = %s', (listing_id,)).fetchone() or ('', None)
            rows = c.execute('select id, version, record, status, action, by, at from altiora_listing_history '
                             'where listing_id = %s order by id', (listing_id,)).fetchall()
        when = lambda t: t and iso(t.astimezone(datetime.timezone.utc).replace(microsecond=0))
        out, made = [], first
        for i, v, r, s, a, b, t in rows:
            out.insert(0, {'id': i, 'version': v, 'record': r, 'status': s, 'action': a, 'by': b, 'at': when(t),
                           'made_by': made[0], 'made_at': when(made[1])})
            made = (b, t)
        return out

    def listing_version(self, listing_id, history_id):
        with self._conn() as c:
            row = c.execute('select version, record from altiora_listing_history where listing_id = %s and id = %s',
                            (listing_id, int(history_id))).fetchone()
        return {'version': row[0], 'record': row[1]} if row else None
