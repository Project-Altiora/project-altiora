#!/usr/bin/env python3
"""Check the content before a build or on a schedule. It changes nothing.

  python3 tools/check.py              records that are broken, deadlines, overdue checks, the setup list
  python3 tools/check.py --links      also open every link in the records and report the ones that fail
  python3 tools/check.py --soon 21    count a deadline or check as "soon" when it is within 21 days (default 14)
  python3 tools/check.py --json       the same report as JSON, for a scheduled job
  python3 tools/check.py --site DIR   read the sentences of the pages built there (default: the folder that holds content/)

It exits with 1 when something must be fixed before the next deploy (a broken record, a published listing
whose deadline has passed, a published record whose check is overdue), and 0 otherwise. The setup list
(empty slots such as the contact email) and the part about long sentences and hard text are information only.

--links only reads pages (one request per address, no forms, no cookies). It never contacts the Altiora
site itself.
"""
import argparse
import datetime
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
from altiora import reading, records as R  # noqa: E402
from altiora.util import load_json, parse_date  # noqa: E402

USER_AGENT = 'AltioraLinkCheck/1.0 (content link check; reads public pages only)'


def load(content, coll, problems):
    return R.load_dir(os.path.join(content, coll), problems)


def record_links(coll, r):
    urls = []
    if coll == 'opportunities':
        urls += [r.get('apply_url'), r.get('source_url'), (r.get('provider') or {}).get('url')]
        urls += [e.get('url') for e in r.get('evidence') or [] if isinstance(e, dict)]
    elif coll == 'help':
        urls.append(r.get('source_url'))
        urls += [c.get('value') for c in r.get('contact_routes') or [] if isinstance(c, dict)]
    return sorted({u for u in urls if isinstance(u, str) and u.startswith('https://')})


def open_link(url, timeout):
    """GET the page and report the status. Some sites refuse automated readers; that is shown, not hidden."""
    url = urllib.parse.quote(url, safe=':/?#[]@!$&\'()*+,;=%~')  # non-ASCII characters in a path, e.g. a curly apostrophe
    req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT, 'Accept': 'text/html,*/*;q=0.5'})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            resp.read(2048)
            return resp.status, urllib.parse.unquote(resp.geturl())
    except urllib.error.HTTPError as e:
        return e.code, url
    except Exception as e:  # network errors, timeouts, TLS problems
        return 'no answer (%s)' % e.__class__.__name__, url


def check(content, today, soon_days, links=False, timeout=15, site=None):
    soon = today + datetime.timedelta(days=soon_days)
    cmap = {c['code']: c for c in load_json(os.path.join(content, 'countries.json'))['countries']}
    rep = {'must_fix': [], 'soon': [], 'waiting_for_review': [], 'links': [], 'setup': [], 'counts': {}}

    for coll, validate in (('opportunities', R.validate_opportunity), ('help', R.validate_help)):
        recs = load(content, coll, rep['must_fix'])
        rep['counts'][coll] = {}
        for r in recs:
            ref = '%s/%s' % (coll, (r.get('_file') or '')[:-5])
            st = r.get('status')
            rep['counts'][coll][st] = rep['counts'][coll].get(st, 0) + 1
            wrong = validate(r, cmap)
            rep['must_fix'] += ['%s: %s' % (ref, p) for p in wrong]
            r = R.typed(r, R.OPPORTUNITY if coll == 'opportunities' else R.HELP)[0]
            if st == 'review':
                rep['waiting_for_review'].append(ref)
            if st not in ('published', 'review'):
                continue
            nxt = parse_date((r.get('checks') or {}).get('next_check_by'))
            if nxt and nxt < today:
                (rep['must_fix'] if st == 'published' else rep['soon']).append(
                    '%s: its next check was due on %s' % (ref, nxt.isoformat()))
            elif nxt and nxt <= soon:
                rep['soon'].append('%s: next check due on %s' % (ref, nxt.isoformat()))
            if coll == 'opportunities':
                d = R.derive(r, today)
                dl = ((r.get('dates') or {}).get('deadline') or {}).get('date')
                if d['status'] == 'closed':
                    msg = '%s: the deadline (%s) has passed; archive it or add the next round' % (ref, dl)
                    (rep['must_fix'] if st == 'published' else rep['soon']).append(msg)
                elif dl and parse_date(dl) and parse_date(dl) <= soon:
                    rep['soon'].append('%s: deadline on %s' % (ref, dl))
            if links:
                for u in record_links(coll, r):
                    code, final = open_link(u, timeout)
                    if code != 200:
                        rep['links'].append('%s: %s answered %s' % (ref, u, code))
                    elif final.rstrip('/') != urllib.parse.unquote(u).rstrip('/'):
                        rep['links'].append('%s: %s now goes to %s (check it is the same page)' % (ref, u, final))

    for coll in ('learn', 'planner', 'apps'):
        for r in load(content, coll, rep['must_fix']):
            if r.get('status') == 'review':
                rep['waiting_for_review'].append('%s/%s' % (coll, (r.get('_file') or '')[:-5]))

    rep['setup'] = setup_list(content)
    rep['reading'] = reading.report(site or os.path.dirname(os.path.abspath(content)),
                                    load_json(os.path.join(content, 'site.json')).get('reading_level'))
    return rep


