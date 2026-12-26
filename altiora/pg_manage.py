"""The admin area's own tables in PostgreSQL: listing drafts, members waiting from an import, who appears on the Team
page, in which order and as what (founder, Executive, Head), and a new card made together with its account. Part of PgStore (pgstore.py). Setup links are stored only as a fingerprint
(pg_accounts.py)."""
import collections
import datetime
import hashlib
import json

from psycopg.types.json import Jsonb

from .store import Conflict, Taken, iso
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


def team_roles(c):
    out = {}
    for mid, role in c.execute('select member_id, role from altiora_team_roles order by member_id, role').fetchall():
        out.setdefault(mid, []).append(role)
    return out


def team_mark(placed, roles):
    rows = [[mid, p['place'], p['shown']] for mid, p in sorted(placed.items())] + [[mid, role] for mid in sorted(roles) for role in sorted(roles[mid])]
    return hashlib.sha256(json.dumps(rows).encode()).hexdigest()[:20]


class ManageMixin:
    def team_places(self):
        with self._conn() as c:
            return places(c)

    def team_roles(self):
        with self._conn() as c:
            return team_roles(c)

    def team_seen(self):
        with self._conn() as c:
            return team_mark(places(c), team_roles(c))

    def save_team(self, shown, left_out, by, roles=None, seen=None):
        with self._conn() as c:
            with c.transaction():
                c.execute('lock table altiora_team_places, altiora_team_roles in exclusive mode')
                before, held = places(c), {(mid, role) for mid, given in team_roles(c).items() for role in given}
                if seen is not None and seen != team_mark(before, team_roles(c)):
                    raise Conflict('the Team page was changed')
                c.execute('delete from altiora_team_places')
                for place, mid in enumerate(shown + left_out, 1):
                    c.execute('insert into altiora_team_places (member_id, place, shown) '
                              'select id, %s, %s from altiora_members where id = %s', (place, place <= len(shown), mid))
                arranged = places(c) != before
                wanted = held if roles is None else {(mid, role) for role in roles for mid in roles[role]} | {
                    (mid, role) for mid, role in held if role != 'founder' and mid not in shown + left_out}
                for mid, role in sorted(held - wanted):
                    c.execute('delete from altiora_team_roles where member_id = %s and role = %s', (mid, role))
                for mid, role in sorted(wanted - held):
                    c.execute('insert into altiora_team_roles (member_id, role) select id, %s from altiora_members where id = %s', (role, mid))
        if arranged:
            self.log('team-arranged', shown=len(shown), left_out=len(left_out), by=by)
        for mid, role in sorted(held - wanted):
            self.log('team-role-taken', member=mid, role=role, by=by)
        for mid, role in sorted(wanted - held):
            self.log('team-role-given', member=mid, role=role, by=by)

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

    def create_card_accounts(self, rows, days, by):
        """A card, an account and a setup link for each row, or nothing at all. rows: username, name, record, role, token
        and, for someone waiting from an import, pending (the id of that row)."""
        links = [(r['username'], r['token']) for r in rows]
        with self._conn() as c:
            with c.transaction():
                for r in rows:
                    mid = r['username']
                    if r.get('pending') is not None and not c.execute(
                            "update altiora_pending_members set status = 'approved', member_id = %s, decided_by = %s, decided_on = now() "
                            "where id = %s and status = 'waiting' and name = %s", (mid, by, int(r['pending']), r['name'])).rowcount:
                        raise Conflict('already decided')
                    if c.execute('select 1 from altiora_members where id = %s', (mid,)).fetchone() or not c.execute(
                            'insert into altiora_accounts (id, member_id, role) values (%s, %s, %s) on conflict do nothing returning id',
                            (mid, mid, r['role'])).fetchone():
                        raise Taken(mid)
                    self._put_member(c, mid, r['record'], {}, by=by, action='card-added')
                expires = self._put_links(c, links, days)
        for r, link in zip(rows, links):
            self.log('card-added', member=r['username'], by=by)
            self._log_new_accounts([link], r['role'], by)
        return expires
