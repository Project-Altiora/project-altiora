"""Builds every page except the home page, and the small links the programmes page gets.

load() reads content/ into one context. home_slots() returns the links and data the programmes page
(src/shell.html) needs. build_pages() writes the other pages. check_output() scans what was written for leaks
(records waiting for review, editor notes) and broken internal links."""
import datetime, json, os, re

from . import records as R
from .util import h, js_json, load_json, today as today_of

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC = os.path.join(HERE, 'static')
MANIFEST = '.altiora-build.json'
SECTOR_LABEL = {'health': 'Health', 'knowledge': 'Knowledge', 'opportunity': 'Opportunity'}
LOGO = os.path.join(HERE, 'src', 'media', 'logo')   # the official logo: full-mark.png (headers), icon.png, full.jpg


class ContentError(Exception):
    pass


def _visible(status, preview):
    return status == 'published' or (preview and status == 'review')


def load(content_dir, src, preview=False, today=None, enable=()):
    """Read and check everything in content/. Raises ContentError listing every problem found."""
    day = today_of(today)
    problems = []
    site = load_json(os.path.join(content_dir, 'site.json'))
    modules = sorted(load_json(os.path.join(content_dir, 'modules.json'))['modules'], key=lambda m: m.get('order', 999))
    env_enable = [x for x in os.environ.get('ALTIORA_ENABLE', '').split(',') if x]
    for m in modules:
        m['on'] = (m.get('enabled') or m['id'] in enable or m['id'] in env_enable) and _visible(m.get('status'), preview or m['id'] in enable or m['id'] in env_enable)
    mods = {m['id']: m for m in modules}
    countries = load_json(os.path.join(content_dir, 'countries.json'))['countries']
    cmap = {c['code']: c for c in countries}
    legacy = load_json(os.path.join(content_dir, 'legacy-routes.json'))['routes']

    opps = []
    for r in R.load_dir(os.path.join(content_dir, 'opportunities')):
        for p in R.validate_opportunity(r, cmap):
            problems.append('opportunities/%s: %s' % (r.get('_file'), p))
        if r.get('_file') != '%s.json' % r.get('id'):
            problems.append('opportunities/%s: the file name must be the id followed by .json' % r.get('_file'))
        r['derived'] = R.derive(r, day)
        r['in_review'] = r.get('status') == 'review'
        if _visible(r.get('status'), preview):
            opps.append(r)
    helps = []
    for r in R.load_dir(os.path.join(content_dir, 'help')):
        for p in R.validate_help(r, cmap):
            problems.append('help/%s: %s' % (r.get('_file'), p))
        r['in_review'] = r.get('status') == 'review'
        if _visible(r.get('status'), preview):
            helps.append(r)
    apps = [a for a in R.load_dir(os.path.join(content_dir, 'apps')) if _visible(a.get('status'), preview)]

    with open(os.path.join(src, 'data', 'scholars.json'), encoding='utf-8') as f:
        scholars = json.load(f)
    members = {m['id']: m for m in R.load_dir(os.path.join(content_dir, 'members'))}
    team = []
    for s in scholars:
        m = members.get(s['id'])
        person = dict(s)
        person['statement'] = ''
        if m and _visible(m.get('status'), preview):
            for k in ('name', 'bio', 'statement', 'photo', 'photo_small'):
                if m.get(k):
                    person[k] = m[k]
            person['in_review'] = m.get('status') == 'review'
            person['profile'] = True
        team.append(person)
    known = {s['id'] for s in scholars}
    for mid, m in members.items():
        if mid not in known and m.get('name') and _visible(m.get('status'), preview):
            person = {'id': mid, 'focus': [], 'statement': '', 'profile': True}
            for k in ('name', 'bio', 'statement', 'photo', 'photo_small'):
                if m.get(k):
                    person[k] = m[k]
            person['in_review'] = m.get('status') == 'review'
            team.append(person)
    media_file = os.path.join(content_dir, 'team-media.json')
    clips = [c for c in (load_json(media_file).get('clips', []) if os.path.exists(media_file) else [])
             if _visible(c.get('status'), preview) and c.get('consent_recorded_on') and (c.get('file') or c.get('youtube_id'))]

    areas = {}
    for k in SECTOR_LABEL:
        for a in load_json(os.path.join(src, 'data', k + '.json')):
            areas[k + '/' + a['slug']] = dict(a, sector=k)
    for old, v in legacy.items():
        if v['to'] not in areas:
            problems.append('legacy-routes.json: %s points to %s, which is not a programme page' % (old, v['to']))

    forms_dir = os.path.join(content_dir, 'forms')
    forms = []
    if os.path.isdir(forms_dir):
        from . import forms as F
        for f in R.load_dir(forms_dir):
            for p in F.validate_config(f):
                problems.append('forms/%s: %s' % (f.get('_file'), p))
            forms.append(f)
    if problems:
        raise ContentError('\n'.join(problems))
    return {'site': site, 'modules': modules, 'mods': mods, 'countries': countries, 'cmap': cmap, 'legacy': legacy,
            'opps': opps, 'help': helps, 'apps': apps, 'team': team, 'clips': clips, 'areas': areas, 'forms': forms,
            'preview': preview, 'today': day, 'content_dir': content_dir, 'src': src,
            'help_gaps': load_json(os.path.join(content_dir, 'help', '_gaps.json')) if os.path.exists(os.path.join(content_dir, 'help', '_gaps.json')) else {}}


