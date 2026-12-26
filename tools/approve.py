#!/usr/bin/env python3
"""Publish, hold back or archive content after a person has checked it.

  python3 tools/approve.py opportunities/harvard-cs50x --by "Simon"      publish one listing
  python3 tools/approve.py help/qa-emergency-999 --by "Simon"            publish one help record
  python3 tools/approve.py learn/budget-worksheet --by "Simon"           publish one guide
  python3 tools/approve.py --all opportunities --by "Simon"              publish every listing waiting for review
  python3 tools/approve.py opportunities/harvard-cs50x --unpublish       put it back to review
  python3 tools/approve.py opportunities/harvard-cs50x --archive         take it off the site for good
  python3 tools/approve.py --waiting                                     list everything waiting for review

Before each change the tool shows what the visitor will see and asks you to type yes. --yes skips that
question for scripts; use it only when you have already read every record.

Publishing means: you opened the provider's own page (source_url) today and it still says what the record
says. The tool writes today's date and your name into the record. Names stay in content/ and are never
shown on the site. Run python3 build.py afterwards, then look at the page before you deploy.
"""
import argparse
import datetime
import os
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
from altiora import records as R  # noqa: E402
from altiora.util import dump_json, load_json  # noqa: E402

COLLECTIONS = ('opportunities', 'help', 'learn', 'planner', 'apps')


def countries(content):
    return {c['code']: c for c in load_json(os.path.join(content, 'countries.json'))['countries']}


def path_of(content, ref):
    coll, _, rid = ref.strip('/').partition('/')
    if coll not in COLLECTIONS or not rid:
        raise SystemExit('Give the record as <collection>/<id>, where collection is one of: ' + ', '.join(COLLECTIONS))
    if rid.endswith('.json'):
        rid = rid[:-5]
    p = os.path.join(content, coll, rid + '.json')
    if not os.path.isfile(p):
        raise SystemExit('No such record: %s' % os.path.relpath(p, content))
    return coll, p


def problems(coll, rec, cmap):
    if coll == 'opportunities':
        return R.validate_opportunity(dict(rec, status='review'), cmap)
    if coll == 'help':
        return R.validate_help(dict(rec, status='review'), cmap)
    return []


def summary(coll, rec, today):
    """What an editor should look at before saying yes."""
    lines = []
    if coll == 'opportunities':
        d = R.derive(rec, today)
        lines += ['  %s  (%s)' % (rec.get('title'), R.TYPE_LABEL.get(rec.get('type'), rec.get('type'))),
                  '  Provider: %s' % (rec.get('provider') or {}).get('name', ''),
                  '  Apply at: %s' % rec.get('apply_url', ''),
                  '  Check against: %s' % rec.get('source_url', ''),
                  '  Status on the site: %s' % d.get('status')]
        if d.get('unknown_costs'):
            lines.append('  Costs not known: %s (the site will say so)' % ', '.join(d['unknown_costs']))
        if d.get('status') == 'closed':
            lines.append('  WARNING: the deadline has passed. Consider --archive instead.')
    elif coll == 'help':
        lines += ['  %s  (%s, %s)' % (rec.get('name'), rec.get('country'), R.NEED_LABEL.get(rec.get('need'), rec.get('need'))),
                  '  Check against: %s' % rec.get('source_url', '')]
        for c in rec.get('contact_routes') or []:
            lines.append('  %s: %s%s' % (R.ROUTES.get(c.get('type'), c.get('type')), c.get('value'), ' (%s)' % c['note'] if c.get('note') else ''))
        if any(c.get('type') in R.NOT_SPOKEN for c in rec.get('contact_routes') or []):
            lines.append('  Text, chat, video or sign language: publish it only if the official page itself says it can be reached that way.')
        if rec.get('sensitive'):
            lines.append('  SENSITIVE: a wrong number here can hurt someone. Call or open it yourself before you publish.')
        if (rec.get('checks') or {}).get('confidence') not in (None, 'high'):
            lines.append('  Research confidence: %s' % rec['checks']['confidence'])
    else:
        lines.append('  %s' % (rec.get('title') or rec.get('id')))
    return '\n'.join(lines)


