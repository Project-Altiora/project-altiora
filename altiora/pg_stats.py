import datetime

from psycopg.types.json import Jsonb

from .store import fingerprint

COLS = ('day', 'kind', 'page', 'device', 'ref', 'dims', 'value', 'count')


class StatsMixin:
    def stats_insert(self, rows):
        if not rows:
            return 0
        with self._conn() as c:
            with c.cursor() as cur:
                cur.executemany('insert into altiora_stats_events (day, hour, kind, page, device, ref, dims, value) '
                                'values (%s, %s, %s, %s, %s, %s, %s, %s)',
                                [(r['day'], r['hour'], r['kind'], r['page'], r['device'], r['ref'], Jsonb(r['dims']), r['value'])
                                 for r in rows])
        return len(rows)

    def stats_rollup(self, today):
        with self._conn() as c:
            days = [r[0] for r in c.execute('select distinct day from altiora_stats_events where day < %s', (today,)).fetchall()]
            with c.transaction():
                for d in days:
                    c.execute('delete from altiora_stats_daily where day = %s', (d,))
                    c.execute('insert into altiora_stats_daily (day, kind, page, device, ref, dims, value, count) '
                              'select day, kind, page, device, ref, dims, value, count(*) from altiora_stats_events '
                              'where day = %s group by day, kind, page, device, ref, dims, value', (d,))
        return len(days)

    def stats_purge(self, today, keep_days):
        cutoff = today - datetime.timedelta(days=keep_days)
        with self._conn() as c:
            return c.execute('delete from altiora_stats_events e where e.day < %s and exists '
                             '(select 1 from altiora_stats_daily d where d.day = e.day)', (cutoff,)).rowcount

    def stats_rows(self, since, kinds=None):
        where, args = '', [since]
        if kinds:
            where = ' and kind = any(%s)'
            args.append(list(kinds))
        sql = ('select day, kind, page, device, ref, dims, value, count from altiora_stats_daily where day >= %s' + where +
               ' union all select day, kind, page, device, ref, dims, value, count(*) from altiora_stats_events '
               'where day >= %s' + where + ' and day not in (select distinct day from altiora_stats_daily) '
               'group by day, kind, page, device, ref, dims, value')
        with self._conn() as c:
            return [dict(zip(COLS, r)) for r in c.execute(sql, args + args).fetchall()]

    def stats_viewer(self, token):
        if not token or len(token) > 200:
            return None
        with self._conn() as c:
            row = c.execute("select a.id, a.member_id, a.role from altiora_sessions s join altiora_accounts a on a.id = s.account_id "
                            "where s.fingerprint = %s and s.expires > now() and a.status = 'active'", (fingerprint(token),)).fetchone()
            if not row:
                return None
            listings = {r[0] for r in c.execute('select id from altiora_listings where added_by = %s', ('account:%s' % row[0],)).fetchall()}
        return {'account': row[0], 'member': row[1], 'role': row[2], 'listings': listings}

    def stats_listing_owners(self):
        with self._conn() as c:
            return {r[0]: r[1] for r in c.execute("select id, added_by from altiora_listings").fetchall()}
