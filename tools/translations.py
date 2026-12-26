#!/usr/bin/env python3
"""What still needs translating, and which translations no page uses any more.

    python3 tools/translations.py             a count for each language
    python3 tools/translations.py es          the English that has no Spanish yet, as JSON to fill in
    python3 tools/translations.py --unused    translations whose English is not on the site today (some only show with certain
                                              listings, so check before deleting one)

The words are in content/i18n/<code>.json. EDITING.md ("Languages") explains how to add and check them."""
import datetime
import json
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)


MARK = '\u00a7'      # stands for words that belong to a provider or a member, which stay as they were written
MODULES = ('deadlines', 'student-costs', 'help-without-call', 'language-filter')
WORD = re.compile(r"'((?:[^'\\]|\\.)*)'")


def every_kind(ctx):
    """Listings, a service and members that never existed, made so that every sentence the site can say about one is said.
    They are built in memory to see which words lack a translation, and thrown away."""
    from altiora import pages, records as R
    day = lambda n: (ctx['today'] + datetime.timedelta(days=n)).isoformat()
    deadline = lambda n: {'date': day(n), 'time': '23:59', 'tz': 'Europe/London'}
    base = {'title': MARK, 'summary': MARK, 'provider': {'name': MARK, 'url': 'https://example.org/'}, 'type': 'programme', 'format': 'online',
            'apply_url': 'https://example.org/', 'source_url': 'https://example.org/', 'status': 'published', 'evidence': [], 'in_review': False}
    costs = lambda word, **x: {k: dict({'status': word}, **x) for k in R.COST_KEYS + R.MORE_COSTS}
    kinds = [{'type': t} for t in R.TYPE_LABEL]
    kinds += [{'residence': {'mode': m, 'countries': ['EG', 'QA']}, 'nationality': {'mode': n, 'countries': ['EG', 'QA']}}
              for m in ('any', 'list', 'unknown') for n in ('any', 'list', 'unknown', 'same-as-residence')]
    kinds += [{'audience': {'age_min': a, 'age_max': b}} for a, b in ((12, 17), (18, None), (None, 25), (None, None))]
    kinds += [{'format': f, 'location': x} for f in ('in-person', 'hybrid') for x in ({'countries': ['EG'], 'city': MARK}, {'countries': ['EG', 'QA']}, {})]
    kinds += [{'costs': costs(w, **x), 'fee_waiver': {'available': v}} for v in ('yes', 'conditional', 'no', 'unknown', 'not-applicable')
              for w, x in (('none', {}), ('required', {'amount': 10}), ('required', {}), ('unknown', {}), ('covered', {}), ('not-applicable', {}))]
    kinds += [{'costs': dict(costs('unknown'), application={'status': 'none'})}]
    kinds += [{'costs': dict(costs('none'), **{k: {'status': 'required'}})} for k in R.COST_KEYS + R.MORE_COSTS]
    kinds += [{'languages': ['en']}, {'interests': sorted(R.INTERESTS) if hasattr(R, 'INTERESTS') else []}]
    kinds += [{'funding': {'type': t, 'paid_as': w, 'covers': c}} for t in ('full', 'partial', 'none', 'unknown')
              for w in ('upfront', 'direct', 'reimbursement', 'unknown') for c in ([], ['tuition'], ['tuition', 'stipend', 'travel', 'lodging'])]
    kinds += [{'dates': d} for d in ({'deadline': deadline(40)}, {'deadline': deadline(-9)}, {'deadline': deadline(40), 'opens': day(9), 'starts': day(90)},
                                     {'opens': day(9)}, {'rolling': True}, {})]
    kinds += [{'checks': c} for c in ({'human_checked_on': day(-3), 'next_check_by': day(60)}, {'research_checked_on': day(-3)})]
    kinds += [{'type': 'volunteering', 'volunteer': x} for x in ({}, {k: MARK for _, k in pages.ROLE_ROWS})]
    out = []
    for n, kind in enumerate(kinds):
        r = json.loads(json.dumps(dict(base, id='kind-%d' % n, **kind)))
        r['checks'] = r.get('checks') or {'research_checked_on': day(-3)}
        out.append(dict(r, derived=R.derive(r, ctx['today'], ctx['now'])))
    service = {'name': MARK, 'provider': MARK, 'service_area': MARK, 'what_it_offers': MARK, 'eligibility': MARK, 'hours': MARK, 'languages': ['en'],
               'cost': 'free', 'audience': 'refugees and asylum-seekers',
               'source_url': 'https://example.org/', 'checks': {'human_checked_on': day(-3)}, 'status': 'published', 'in_review': False,
               'contact_routes': [{'type': t, 'value': v, 'label': MARK} for t, v in (('phone', '112'), ('web', 'https://example.org/'), ('email', 'a@example.org'))]}
    service['contact_routes'] += [{'type': t, 'value': '112', 'label': MARK} for t in R.ROUTES if t not in ('phone', 'web', 'email')]
    member = {'statement': MARK, 'profile': True, 'name': MARK, 'bio': MARK, 'activities': [MARK], 'email_shown': True,
              'links': [{'url': 'https://example.org/', 'kind': 'Website'}], 'focus': [{'programme': k} for k in ctx['areas']]}
    people = [dict(member, id='kind-%s' % role, roles=[role]) for role in ('founder', 'executive', 'head')]
    people += [dict(member, id='kind-a', roles=[]), dict(member, id='kind-b', roles=[], focus=[])]
    ctx.update(opps=out, team=people,
               help=[dict(service, id='kind-%s-%s' % (n, c.lower()), need=n, country=c) for n in R.NEEDS for c in ('EG', 'GLOBAL')])
    return ctx


