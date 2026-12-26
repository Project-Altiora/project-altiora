import datetime

from .store import iso

NOTE_COLS = 'id, kind, ref, note, created, read_on'
CONTACT_COLS = 'id, member_id, sender_name, message, status, created, decided_by, decided_on'


def _t(v):
    return iso(v.astimezone(datetime.timezone.utc).replace(microsecond=0)) if v else None


def _contact(row):
    if not row:
        return None
    d = dict(zip([c.strip() for c in CONTACT_COLS.split(',')], row))
    d['created'], d['decided_on'] = _t(d['created']), _t(d['decided_on'])
    return d


class InboxMixin:
    def account_for_member(self, member_id):
        with self._conn() as c:
            row = c.execute("select id from altiora_accounts where member_id = %s and status = 'active'", (member_id,)).fetchone()
        return row[0] if row else None

    def notify(self, account_id, kind, ref='', note=''):
        if not account_id:
            return None
        with self._conn() as c:
            return c.execute('insert into altiora_notifications (account_id, kind, ref, note) values (%s, %s, %s, %s) returning id',
                             (account_id, kind, str(ref)[:80], str(note)[:300])).fetchone()[0]

    def notify_editors(self, note=''):
        with self._conn() as c:
            return c.execute("insert into altiora_notifications (account_id, kind, note) select a.id, 'queue_waiting', %s "
                             "from altiora_accounts a where a.role in ('editor', 'admin') and a.status = 'active' and not exists "
                             "(select 1 from altiora_notifications n where n.account_id = a.id and n.kind = 'queue_waiting' "
                             "and n.read_on is null)", (str(note)[:300],)).rowcount

    def inbox(self, account_id, limit=100):
        with self._conn() as c:
            rows = c.execute("select %s from altiora_notifications where account_id = %%s and kind <> 'reported' order by id desc limit %%s" % NOTE_COLS,
                             (account_id, limit)).fetchall()
        return [{'id': i, 'kind': k, 'ref': r, 'note': n, 'created': _t(cr), 'read': bool(rd)} for i, k, r, n, cr, rd in rows]

    def unread(self, account_id):
        with self._conn() as c:
            return c.execute("select count(*) from altiora_notifications where account_id = %s and read_on is null and kind <> 'reported'",
                             (account_id,)).fetchone()[0]

    def mark_read(self, account_id, ids=None):
        with self._conn() as c:
            if ids is None:
                return c.execute('update altiora_notifications set read_on = now() where account_id = %s and read_on is null',
                                 (account_id,)).rowcount
            return c.execute('update altiora_notifications set read_on = now() where account_id = %s and read_on is null '
                             'and id = any(%s)', (account_id, [int(i) for i in ids])).rowcount

    def set_contact_consent(self, account_id, on):
        with self._conn() as c:
            c.execute('update altiora_accounts set contact_consent_on = %s where id = %s',
                      (datetime.date.today() if on else None, account_id))

    def contact_consented(self, account_id):
        with self._conn() as c:
            row = c.execute('select contact_consent_on from altiora_accounts where id = %s', (account_id,)).fetchone()
        return bool(row and row[0])

    def add_contact(self, member_id, name, email, message, status, ip_key):
        with self._conn() as c:
            rid = c.execute('insert into altiora_contact_requests (member_id, sender_name, reply_email, message, status, ip_key) '
                            'values (%s, %s, %s, %s, %s, %s) returning id', (member_id, name, email, message, status, ip_key)).fetchone()[0]
        self.log('contact-request', member=member_id, id=rid, status=status)
        return rid

    def contacts_today(self, member_id):
        with self._conn() as c:
            return c.execute("select count(*) from altiora_contact_requests where member_id = %s and created > now() - interval '1 day'",
                             (member_id,)).fetchone()[0]

    def contact(self, rid):
        with self._conn() as c:
            return _contact(c.execute('select %s from altiora_contact_requests where id = %%s' % CONTACT_COLS, (int(rid),)).fetchone())

    def contact_reply_email(self, rid, member_id):
        with self._conn() as c:
            row = c.execute("select reply_email from altiora_contact_requests where id = %s and member_id = %s and status = 'delivered'",
                            (int(rid), member_id)).fetchone()
        return row[0] if row else None

    def contacts(self, member_id=None, statuses=None):
        where, args = [], []
        if member_id:
            where.append('member_id = %s')
            args.append(member_id)
        if statuses:
            where.append('status = any(%s)')
            args.append(list(statuses))
        with self._conn() as c:
            rows = c.execute('select %s from altiora_contact_requests%s order by id desc limit 200' % (
                CONTACT_COLS, (' where ' + ' and '.join(where)) if where else ''), args).fetchall()
        return [_contact(r) for r in rows]

    def set_contact_status(self, rid, status, by, expect=None):
        with self._conn() as c:
            n = c.execute('update altiora_contact_requests set status = %s, decided_by = %s, decided_on = now() where id = %s'
                          + (' and status = any(%s)' if expect else ''),
                          (status, by, int(rid)) + ((list(expect),) if expect else ())).rowcount
        if n:
            self.log('contact-' + status, id=int(rid), by=by)
        return bool(n)

    def delete_contact(self, rid, member_id):
        with self._conn() as c:
            n = c.execute("delete from altiora_contact_requests where id = %s and member_id = %s and status = 'delivered'",
                          (int(rid), member_id)).rowcount
        if n:
            self.log('contact-deleted', id=int(rid), member=member_id)
        return bool(n)

    def purge_contacts(self, days):
        with self._conn() as c:
            n = c.execute("delete from altiora_contact_requests where created < now() - make_interval(days => %s) "
                          "or (status = 'dropped' and decided_on < now() - interval '1 day')", (int(days),)).rowcount
            c.execute("delete from altiora_notifications where read_on < now() - make_interval(days => %s)", (int(days),))
        return n
