#!/usr/bin/env python3
"""Member accounts and database listings from the command line, until the pages for them exist.

  python3 tools/members.py accounts                          list accounts (never passwords), and say whether any
                                                             admin can use the admin area
  python3 tools/members.py create ney                        make an account for a card, and its setup link
  python3 tools/members.py create neer --role editor         an editor
  python3 tools/members.py create pat --role admin --name "Pat Example"
                                                             an account for someone with no card yet (the first
                                                             admin, for example): a card that stays off the team page
                                                             until they write their profile and tick the consent box
  python3 tools/members.py link ney                          a new setup link (first sign-in or a forgotten password)
  python3 tools/members.py suspend ney --reason "..."        suspend now: every session ends
  python3 tools/members.py restore ney                       undo a suspension
  python3 tools/members.py role ney editor                   change a role
  python3 tools/members.py import-files                      copy content/opportunities into the database once
  python3 tools/members.py import-ai drafts.json             load AI drafts from the shared doc (they wait for a member)
  python3 tools/members.py sweep                             hide listings past their deadline or overdue for a check

If nobody can get into the admin area (no active admin with a password), these commands are the way back in; no code
change is needed: create (a new admin), role <id> admin, restore and link (a forgotten password). EDITING.md, "If nobody
can get into the admin area". One more command, two-step-off <id>, works only while the two-step module is switched on
(docs/BACKEND.md, "Two-step sign-in").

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
from altiora import account_desk as AD  # noqa: E402
from altiora import api  # noqa: E402
from altiora import site  # noqa: E402
from altiora.forms import NAME_MAX  # noqa: E402
from altiora.store import LastAdmin, Taken  # noqa: E402
from altiora.util import load_json, western  # noqa: E402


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
    ap.add_argument('--name', default='', help='with create: the name to show, for someone with no card yet')
    a = ap.parse_args(argv)
    if not a.database_url:
        raise SystemExit('Set DATABASE_URL (or --database-url): accounts and database listings live only in the database.')
    two_step = site.on({'mods': site.load_modules(a.content)[1]}, 'two-step')
    if a.command == 'two-step-off' and not two_step:
        raise SystemExit('Two-step sign-in is switched off for everyone (two-step in content/modules.json), so nothing was changed.')
    t = Tool(a.database_url, a.content)
    st = t.store
    st.two_step = lambda: two_step
    base = (a.base or load_json(os.path.join(a.content, 'site.json')).get('base_url') or '').rstrip('/')
    who = 'command line'

    def one():
        if len(a.args) != 1:
            raise SystemExit('Give one account id, for example: ney')
        return western(a.args[0])

    def show_link(aid):
        r = AD.new_link(st, aid, who)
        print_link(aid, r['expires'], r['path'])

    def print_link(aid, expires, path):
        print('Setup link for %s (works once, until %s). Send it privately:\n  %s%s' % (aid, expires, base, path))

    if a.command == 'accounts':
        accs = st.accounts()
        for acc in accs:
            print('%-20s %-7s %-10s %spassword %s' % (acc['id'], acc['role'], acc['status'],
                                                      'two-step %-3s ' % ('on' if acc['totp_on'] else 'off') if two_step else '',
                                                      'set' if acc['has_password'] else 'not set yet'))
        ready = A.usable_admins(accs, two_step)
        print('Admins who can use the admin area now: %s' % (', '.join(ready) if ready else
                                                             'none. ' + A.locked_out(two_step)))
    elif a.command == 'create':
        aid = one()
        if not api.ID_RE.match(aid):
            raise SystemExit('An account id is lower-case letters, numbers and hyphens, for example: pat')
        if st.get_member(aid):
            if a.name:
                raise SystemExit('%s already has a card, so leave out --name.' % aid)
            token = A.new_token()
            try:
                expires = st.create_accounts([(aid, token)], a.role, A.SETUP_LINK_DAYS, who)
            except Taken:
                raise SystemExit('There is already an account for %s.' % aid)
            print_link(aid, expires, AD.path_of(token))
        elif a.name:
            name = ' '.join(a.name.split())
            if len(name) > NAME_MAX:
                raise SystemExit('Keep the name to %d characters or fewer.' % NAME_MAX)
            token = A.new_token()
            record = {'id': aid, 'name': name, 'status': 'card', 'focus': [], 'added_on': api.today().isoformat(),
                      'added_by': who}
            try:
                expires = st.create_card_accounts([{'username': aid, 'name': name, 'record': record, 'role': a.role, 'token': token}], A.SETUP_LINK_DAYS, who)
            except Taken:
                raise SystemExit('There is already a card or an account called %s.' % aid)
            print('Made a card for %s that stays off the team page until they write their profile and tick the consent box.' % name)
            print_link(aid, expires, AD.path_of(token))
        else:
            raise SystemExit('%s has no card yet. For someone new (the first admin, for '
                             'example), add --name "Name to show": the card stays off the team page until they write '
                             'their profile and tick the consent box.' % aid)
    elif a.command == 'link':
        show_link(one())
    elif a.command == 'suspend':
        aid = one()
        try:
            print('Suspended.' if st.suspend(aid, a.reason, by=who) else 'No such account.')
        except LastAdmin:
            raise SystemExit(AD.last_admin(two_step))
    elif a.command == 'restore':
        print('Restored.' if st.unsuspend(one(), by=who) else 'No such account.')
    elif a.command == 'role':
        if len(a.args) != 2 or a.args[1] not in A.ROLES:
            raise SystemExit('Give the account and a role: member, editor or admin.')
        try:
            print('Done.' if st.set_role(a.args[0], a.args[1], by=who) else 'No such account.')
        except LastAdmin:
            raise SystemExit(AD.last_admin(two_step))
    elif a.command == 'two-step-off':
        aid = one()
        st.set_totp(aid, None, False, by=who)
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