def reachable(content, folder, address):
    """The same content with this contact address, which brings the contact and corrections pages and every link to them,
    or with none, which leaves them out."""
    copy = os.path.join(folder, 'content')
    shutil.copytree(content, copy)
    path = os.path.join(copy, 'site.json')
    with open(path, encoding='utf-8') as f:
        words = json.load(f)
    words['contact']['email'] = address
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(words, f)
    return copy


def spoken(scripts):
    """Every sentence a script hands to T(), both of them where a condition picks one."""
    out = set()
    for m in re.finditer(r'\bT\(', scripts):
        at, depth = m.end(), 0
        while depth or scripts[at] not in ',)':
            if scripts[at] == "'":
                at = WORD.match(scripts, at).end()
                continue
            depth += {'(': 1, '[': 1, ')': -1, ']': -1}.get(scripts[at], 0)
            at += 1
        first = scripts[m.end():at]
        out |= set(WORD.findall(first.split('?', 1)[-1] if not first.startswith("'") else first))
    return out


def survey(content=None, codes=()):
    """Build every page without keeping it: as the site is today, then with every kind of listing, service and member and no
    contact address, then with an address and every module that is ready but off. Return the languages with what each one
    missed and used."""
    import build
    from altiora import i18n, pages, site
    built = []
    content = content or os.path.join(HERE, 'content')
    for full, more, address in ((False, False, None), (True, False, ''), (True, True, 'a@example.org')):
        with tempfile.TemporaryDirectory() as out:
            ctx = site.load(content if address is None else reachable(content, out, address), src=os.path.join(HERE, 'src'), enable=MODULES if more else ())
            ctx = every_kind(ctx) if full else ctx
            asset = build.Assets(os.path.join(out, 'site'))
            built.append((ctx, [('index.html', build.build_home(asset, ctx))] + pages.all_pages(ctx, site.static_assets(ctx, asset), asset)))
    scripts = i18n.public_scripts(site.STATIC)
    text = ''.join(scripts.values())
    said = spoken(text) | {w for _, w in re.findall(r"(LABEL = \{|: )'([A-Z][^']+)'", ''.join(re.findall(r"LABEL = \{[^}]*\}", text)))}
    used, langs = {}, [x for x in ctx['languages'] if x.code in codes or not codes]
    for lang in langs:
        seen = used[lang.code] = set()
        find, part = lang.find, lang.part

        def whole(text, deep=0, find=find, seen=seen):
            seen.add(text)
            return find(text, deep)

        def inside(text, deep=0, part=part, lang=lang):       # words in a blank, such as "tuition, travel" in "covers {}"
            lang.missing |= {x for x in ([text] if lang.find(text) else i18n.LISTED.split(text)) if lang.find(x) is None and i18n.LETTER.search(x)}
            return part(text, deep)
        lang.find, lang.part = whole, inside
        for ctx, made in built:
            i18n.pages(dict(ctx, languages=[lang]), made, scripts)
        for w in said:
            lang.get(w.replace("\\'", "'").replace('\\u201c', '“').replace('\\u201d', '”'))
        lang.missing -= {'London', 'Neyhandah Weekes', 'example.org', 'a@example.org', built[0][0]['site']['contact']['email'], 'English'}
        lang.missing = {x for x in lang.missing if not re.fullmatch('[IVX]+', i18n.MARK.sub('', x))}
    return langs, used


def main(argv):
    langs, used = survey(codes=[x for x in argv if not x.startswith('-')])
    if '--unused' in argv:
        for l in langs:
            match = lambda k: k in used[l.code] or any(re.fullmatch(re.escape(k).replace(r'\{\}', '.+?'), t, re.S) for t in used[l.code]) if '{}' in k else k in used[l.code]
            for k in sorted(k for k in l.strings if not match(k)):
                print(l.code, '|', k)
        return 0
    for l in langs:
        if l.code in argv:
            print(json.dumps({k: '' for k in sorted(l.missing)}, ensure_ascii=False, indent=1))
        elif not argv:
            print('%-3s %-20s %4d translated, %3d missing%s' % (l.code, l.name, len(l.strings), len(l.missing), '' if l.reviewed_by else ', not checked by a person yet'))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