def on(ctx, mid):
    m = ctx['mods'].get(mid)
    return bool(m and m['on'])


def link(ctx, mid, prefix):
    m = ctx['mods'][mid]
    return prefix + m['route']


# ---------------------------------------------------------------- home page slots

def home_slots(ctx, asset, prefix=''):
    """The small additions the programmes page (src/shell.html) gets, all generated from modules.json.

    prefix leads from the page's folder to the site's top (programmes/ needs '../')."""
    nav = ''.join('<a href="%s%s"%s>%s</a>' % (h(prefix), h(m['route']), ' class="nav-start"' if m['id'] == 'start' else '', h(m['title']))
                  for m in sorted([m for m in ctx['modules'] if m['on'] and m.get('nav') and m.get('route')], key=lambda m: -m['order']))
    slots = {'<!--NAV-LINKS-->': nav}
    for k in SECTOR_LABEL:
        card = sector = ''
        for m in ctx['modules']:
            if not m['on'] or not m.get('route'):
                continue
            if 'card:' + k in m.get('home_links', []):
                card = '<a class="card-more" href="%s%s">%s</a>' % (h(prefix), h(m['route']), h(m['title']))
            if 'sector:' + k in m.get('home_links', []):
                sector = '<a class="btn" href="%s%s">%s</a>' % (h(prefix), h(m['route']), h(m['title']))
        slots['<!--CARD-LINK:%s-->' % k] = card
        slots['<!--SECTOR-LINK:%s-->' % k] = sector
    slots['<!--FOOTER-LINKS-->'] = footer_links(ctx, prefix)
    slots['/*LEGACY*/{}'] = js_json({k: {'to': v['to'], 'note': v['note']} for k, v in ctx['legacy'].items()})
    # scholars on the programmes page get an approved onboarding photo, if one exists
    # only members with an approved profile appear there
    home = []
    for p in ctx['team']:
        if not p.get('profile'):
            continue
        q = {'name': p['name'], 'bio': p.get('bio', ''), 'statement': p.get('statement', ''), 'focus': p['focus']}
        photo = p.get('photo_small') or p.get('photo')
        if photo:
            q['photo'] = asset(os.path.join(HERE, photo), prefix) if not photo.startswith(('http', 'data:')) else photo
        home.append(q)
    ctx['home_scholars'] = home
    return slots


def footer_links(ctx, prefix):
    items = [m for m in ctx['modules'] if m['on'] and m.get('footer') and m.get('route')]
    if not items:
        return ''
    return '<nav class="foot-links" aria-label="Site">' + ''.join(
        '<a href="%s%s">%s</a>' % (h(prefix), h(m['route']), h(m['title'])) for m in items) + '</nav>'


# ---------------------------------------------------------------- shared layout

