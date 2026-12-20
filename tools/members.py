#!/usr/bin/env python3
"""Member accounts and database listings from the command line, until the pages for them exist.

  python3 tools/members.py accounts                          list accounts (never passwords)
  python3 tools/members.py create ney                        make an account for a card, and its setup link
  python3 tools/members.py create neer --role editor         an editor (must turn on two-step sign-in)
  python3 tools/members.py create simon --role admin         the first admin, before the admin area is switched on
  python3 tools/members.py link ney                          a new setup link (first sign-in or a forgotten password)
  python3 tools/members.py suspend ney --reason "..."        suspend now: every session ends
  python3 tools/members.py restore ney                       undo a suspension
  python3 tools/members.py role ney editor                   change a role
  python3 tools/members.py two-step-off ney                  for a member who lost their phone
  python3 tools/members.py import-files                      copy content/opportunities into the database once
  python3 tools/members.py import-ai drafts.json             load AI drafts from the shared doc (they wait for a member)
  python3 tools/members.py sweep                             hide listings past their deadline or overdue for a check

These need the database: set DATABASE_URL (from your own computer, Railway's DATABASE_PUBLIC_URL; treat it like a
password). A setup link is shown once and never stored: send it to the member privately, never in the group chat.
After import-files, import-ai or sweep, restart the site service on Railway so the site is rebuilt.
--base is the site address the setup link starts with (default: the base_url in content/site.json).
"""
import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
from altiora import accounts as A  # noqa: E402
from altiora import api  # noqa: E402
from altiora.util import load_json  # noqa: E402


class Tool:
    """Just enough of the server for the import functions: the store, the content folder, no rebuild."""

    def __init__(self, url, content):
        from altiora.pgstore import PgStore
        self.store = PgStore(url)
        self.content = content

    def rebuild(self):
        return True, 'Restart the site service to rebuild the site.'


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('command', choices=['accounts', 'create', 'link', 'suspend', 'restore', 'role', 'two-step-off',
                                        'import-files', 'import-ai', 'sweep'])
    ap.add_argument('args', nargs='*')
    ap.add_argument('--role', default='member', choices=A.ROLES)
    ap.add_argument('--reason', default='')
    ap.add_argument('--database-url', default=os.environ.get('DATABASE_URL'))
    ap.add_argument('--content', default=os.path.join(HERE, 'content'))
    ap.add_argument('--base', default=None)
    a = ap.parse_args(argv)
    if not a.database_url:
        raise SystemExit('Set DATABASE_URL (or --database-url): accounts and database listings live only in the database.')
    t = Tool(a.database_url, a.content)
    st = t.store
    base = (a.base or load_json(os.path.join(a.content, 'site.json')).get('base_url') or '').rstrip('/')
    who = 'command line'

    def one():
        if len(a.args) != 1:
            raise SystemExit('Give one account id, for example: ney')
        return a.args[0]

    def show_link(aid):
        r = api.setup_link(st, aid, who)
        print('Setup link for %s (works once, until %s). Send it privately:\n  %s%s' % (aid, r['expires'], base, r['path']))

    if a.command == 'accounts':
        for acc in st.accounts():
            print('%-20s %-7s %-10s two-step %-3s password %s' % (acc['id'], acc['role'], acc['status'],
                                                                  'on' if acc['totp_on'] else 'off',
                                                                  'set' if acc['has_password'] else 'not set yet'))
    elif a.command == 'create':
        aid = one()
        scholars = {s['id'] for s in load_json(os.path.join(HERE, 'src', 'data', 'scholars.json'))}
        if aid not in scholars and not st.get_member(aid):
            raise SystemExit('%s is not a card on the team list.' % aid)
        st.create_account(aid, a.role, by=who)
        show_link(aid)
    elif a.command == 'link':
        show_link(one())
    elif a.command == 'suspend':
        print('Suspended.' if st.suspend(one(), a.reason, by=who) else 'No such account.')
    elif a.command == 'restore':
        print('Restored.' if st.unsuspend(one(), by=who) else 'No such account.')
    elif a.command == 'role':
        if len(a.args) != 2 or a.args[1] not in A.ROLES:
            raise SystemExit('Give the account and a role: member, editor or admin.')
        print('Done.' if st.set_role(a.args[0], a.args[1], by=who) else 'No such account.')
    elif a.command == 'two-step-off':
        aid = one()
        st.set_totp(aid, None, False)
        st.end_sessions(aid)
        print('Two-step sign-in is off for %s. They must turn it on again.' % aid)
    elif a.command == 'import-files':
        print(json.dumps(api.import_files(t), indent=1))
    elif a.command == 'import-ai':
        with open(one(), encoding='utf-8') as f:
            print(json.dumps(api.import_ai(t, json.load(f), by=who), indent=1, ensure_ascii=False))
    elif a.command == 'sweep':
        print('%d listings hidden.' % api.sweep_listings(st))


if __name__ == '__main__':
    main()