def stamp(coll, rec, status, by, today):
    rec['status'] = status
    if status != 'published':
        return
    if coll in ('opportunities', 'help'):
        checks = rec.setdefault('checks', {})
        checks['human_checked_on'] = today.isoformat()
        checks['human_checked_by'] = by
        nxt = R.parse_date(checks.get('next_check_by'))
        if not nxt or nxt <= today:
            checks['next_check_by'] = (today + datetime.timedelta(days=90)).isoformat()
    elif coll == 'apps':
        rec['launched_on'] = rec.get('launched_on') or today.isoformat()
    else:
        rec['checked_on'] = today.isoformat()
        rec['checked_by'] = by


def ask(question, assume_yes):
    if assume_yes:
        return True
    try:
        return input(question + ' Type yes to go ahead: ').strip().lower() == 'yes'
    except EOFError:
        return False


def waiting(content):
    out = []
    for coll in COLLECTIONS:
        d = os.path.join(content, coll)
        if not os.path.isdir(d):
            continue
        for fn in sorted(os.listdir(d)):
            if fn.endswith('.json') and not fn.startswith('_'):
                rec = load_json(os.path.join(d, fn))
                if rec.get('status') == 'review':
                    out.append('%s/%s' % (coll, fn[:-5]))
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description='Publish, hold back or archive checked content.',
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    ap.add_argument('refs', nargs='*', help='records as <collection>/<id>')
    ap.add_argument('--all', metavar='COLLECTION', help='every record in this collection that is waiting for review')
    ap.add_argument('--by', help='your name, as the person who checked it (needed to publish)')
    ap.add_argument('--unpublish', action='store_true', help='put the record back to review')
    ap.add_argument('--archive', action='store_true', help='take the record off the site and keep it for the record')
    ap.add_argument('--waiting', action='store_true', help='list what is waiting for review and stop')
    ap.add_argument('--yes', action='store_true', help='do not ask before each change')
    ap.add_argument('--content', default=os.path.join(HERE, 'content'))
    ap.add_argument('--today', default=None, help=argparse.SUPPRESS)
    a = ap.parse_args(argv)
    today = datetime.date.fromisoformat(a.today) if a.today else datetime.date.today()

    if a.waiting:
        items = waiting(a.content)
        print('\n'.join(items) if items else 'Nothing is waiting for review.')
        return 0
    refs = list(a.refs)
    if a.all:
        refs += [r for r in waiting(a.content) if r.startswith(a.all.strip('/') + '/')]
        if not refs:
            print('Nothing in %s is waiting for review.' % a.all)
            return 0
    if not refs:
        ap.error('name at least one record, or use --all or --waiting')
    status = 'review' if a.unpublish else 'archived' if a.archive else 'published'
    if status == 'published' and not (a.by and a.by.strip()):
        ap.error('--by "your name" is needed to publish, so the record shows who checked it')

    mods = {m['id']: m for m in load_json(os.path.join(a.content, 'modules.json'))['modules']}
    if any(r.startswith('opportunities/') for r in refs) and mods.get('admin-area', {}).get('enabled'):
        print('Note: with the admin area on, once the listing files are brought into the database the database copy is the one '
              'the site shows, and a change to the file no longer reaches the site. Verify those listings on Your account, '
              'Listings, instead (EDITING.md, "Listings: opportunities and local help").\n')
    cmap = countries(a.content)
    changed = skipped = 0
    for ref in refs:
        coll, p = path_of(a.content, ref)
        rec = load_json(p)
        print('\n%s/%s' % (coll, os.path.basename(p)[:-5]))
        print(summary(coll, rec, today))
        if status == 'published':
            bad = problems(coll, rec, cmap)
            if bad:
                print('  Not published. Fix these first:\n    - ' + '\n    - '.join(bad))
                skipped += 1
                continue
        verb = {'published': 'Publish', 'review': 'Put back to review', 'archived': 'Archive'}[status]
        if not ask('  %s this?' % verb, a.yes):
            print('  Left as it was.')
            skipped += 1
            continue
        stamp(coll, rec, status, (a.by or '').strip(), today)
        dump_json(p, rec)
        changed += 1
        print('  Done: status is now %s.' % status)
    print('\n%d changed, %d left as they were.' % (changed, skipped))
    if changed:
        print('Next: python3 build.py, then open the pages and check them before you deploy.')
    return 0 if not skipped or changed else 1


if __name__ == '__main__':
    sys.exit(main())