def layout(ctx, assets, route, title, body, description='', scripts=(), data=None, sector=None, active=None, noindex=False, prefix=None):
    depth = route.count('/') if route else 0
    if prefix is None:
        prefix = '../' * depth
    site = ctx['site']
    css = assets['css']
    nav = ''.join('<a href="%s#%s" data-sector="%s"><i></i>%s</a>' % (prefix or './', k, k, v) for k, v in SECTOR_LABEL.items())
    nav += '<a href="%s#explore">What we do</a>' % (prefix or './')
    for m in sorted([m for m in ctx['modules'] if m['on'] and m.get('nav') and m.get('route')], key=lambda m: -m['order']):
        cur = ' aria-current="page"' if m['id'] == active else ''
        cls = ' class="nav-start"' if m['id'] == 'start' else ''
        nav += '<a href="%s%s"%s%s>%s</a>' % (prefix, h(m['route']), cls, cur, h(m['title']))
    preview = '<div class="preview-bar" role="note">Preview build: listings marked &ldquo;Waiting for review&rdquo; are not on the public site yet.</div>' if ctx['preview'] else ''
    canonical = site.get('base_url', '').rstrip('/') + '/' + route if site.get('base_url') else ''
    data_tag = '<script type="application/json" id="page-data">%s</script>' % js_json(data) if data is not None else ''
    script_tags = ''.join('<script src="%s%s" defer></script>' % (prefix, assets[s]) for s in scripts)
    full_title = '%s · %s' % (title, site['name']) if title else '%s — %s' % (site['name'], site.get('motto', ''))
    return '''<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%(title)s</title>
<meta name="description" content="%(desc)s">
<meta name="theme-color" content="#FFF8F7">
%(robots)s%(canonical)s<meta property="og:type" content="website">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<link rel="icon" type="image/png" href="%(prefix)s%(icon)s">
<link rel="apple-touch-icon" href="%(prefix)s%(icon)s">
<link rel="preload" href="%(prefix)s%(font)s" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="%(prefix)s%(css)s">
<script>document.documentElement.classList.add('js')</script>
</head>
<body%(sector)s>
%(preview)s<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap">
    <a class="brand" href="%(home)s"><img class="brand-mark" src="%(prefix)s%(mark)s" alt="" width="44" height="30"> Project Altiora <em>Ad Altiora</em></a>
    <nav class="nav" aria-label="Main">%(nav)s</nav>
  </div>
</header>
<main id="main" tabindex="-1">
%(body)s
</main>
<footer>
  <div class="wrap">
    <img class="foot-logo" src="%(prefix)s%(logo)s" alt="Project Altiora logo: a flowing letter A with a star over painted mountains, with the words towards higher" width="200" height="200" loading="lazy">
    <div class="foot-mark">Project Altiora</div>
    <div class="foot-motto">Ad Altiora</div>
    %(foot)s
    <div class="foot-row">
      <div>%(aff)s</div>
      <div>%(disc)s</div>
    </div>
  </div>
</footer>
%(data)s%(scripts)s
</body>
</html>
''' % {'title': h(full_title), 'desc': h(description or site.get('disclaimer', '')), 'icon': assets['logo_icon'], 'mark': assets['logo_mark'], 'logo': assets['logo_full'], 'prefix': prefix,
       'font': assets['font'], 'css': css, 'sector': ' data-sector="%s"' % sector if sector else '', 'preview': preview,
       'home': prefix or './', 'nav': nav, 'body': body, 'foot': footer_links(ctx, prefix),
       'aff': h(site.get('affiliation', '')), 'disc': h(site.get('disclaimer', '')), 'data': data_tag, 'scripts': script_tags,
       'robots': '<meta name="robots" content="noindex">\n' if (noindex or ctx['preview']) else '',
       'canonical': '<link rel="canonical" href="%s">\n' % h(canonical) if canonical and not noindex else ''}


def head(title, lede='', crumbs=(), eyebrow=''):
    crumb = ''
    if crumbs:
        crumb = '<nav class="crumb" aria-label="You are here">' + '<span aria-hidden="true">/</span>'.join(
            ('<a href="%s">%s</a>' % (h(u), h(t)) if u else '<span aria-current="page">%s</span>' % h(t)) for t, u in crumbs) + '</nav>'
    return '<div class="page-head"><div class="wrap">%s%s<h1 class="page-title">%s</h1>%s</div></div>' % (
        crumb, '<p class="eyebrow" style="margin-top:18px">%s</p>' % h(eyebrow) if eyebrow else '', h(title),
        '<p class="lede">%s</p>' % lede if lede else '')


# ---------------------------------------------------------------- build

def static_assets(ctx, asset):
    """Shared CSS and scripts, fingerprinted. The CSS refers to the fonts by their fingerprinted names."""
    a = {}
    fonts = os.path.join(ctx['src'], 'media', 'fonts')
    css = open(os.path.join(STATIC, 'site.css'), encoding='utf-8').read()
    css = css.replace('/*INCLUDE:avatar.css*/\n', open(os.path.join(STATIC, 'avatar.css'), encoding='utf-8').read())
    for n in ('instrument-serif-regular', 'instrument-serif-italic', 'instrument-sans-variable'):
        url = asset(os.path.join(fonts, n + '.woff2'))
        a['font:' + n] = url
        css = css.replace('/*FONT:%s*/' % n, url.split('/')[-1])
    a['font'] = a['font:instrument-sans-variable']
    a['css'] = asset.add_bytes('site.css', css.encode('utf-8'))
    for key, name in (('logo_mark', 'full-mark.png'), ('logo_icon', 'icon.png'), ('logo_full', 'full.jpg')):
        a[key] = asset(os.path.join(LOGO, name))
    for n in sorted(os.listdir(STATIC)):
        if n.endswith('.js'):
            with open(os.path.join(STATIC, n), 'rb') as f:
                a[n] = asset.add_bytes(n, f.read())
    return a


