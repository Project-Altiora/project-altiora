"""The admin area's own tables in PostgreSQL: listing drafts, members waiting from an import, who appears on the Team
page and in which order, and a new card made together with its account. Part of PgStore (pgstore.py). Setup links are stored only as a fingerprint
(pg_accounts.py)."""
import collections
import datetime

from psycopg.types.json import Jsonb

from .store import Taken, fingerprint, iso
from .util import same_name

DRAFT_COLS = 'id, account_id, record, sections, created, updated'
PENDING_COLS = 'id, name, focus, source, status, member_id, added_by, created, decided_by, decided_on'


def _t(v):
    return iso(v.astimezone(datetime.timezone.utc).replace(microsecond=0)) if isinstance(v, datetime.datetime) else v


def _row(cols, row):
    if not row:
        return None
    return {k: _t(v) for k, v in zip([c.strip() for c in cols.split(',')], row)}


def places(c):
    return {mid: {'place': place, 'shown': shown} for mid, place, shown in
            c.execute('select member_id, place, shown from altiora_team_places').fetchall()}


class ManageMixin:
    def team_places(self):
        with self._conn() as c:
            return places(c)

    def save_team(self, shown, left_out, by):
        with self._conn() as c:
            with c.transaction():
                c.execute('lock table altiora_team_places in exclusive mode')
                c.execute('delete from altiora_team_places')
                for place, mid in enumerate(shown + left_out, 1):
                    c.execute('insert into altiora_team_places (member_id, place, shown) '
                              'select id, %s, %s from altiora_members where id = %s', (place, place <= len(shown), mid))
        self.log('team-arranged', shown=len(shown), left_out=len(left_out), by=by)

    def drafts(self, account_id):
        with self._conn() as c:
            return [_row(DRAFT_COLS, r) for r in c.execute(
                'select %s from altiora_listing_drafts where account_id = %%s order by updated desc' % DRAFT_COLS,
                (account_id,)).fetchall()]

    def get_draft(self, draft_id, account_id):
        with self._conn() as c:
            return _row(DRAFT_COLS, c.execute('select %s from altiora_listing_drafts where id = %%s and account_id = %%s'
                                              % DRAFT_COLS, (int(draft_id), account_id)).fetchone())

    def create_draft(self, account_id, record, sections=()):
        with self._conn() as c:
            row = c.execute('insert into altiora_listing_drafts (account_id, record, sections) values (%s, %s, %s) returning '
                            + DRAFT_COLS, (account_id, Jsonb(record), Jsonb(list(sections)))).fetchone()
        self.log('draft-started', account=account_id, id=row[0])
        return _row(DRAFT_COLS, row)

    def save_draft(self, draft_id, account_id, record, sections):
        with self._conn() as c:
            row = c.execute('update altiora_listing_drafts set record = %s, sections = %s, updated = now() '
                            'where id = %s and account_id = %s returning ' + DRAFT_COLS,
                            (Jsonb(record), Jsonb(list(sections)), int(draft_id), account_id)).fetchone()
        return _row(DRAFT_COLS, row)

    def delete_draft(self, draft_id, account_id):
        with self._conn() as c:
            n = c.execute('delete from altiora_listing_drafts where id = %s and account_id = %s',
                          (int(draft_id), account_id)).rowcount
        if n:
            self.log('draft-deleted', account=account_id, id=int(draft_id))
        return bool(n)

    def add_pending_members(self, rows, source, by):
        ids, again = [], []
        with self._conn() as c:
            with c.transaction():
                c.execute('lock table altiora_pending_members in share row exclusive mode')
                here = collections.Counter(same_name(r[0]) for r in c.execute(
                    "select name from altiora_pending_members where source = %s and status in ('waiting', 'approved')", (source[:120],)).fetchall())
                for name, focus in rows:
                    if here[same_name(name)] > 0:
                        here[same_name(name)] -= 1
                        again.append(name)
                        continue
                    ids.append(c.execute('insert into altiora_pending_members (name, focus, source, added_by) values (%s, %s, %s, %s) '
                                         'returning id', (name, Jsonb(focus), source[:120], by)).fetchone()[0])
        if ids:
            self.log('members-imported', count=len(ids), by=by)
        return ids, again

    def pending_members(self, status='waiting'):
        with self._conn() as c:
            return [_row(PENDING_COLS, r) for r in c.execute(
                'select %s from altiora_pending_members where (%%s::text is null or status = %%s) order by id' % PENDING_COLS,
                (status, status)).fetchall()]

    def get_pending_member(self, pid):
        with self._conn() as c:
            return _row(PENDING_COLS, c.execute('select %s from altiora_pending_members where id = %%s' % PENDING_COLS,
                                                (int(pid),)).fetchone())

    def edit_pending_member(self, pid, name, focus, by):
        with self._conn() as c:
            n = c.execute("update altiora_pending_members set name = %s, focus = %s where id = %s and status = 'waiting'",
                          (name, Jsonb(focus), int(pid))).rowcount
        if n:
            self.log('member-import-edited', id=int(pid), by=by)
        return bool(n)

    def reject_pending_member(self, pid, by):
        with self._conn() as c:
            n = c.execute("update altiora_pending_members set status = 'rejected', decided_by = %s, decided_on = now() "
                          "where id = %s and status = 'waiting'", (by, int(pid))).rowcount
        if n:
            self.log('member-import-rejected', id=int(pid), by=by)
        return bool(n)

    def create_card_account(self, member_id, record, role, token, days, by, pending_id=None):
        with self._conn() as c:
            with c.transaction():
                if pending_id is not None:
                    n = c.execute("update altiora_pending_members set status = 'approved', member_id = %s, decided_by = %s, "
                                  "decided_on = now() where id = %s and status = 'waiting'", (member_id, by, int(pending_id))).rowcount
                    if not n:
                        raise ValueError('already decided')
                if c.execute('select 1 from altiora_members where id = %s', (member_id,)).fetchone() or \
                        c.execute('select 1 from altiora_accounts where id = %s or member_id = %s', (member_id, member_id)).fetchone():
                    raise Taken(member_id)
                self._put_member(c, member_id, record, {}, by=by, action='card-added')
                c.execute('insert into altiora_accounts (id, member_id, role) values (%s, %s, %s)', (member_id, member_id, role))
                row = c.execute('insert into altiora_account_links (fingerprint, account_id, expires) '
                                'values (%s, %s, now() + make_interval(days => %s)) returning expires',
                                (fingerprint(token), member_id, int(days))).fetchone()
        self.log('card-added', member=member_id, by=by)
        self.log('account-created', account=member_id, role=role, by=by)
        self.log('setup-link-created', account=member_id, ref=fingerprint(token)[:10], by=by)
        return _t(row[0])
