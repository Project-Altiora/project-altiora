"""Member accounts, sessions, setup links, sign-in attempts, reports and profile history in PostgreSQL.

Part of PgStore (pgstore.py). Setup links and session tokens are never stored: only a SHA-256 fingerprint of
each, as with form links. Passwords are stored only as scrypt hashes (accounts.py).
"""
import datetime


from .accounts import FAIL_WINDOW_MINUTES, FAILS_PER_ACCOUNT, SESSION_DAYS, SETUP_LINK_DAYS, TRIES_PER_CONNECTION
from .store import fingerprint, iso

ACCOUNT_COLS = ('id, member_id, role, password_hash, password_set, totp_secret, totp_on, totp_last, status, '
                'suspended_on, suspended_reason, created')


def _account(row):
    if not row:
        return None
    d = dict(zip([c.strip() for c in ACCOUNT_COLS.split(',')], row))
    for k in ('password_set', 'suspended_on', 'created'):
        if isinstance(d[k], datetime.datetime):
            d[k] = iso(d[k].astimezone(datetime.timezone.utc).replace(microsecond=0))
    d['has_password'] = bool(d['password_hash'])
    return d


class AccountsMixin:
    # -------------------------------------------------------------- accounts
    def create_account(self, member_id, role='member', by=''):
        with self._conn() as c:
            row = c.execute('insert into altiora_accounts (id, member_id, role) values (%s, %s, %s) '
                            'on conflict do nothing returning ' + ACCOUNT_COLS, (member_id, member_id, role)).fetchone()
        if not row:
            raise ValueError('There is already an account for %s.' % member_id)
        self.log('account-created', account=member_id, role=role, by=by)
        return _account(row)

    def get_account(self, account_id):
        with self._conn() as c:
            return _account(c.execute('select %s from altiora_accounts where id = %%s' % ACCOUNT_COLS,
                                      (str(account_id),)).fetchone())

    def accounts(self):
        with self._conn() as c:
            return [_account(r) for r in c.execute('select %s from altiora_accounts order by id' % ACCOUNT_COLS).fetchall()]

    def set_role(self, account_id, role, by=''):
        with self._conn() as c:
            n = c.execute('update altiora_accounts set role = %s where id = %s', (role, account_id)).rowcount
        if n:
            self.log('account-role', account=account_id, role=role, by=by)
        return bool(n)

    def suspend(self, account_id, reason, by=''):
        with self._conn() as c:
            with c.transaction():
                n = c.execute("update altiora_accounts set status = 'suspended', suspended_on = now(), suspended_reason = %s "
                              'where id = %s', (reason, account_id)).rowcount
                c.execute('delete from altiora_sessions where account_id = %s', (account_id,))
                c.execute('update altiora_account_links set revoked = true where account_id = %s and used_on is null', (account_id,))
        if n:
            self.log('account-suspended', account=account_id, by=by)
        return bool(n)

    def unsuspend(self, account_id, by=''):
        with self._conn() as c:
            n = c.execute("update altiora_accounts set status = 'active', suspended_on = null, suspended_reason = null "
                          'where id = %s', (account_id,)).rowcount
        if n:
            self.log('account-restored', account=account_id, by=by)
        return bool(n)

    # -------------------------------------------------------------- setup links (first sign-in and resets)
    def account_link(self, account_id, token, days=SETUP_LINK_DAYS, by=''):
        """Store a new setup link's fingerprint. Any older unused link for the account stops working."""
        with self._conn() as c:
            with c.transaction():
                c.execute('update altiora_account_links set revoked = true where account_id = %s and used_on is null',
                          (account_id,))
                row = c.execute("insert into altiora_account_links (fingerprint, account_id, expires) "
                                "values (%s, %s, now() + make_interval(days => %s)) returning expires",
                                (fingerprint(token), account_id, int(days))).fetchone()
        self.log('setup-link-created', account=account_id, ref=fingerprint(token)[:10], by=by)
        return iso(row[0].astimezone(datetime.timezone.utc).replace(microsecond=0))

    def check_account_link(self, token):
        """(account, None) for a usable setup link, or (None, reason)."""
        if not token or len(token) > 200:
            return None, 'missing'
        with self._conn() as c:
            row = c.execute('select l.used_on, l.revoked, l.expires < now(), a.status, a.id from altiora_account_links l '
                            'join altiora_accounts a on a.id = l.account_id where l.fingerprint = %s',
                            (fingerprint(token),)).fetchone()
        if not row:
            return None, 'unknown'
        used, revoked, expired, status, aid = row
        if used:
            return None, 'used'
        if revoked or status != 'active':
            return None, 'revoked'
        if expired:
            return None, 'expired'
        return self.get_account(aid), None

    def set_password_with_link(self, token, password_hash):
        """Use a setup link once to set the account's password. Every session of the account ends."""
        with self._conn() as c:
            with c.transaction():
                row = c.execute('update altiora_account_links l set used_on = now() from altiora_accounts a '
                                "where l.fingerprint = %s and l.account_id = a.id and a.status = 'active' and l.used_on is null "
                                'and not l.revoked and l.expires >= now() returning l.account_id',
                                (fingerprint(token),)).fetchone()
                if not row:
                    return None
                c.execute('update altiora_accounts set password_hash = %s, password_set = now() where id = %s',
                          (password_hash, row[0]))
                c.execute('delete from altiora_sessions where account_id = %s', (row[0],))
        self.log('password-set', account=row[0])
        return row[0]

    def change_password(self, account_id, password_hash, keep_session=None):
        with self._conn() as c:
            with c.transaction():
                c.execute('update altiora_accounts set password_hash = %s, password_set = now() where id = %s',
                          (password_hash, account_id))
                c.execute('delete from altiora_sessions where account_id = %s and fingerprint <> %s',
                          (account_id, fingerprint(keep_session) if keep_session else ''))
        self.log('password-changed', account=account_id)

    # -------------------------------------------------------------- sign-in limits
    def start_sign_in(self, username, ip_key):
        """(None, number of this try), or (the reason it is refused before the password is even checked, None).
        The try is counted as a wrong one before anything is checked, and tries for one username or from one
        connection queue up for the count, so many guesses sent at the same moment cannot pass the limit."""
        with self._conn() as c, c.transaction():
            c.execute('select pg_advisory_xact_lock(1, hashtext(%s))', (username,))
            c.execute('select pg_advisory_xact_lock(2, hashtext(%s))', (ip_key,))
            fails = c.execute('select count(*) from altiora_login_attempts where username = %s and not ok and '
                              'at > now() - make_interval(mins => %s) and at > coalesce((select max(at) from '
                              'altiora_login_attempts where username = %s and ok), %s)',
                              (username, FAIL_WINDOW_MINUTES, username, datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc))).fetchone()[0]
            tries = c.execute("select count(*) from altiora_login_attempts where ip_key = %s and at > now() - interval '1 hour'",
                              (ip_key,)).fetchone()[0]
            if fails >= FAILS_PER_ACCOUNT:
                return 'locked', None
            if tries >= TRIES_PER_CONNECTION:
                return 'too-many', None
            c.execute("delete from altiora_login_attempts where at < now() - interval '30 days'")
            return None, c.execute('insert into altiora_login_attempts (username, ip_key, ok) values (%s, %s, false) returning id',
                                   (username, ip_key)).fetchone()[0]

    def finish_sign_in(self, attempt, username, ok, event='sign-in'):
        """Right (True), wrong (False), or not finished yet (None: the password was right and the code is still to come,
        so the try does not count)."""
        with self._conn() as c:
            if ok is None:
                c.execute('delete from altiora_login_attempts where id = %s', (attempt,))
                return
            if ok:
                c.execute('update altiora_login_attempts set ok = true, at = now() where id = %s', (attempt,))
        self.log(event if ok else event + '-failed', account=username)

    # -------------------------------------------------------------- two-step sign-in
    def set_totp(self, account_id, secret, on):
        with self._conn() as c:
            c.execute('update altiora_accounts set totp_secret = %s, totp_on = %s, totp_last = null where id = %s',
                      (secret, on, account_id))
        self.log('two-step-on' if on else ('two-step-started' if secret else 'two-step-off'), account=account_id)

    def use_totp_step(self, account_id, step):
        """Accept a code's time step once: the same code can never be used twice."""
        with self._conn() as c:
            return bool(c.execute('update altiora_accounts set totp_last = %s where id = %s and '
                                  '(totp_last is null or totp_last < %s) returning id', (step, account_id, step)).fetchone())

    # -------------------------------------------------------------- sessions
    def create_session(self, account_id, token, days=SESSION_DAYS):
        with self._conn() as c:
            c.execute('insert into altiora_sessions (fingerprint, account_id, expires) values (%s, %s, now() + make_interval(days => %s))',
                      (fingerprint(token), account_id, int(days)))
            c.execute('delete from altiora_sessions where expires < now()')

    def session_account(self, token):
        """The account for a session cookie, or None when the session is unknown, expired or the account suspended."""
        if not token or len(token) > 200:
            return None
        with self._conn() as c:
            row = c.execute("update altiora_sessions s set last_seen = now() from altiora_accounts a where s.fingerprint = %s "
                            "and s.account_id = a.id and s.expires > now() and a.status = 'active' returning a.id",
                            (fingerprint(token),)).fetchone()
        return self.get_account(row[0]) if row else None

    def end_session(self, token):
        with self._conn() as c:
            c.execute('delete from altiora_sessions where fingerprint = %s', (fingerprint(token),))

    def end_sessions(self, account_id):
        with self._conn() as c:
            return c.execute('delete from altiora_sessions where account_id = %s', (account_id,)).rowcount

    # -------------------------------------------------------------- profile history
    def member_history(self, member_id):
        with self._conn() as c:
            return [{'id': i, 'record': r, 'action': a, 'by': b, 'at': iso(t.astimezone(datetime.timezone.utc).replace(microsecond=0))}
                    for i, r, a, b, t in c.execute('select id, record, action, by, at from altiora_member_history '
                                                   'where member_id = %s order by id desc', (member_id,)).fetchall()]

    # -------------------------------------------------------------- reports from visitors
    def add_report(self, kind, target, reason, ip_key):
        with self._conn() as c:
            rid = c.execute('insert into altiora_reports (kind, target, reason, ip_key) values (%s, %s, %s, %s) returning id',
                            (kind, target, reason, ip_key)).fetchone()[0]
        self.log('reported', kind=kind, target=target, id=rid)
        return rid

    def reports(self, status='open'):
        with self._conn() as c:
            return [{'id': i, 'kind': k, 'target': t, 'reason': r, 'status': s,
                     'at': iso(a.astimezone(datetime.timezone.utc).replace(microsecond=0))}
                    for i, k, t, r, s, a in c.execute('select id, kind, target, reason, status, at from altiora_reports '
                                                      'where %s::text is null or status = %s order by id',
                                                      (status, status)).fetchall()]

    def close_report(self, rid, by):
        with self._conn() as c:
            n = c.execute("update altiora_reports set status = 'closed', closed_by = %s, closed_on = now() "
                          "where id = %s and status = 'open'", (by, rid)).rowcount
        if n:
            self.log('report-closed', id=rid, by=by)
        return bool(n)