def write(out, rel, text, written):
    path = os.path.join(out, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = text.encode('utf-8') if isinstance(text, str) else text
    with open(path + '.tmp', 'wb') as f:
        f.write(data)
    os.replace(path + '.tmp', path)
    written.append(rel)


def build_pages(ctx, out, asset, extra=()):
    """Write every page other than the home page. extra: (path, text) pages built elsewhere (build.py)."""
    from . import pages
    assets = static_assets(ctx, asset)
    written = []
    for rel, text in pages.all_pages(ctx, assets, asset, extra):
        write(out, rel, text, written)
    # remove pages an earlier build wrote that are no longer part of the site (a module switched off)
    man = os.path.join(out, MANIFEST)
    if os.path.exists(man):
        for rel in load_json(man).get('files', []):
            if rel not in written and os.path.exists(os.path.join(out, rel)):
                os.remove(os.path.join(out, rel))
                d = os.path.dirname(os.path.join(out, rel))
                while d != out and os.path.isdir(d) and not os.listdir(d):
                    os.rmdir(d)
                    d = os.path.dirname(d)
    with open(man, 'w') as f:
        json.dump({'files': sorted(written), 'preview': ctx['preview']}, f, indent=0)
    return written


HREF_RE = re.compile(r'''(?:href|src)="([^"#?]*)(?:[?#][^"]*)?"''')


def check_output(ctx, out, files):
    """Look through what was written for anything that must not be public, and for broken links."""
    problems = []
    content = ctx['content_dir']
    forbidden = {}
    if not ctx['preview']:
        for sub in ('opportunities', 'help', 'apps'):
            for r in R.load_dir(os.path.join(content, sub)):
                if r.get('status') != 'published' and r.get('id'):
                    # an unpublished record's own page or data must not appear
                    forbidden['"%s"' % r['id']] = '%s/%s is not published' % (sub, r['_file'])
                    forbidden['/%s/' % r['id']] = '%s/%s is not published' % (sub, r['_file'])
        # a member profile still waiting for review: its words and picture must not appear
        for r in R.load_dir(os.path.join(content, 'members')):
            if r.get('status') != 'published':
                for k in ('statement', 'bio'):
                    if len(r.get(k) or '') >= 20:
                        forbidden[r[k][:60]] = 'the unapproved profile members/%s' % r['_file']
                for k in ('photo', 'photo_small'):
                    if r.get(k):
                        forbidden[os.path.splitext(os.path.basename(r[k]))[0]] = 'the unapproved picture in members/%s' % r['_file']
    for sub in ('opportunities', 'help'):
        for r in R.load_dir(os.path.join(content, sub)):
            note = (r.get('editor_notes') or '').strip()
            if len(note) >= 24:
                forbidden[note[:60]] = 'the editor notes of %s/%s' % (sub, r['_file'])
    texts = {}
    for rel in files:
        p = os.path.join(out, rel)
        if rel.endswith(('.html', '.json', '.xml', '.ics', '.txt', '.js', '.css')) and os.path.exists(p):
            texts[rel] = open(p, encoding='utf-8', errors='replace').read()
    for rel, t in texts.items():
        for needle, why in forbidden.items():
            if needle in t:
                problems.append('%s contains %s (%s)' % (rel, needle[:40], why))
    for rel, t in texts.items():
        if not rel.endswith('.html'):
            continue
        base = os.path.dirname(rel)
        for m in HREF_RE.finditer(t):
            u = m.group(1)
            if not u or "'+" in u or u.startswith(('http:', 'https:', 'mailto:', 'tel:', 'data:', 'blob:', '/')):
                continue
            target = os.path.normpath(os.path.join(out, base, u))
            if u.endswith('/'):
                target = os.path.join(target, 'index.html')
            if not os.path.exists(target) and not (u.startswith('frames/') or '/frames/' in u):
                problems.append('%s links to %s, which was not built' % (rel, u))
    return problems
