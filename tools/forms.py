#!/usr/bin/env python3
"""Manage form links and member profiles from the command line.

  python3 tools/forms.py invite                             make the shared member profile link (switches off the old one)
  python3 tools/forms.py invite --form feedback --days 7     make one shared link for another group form
  python3 tools/forms.py list                                list links (the links themselves are never stored)
  python3 tools/forms.py revoke <ref>                        switch a link off (ref = first characters shown by list)
  python3 tools/forms.py withdraw --member ney                take a member's profile and picture off the site
  python3 tools/forms.py purge                               delete answers older than each form's retention_days

Where the links and answers are kept: with DATABASE_URL set (or --database-url), the PostgreSQL
database the server on Railway uses; from your own computer, use the database's public address,
DATABASE_PUBLIC_URL in Railway (see EDITING.md). Otherwise --data, the folder a local server uses
(default: ~/altiora-data).
--base is the site address the link should start with (default: the base_url in content/site.json).
--member is only for a form in mode invite, where each link opens the form for one member.
"""
import argparse
import os
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
from altiora.store import open_store  # noqa: E402
from altiora.util import load_json  # noqa: E402
from altiora import forms as F  # noqa: E402


def load_forms(content):
    out = {}
    d = os.path.join(content, 'forms')
    for fn in sorted(os.listdir(d)):
        if fn.endswith('.json') and not fn.startswith('_'):
            f = load_json(os.path.join(d, fn))
            out[f['id']] = f
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--data', default=os.path.expanduser('~/altiora-data'))
    ap.add_argument('--database-url', default=os.environ.get('DATABASE_URL'))
    ap.add_argument('--content', default=os.path.join(HERE, 'content'))
    sub = ap.add_subparsers(dest='cmd', required=True)
    i = sub.add_parser('invite')
    i.add_argument('--form', default='member-profile')
    i.add_argument('--member')
    i.add_argument('--days', type=int, default=14)
    i.add_argument('--label', default='')
    i.add_argument('--base')
    sub.add_parser('list')
    r = sub.add_parser('revoke')
    r.add_argument('ref', nargs='?')
    r.add_argument('--member')
    w = sub.add_parser('withdraw')
    w.add_argument('--member', required=True)
    sub.add_parser('purge')
    a = ap.parse_args(argv)
    store = open_store(a.data, a.content, a.database_url)
    forms = load_forms(a.content)
    if a.cmd == 'invite':
        form = forms.get(a.form)
        if not form:
            sys.exit('No form called %s. Forms: %s' % (a.form, ', '.join(forms)))
        problems = F.validate_config(form)
        if problems:
            sys.exit('The form has problems:\n  ' + '\n  '.join(problems))
        if not 1 <= a.days <= 60:
            sys.exit('--days must be from 1 to 60')
        old = 0
        if form['mode'] == 'link' and a.member:
            sys.exit('%s has one shared link for everyone, not a link for one member. Leave out --member.' % form['id'])
        if form['mode'] == 'link' and form['target'] == 'member':
            mods = load_json(os.path.join(a.content, 'modules.json'))['modules']
            area = next((m for m in mods if m['id'] == 'admin-area'), {})
            if area.get('enabled') and area.get('status') == 'published':
                sys.exit('The shared profile link is retired while the admin area is on. Add members in the admin area '
                         '(/account/admin/): each gets their own setup link.')
            old = store.revoke(form_id=form['id'])
        elif form['target'] == 'member':
            ids = [s['id'] for s in load_json(os.path.join(HERE, 'src', 'data', 'scholars.json'))]
            if a.member not in ids:
                sys.exit('--member must be one of: %s' % ', '.join(ids))
            store.revoke(member_id=a.member, form_id=form['id'])
        token, rec = store.create_invite(form['id'], a.member, days=a.days, label=a.label,
                                         max_uses=5 if form['mode'] == 'invite' else 500)
        base = (a.base or load_json(os.path.join(a.content, 'site.json')).get('base_url') or 'http://127.0.0.1:8300').rstrip('/')
        if not (form.get('enabled') and form['status'] == 'published'):
            print('Note: this form is switched off on the public site. The link only works on a server started with --preview.')
        if form['mode'] == 'link':
            print('Shared link (shown once). Anyone who has it can open the form, so post it only where your group '
                  'can see it, such as your group chat:')
        else:
            print('Link for %s (shown once):' % a.member)
        print('  %s/forms/%s/#t=%s' % (base, form['id'], token))
        print('Works until %s UTC.' % rec['expires'].replace('T', ' ')[:16])
        if old:
            print('The older link was switched off. Post this one in its place.')
    elif a.cmd == 'list':
        for v in store.list_invites():
            state = 'off' if v['revoked'] else 'on'
            print('%s  %-15s %-12s until %s  used %d/%d  %s' % (v['ref'], v['form'], v.get('member_id') or 'shared', v['expires'][:10], v['uses'], v['max_uses'], state))
    elif a.cmd == 'revoke':
        if not a.ref and not a.member:
            sys.exit('Give a ref or --member')
        print('%d link(s) switched off.' % store.revoke(ref=a.ref, member_id=a.member))
    elif a.cmd == 'withdraw':
        if not store.delete_member(a.member):
            sys.exit('%s has no approved profile.' % a.member)
        store.revoke(member_id=a.member)
        if a.database_url:
            print('Removed. Restart the site service in Railway to take it off the team page (the site is rebuilt on every start).')
        else:
            print('Removed. Rebuild the site (python3 build.py) to take it off the team page.')
    elif a.cmd == 'purge':
        print('%d old answer(s) deleted.' % store.purge({k: v.get('retention_days') for k, v in forms.items()}))


if __name__ == '__main__':
    main()