def reading_lines(found):
    def where(p):
        return p[0] + (' and %d more page%s' % (len(p) - 1, '' if len(p) == 2 else 's') if len(p) > 1 else '')

    def short(s):
        return s if len(s) <= 90 else s[:90].rsplit(' ', 1)[0] + '\u2026'
    long = ['%d words on %s: %s' % (s['words'], where(s['pages']), short(s['sentence'])) for s in found['long_sentences']]
    levels, limit = found['levels'], found['level']
    today = 'Today\'s %d longer texts run from level %d to %d; half of them are at %d or below.' % (
        len(levels), levels[-1], levels[0], levels[len(levels) // 2]) if levels else 'There is no text long enough to measure.'
    if not limit:
        return long, [], 'No level is set, so no text is compared with one. ' + today
    return long, ['level %d on %s: %s' % (p['level'], where(p['pages']), p['heading'] or 'before the first heading') for p in found['above_level']], \
        'None. ' + today


def setup_list(content):
    """Empty slots the site is built to hide until they are filled with something real and checked."""
    out = []
    site = load_json(os.path.join(content, 'site.json'))
    if not (site.get('contact') or {}).get('email'):
        out.append('Contact email: empty. Until it is set (or a public form is switched on), the Contact and Corrections pages and every link to them '
                   'stay off the site. Set contact.email in content/site.json once the address exists and someone reads it.')
    if not site.get('socials'):
        out.append('Social accounts: none listed. Add them to socials in content/site.json with the date you checked each one.')
    level = site.get('reading_level')
    if type(level) is not int or level < 1:
        out.append('Reading level: %s. The project lead decides the highest level a text on the site may have: set reading_level in content/site.json '
                   'to a whole number, about the years at school a reader needs. Until then no text is compared with one.' % (
                       'not set' if level is None else 'reading_level must be a whole number from 1, so it is not used'))
    media = load_json(os.path.join(content, 'team-media.json'))
    if not [c for c in media.get('clips') or [] if c.get('status') == 'published']:
        out.append('Team video: none. The video block stays hidden until a clip with recorded consent, captions and a transcript is added to content/team-media.json.')
    mods = {m['id']: m for m in load_json(os.path.join(content, 'modules.json'))['modules']}
    admin_area = bool(mods.get('admin-area', {}).get('enabled') and mods['admin-area'].get('status') == 'published')
    for mid in ('learn', 'planner', 'apps'):
        m = mods.get(mid) or {}
        if not (m.get('enabled') and m.get('status') == 'published'):
            out.append('%s: switched off (%s)' % (m.get('title', mid), m.get('switched_off_because', 'see content/modules.json')))
    for lang in load_json(os.path.join(content, 'search-words.json'))['languages'].values():
        if not (lang.get('checked_by') and parse_date(lang.get('checked_on'))):
            out.append('Search in %s: nobody has checked its words yet, so the search does not use them. Someone who reads %s well checks them in '
                       'content/search-words.json and writes their name in checked_by and the date in checked_on.' % (lang['name'], lang['name']))
    fdir = os.path.join(content, 'forms')
    if os.path.isdir(fdir):
        for fn in sorted(os.listdir(fdir)):
            if fn.endswith('.json') and not fn.startswith('_'):
                f = load_json(os.path.join(fdir, fn))
                if not (f.get('enabled') and f.get('status') == 'published'):
                    out.append('Form %s: not open to visitors (status %s, enabled %s). It also needs the forms server running.' % (
                        f.get('id', fn[:-5]), f.get('status'), str(bool(f.get('enabled'))).lower()))
    if admin_area:
        out.append('Listings: this check reads the files in content/opportunities/ only. Once they are brought into the database, the database copy of each listing is the one the site shows; Needs you (/account/listings/) and the server\'s daily check cover those.')
    gaps = os.path.join(content, 'help', '_gaps.json')
    if os.path.isfile(gaps):
        n = len(load_json(gaps).get('gaps') or [])
        if n:
            out.append('Local help: %d known gaps (no checked route yet). See content/help/_gaps.json.' % n)
    return out


def main(argv=None):
    ap = argparse.ArgumentParser(description='Check Altiora content. Changes nothing.',
                                 formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    ap.add_argument('--content', default=os.path.join(HERE, 'content'))
    ap.add_argument('--links', action='store_true', help='open every link in the records')
    ap.add_argument('--soon', type=int, default=14, help='days ahead that count as soon')
    ap.add_argument('--json', action='store_true')
    ap.add_argument('--site', default=None, help='the folder with the built pages')
    ap.add_argument('--today', default=None, help=argparse.SUPPRESS)
    a = ap.parse_args(argv)
    today = datetime.date.fromisoformat(a.today) if a.today else datetime.date.today()
    rep = check(a.content, today, a.soon, links=a.links, site=a.site)
    if a.json:
        print(json.dumps(rep, indent=1, ensure_ascii=False))
    else:
        def block(title, items, empty):
            print('\n' + title)
            print('\n'.join('  - ' + i for i in items) if items else '  ' + empty)
        print('Altiora content check, %s' % today.isoformat())
        for coll, c in rep['counts'].items():
            print('  %s: %s' % (coll, ', '.join('%d %s' % (n, s) for s, n in sorted(c.items())) or 'none'))
        block('Must fix before the next deploy', rep['must_fix'], 'Nothing.')
        block('To look at soon (due within %d days, or out of date but not published yet)' % a.soon, rep['soon'], 'Nothing.')
        block('Waiting for an editor (python3 tools/approve.py)', rep['waiting_for_review'], 'Nothing.')
        if a.links:
            block('Links', rep['links'], 'Every link answered.')
        long, hard, none = reading_lines(rep['reading'])
        n = rep['reading']['pages']
        block('Sentences over %d words (%s read; whoever decides the words decides whether to change them)' % (
            reading.LONG, '1 built page' if n == 1 else '%d built pages' % n), long, 'None.' if n else 'No built pages found here: run python3 build.py first.')
        block('Text above reading level %d' % rep['reading']['level'] if rep['reading']['level'] else 'Reading level', hard, none)
        block('Setup list (not shown to visitors until filled)', rep['setup'], 'Everything is filled.')
    return 1 if rep['must_fix'] else 0


if __name__ == '__main__':
    sys.exit(main())
