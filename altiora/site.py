"""Builds every page except the home page.

load() reads content/ and src/data/ into one context. layout() is the shared page frame in the V4 design
(header, phone menu, footer). build_pages() writes the pages. check_output() scans what was written for
leaks (records waiting for review, editor notes) and broken internal links."""
import datetime, glob, html, json, os, re

from . import arabic, i18n
from . import records as R
from .shapes import MEMBER, typed
from .team import arrange, founder, roles_of
from .util import h, js_json, load_json, parse_date, today as today_of

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATIC = os.path.join(HERE, 'static')
MANIFEST = '.altiora-build.json'
SECTOR_LABEL = {'health': 'Health', 'knowledge': 'Knowledge', 'opportunity': 'Opportunity'}
HEADER = os.path.join(HERE, 'src', 'header')
LOGO = os.path.join(HERE, 'src', 'media', 'logo')   # the official logo: icon.png (tab icon) and the other official files
LOGO_MASK = os.path.join(HERE, 'src', 'media', 'home', 'logo-mask.svg')   # the header logo, the file the home page uses


class ContentError(Exception):
    pass


def _visible(status, preview):
    return status == 'published' or (preview and status == 'review')


def public_forms(forms):
    return [f for f in forms if f.get('mode') == 'public' and f.get('target') == 'submissions' and f.get('enabled') is True
            and f.get('status') == 'published']


def load_modules(content_dir, preview=False, enable=()):
    modules = sorted(load_json(os.path.join(content_dir, 'modules.json'))['modules'], key=lambda m: m.get('order', 999))
    env_enable = [x for x in os.environ.get('ALTIORA_ENABLE', '').split(',') if x]
    for m in modules:
        m['on'] = (m.get('enabled') or m['id'] in enable or m['id'] in env_enable) and _visible(m.get('status'), preview or m['id'] in enable or m['id'] in env_enable)
    return modules, {m['id']: m for m in modules}


def search_words(content_dir, preview=False):
    words = load_json(os.path.join(content_dir, 'search-words.json'))
    ready = {k: v for k, v in words['languages'].items() if preview or (v.get('checked_by') and parse_date(v.get('checked_on')))}
    return {'languages': {k: {x: v[x] for x in v if x not in ('name', 'checked_by', 'checked_on')} for k, v in ready.items()},
            'countries': {code: {k: names[k] for k in ready} for code, names in words['countries'].items()}}


def language_names(content_dir):
    known = {}
    for x in load_json(os.path.join(content_dir, 'languages.json'))['languages']:
        for word in [x['code'], x['name']] + x['aliases']:
            known[word.casefold()] = (x['code'], x['name'])
    return known


def listing_context(content_dir, preview=False):
    modules, mods = load_modules(content_dir, preview)
    countries = load_json(os.path.join(content_dir, 'countries.json'))['countries']
    return {'modules': modules, 'mods': dict(mods, corrections={'on': False}), 'countries': countries, 'cmap': {c['code']: c for c in countries},
            'language_names': language_names(content_dir), 'today': datetime.date.today(), 'now': datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)}


def load(content_dir, src, preview=False, today=None, enable=(), without=()):
    """Read and check everything in content/. Raises ContentError listing every problem found. without: records to
    leave out, as opportunities/<file>, help/<file> or members/<file>."""
    day = today_of(today)
    now = R.noon(day) if today else datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)
    problems = []
    site = load_json(os.path.join(content_dir, 'site.json'))
    modules, mods = load_modules(content_dir, preview, enable)
    countries = load_json(os.path.join(content_dir, 'countries.json'))['countries']
    cmap = {c['code']: c for c in countries}
    legacy = load_json(os.path.join(content_dir, 'legacy-routes.json'))['routes']

    def records(sub):
        return R.load_dir(os.path.join(content_dir, sub), problems, without)

    opps = []
    for r in records('opportunities'):
        found = R.validate_opportunity(r, cmap)
        if r.get('_file') != '%s.json' % r.get('id'):
            found.append('the file name must be the id followed by .json')
        if found:
            problems += ['opportunities/%s: %s' % (r['_file'], p) for p in found]
            continue
        r['derived'] = R.derive(r, day, now, on({'mods': mods}, 'student-costs'))
        r['in_review'] = r.get('status') == 'review'
        if _visible(r.get('status'), preview):
            opps.append(r)
    helps = []
    for r in records('help'):
        found = R.validate_help(r, cmap)
        if found:
            problems += ['help/%s: %s' % (r['_file'], p) for p in found]
            continue
        r['in_review'] = r.get('status') == 'review'
        if _visible(r.get('status'), preview):
            helps.append(r)
    apps = [a for a in records('apps') if _visible(a.get('status'), preview)]

    members = {}
    for m in records('members'):
        m, found = typed(m, MEMBER)
        if not found and not m.get('id'):
            found = ['id is missing']
        if found:
            problems += ['members/%s: %s' % (m['_file'], p) for p in found]
            continue
        members[m['id']] = m
    team, lead = [], founder(content_dir)
    shown = arrange([m for m in members.values() if m.get('name') and _visible(m.get('status'), preview)], lead)[0]
    roles = roles_of(shown, {m['id']: m.get('roles') or [] for m in members.values()}, lead)
    for m in shown:
        person = {'id': m['id'], 'file': m['_file'], 'focus': m['focus'] if isinstance(m.get('focus'), list) else [], 'roles': roles[m['id']], 'statement': '', 'profile': True}
        for k in ('name', 'bio', 'statement', 'photo', 'photo_small', 'activities', 'links', 'email_shown', 'contact_open'):
            if m.get(k):
                person[k] = m[k]
        person['in_review'] = m.get('status') == 'review'
        team.append(person)
    media_file = os.path.join(content_dir, 'team-media.json')
    clips = [c for c in (load_json(media_file).get('clips', []) if os.path.exists(media_file) else [])
             if _visible(c.get('status'), preview) and c.get('consent_recorded_on') and (c.get('file') or c.get('youtube_id'))]
    problems += ['team-media.json: the clip %s needs captions and a transcript, as the Accessibility page promises' % c.get('id')
                 for c in clips if c.get('file') and not (c.get('captions') and c.get('transcript'))]

    areas = {}
    for a in load_json(os.path.join(src, 'data', 'programmes.json'))['programmes']:
        if a.get('sector') not in SECTOR_LABEL:
            problems.append('src/data/programmes.json: %s has no sector (health, knowledge or opportunity)' % a.get('slug'))
            continue
        areas[a['sector'] + '/' + a['slug']] = dict(a, key=a['sector'] + '/' + a['slug'])
    for old, v in legacy.items():
        if v['to'] not in areas:
            problems.append('legacy-routes.json: %s points to %s, which is not a programme page' % (old, v['to']))
    for mid, m in members.items():
        for f in m.get('focus') or [] if isinstance(m.get('focus'), list) else []:
            if not isinstance(f, dict) or (f.get('programme') and f['programme'] not in areas):
                problems.append('members/%s: a programme it lists is not a programme' % m.get('_file'))

    forms_dir = os.path.join(content_dir, 'forms')
    forms = []
    from . import forms as F
    if os.path.isdir(forms_dir):
        for f in records('forms'):
            for p in F.validate_config(f):
                problems.append('forms/%s: %s' % (f.get('_file'), p))
            forms.append(f)
    address = (site.get('contact') or {}).get('email')
    if address and not (isinstance(address, str) and F.EMAIL_RE.match(address)):
        problems.append('site.json: contact.email is not an email address')
    if not address and not public_forms(forms):
        for mid in ('contact', 'corrections'):
            if mid in mods:
                mods[mid]['on'] = False
    wording_file = os.path.join(content_dir, 'analytics-privacy.json')
    wording = load_json(wording_file) if os.path.exists(wording_file) else None
    a = mods.get('analytics')
    if a and a.get('enabled') and a.get('status') == 'published':
        if not wording or wording.get('status') != 'published' or not wording.get('approved_by'):
            problems.append('modules.json: analytics is switched on, but the privacy page wording in content/analytics-privacy.json '
                            'is not approved (status published, approved_by set). Statistics must not run while the privacy page '
                            'says the site has none.')
    if a and a['on'] and not wording:
        problems.append('content/analytics-privacy.json is missing, so the privacy page cannot describe the statistics.')
    legal = load_json(os.path.join(content_dir, 'legal.json'))
    if mods.get('climb') and mods['climb']['on'] and not preview and 'The Climb' not in json.dumps(legal.get('cookies', {})):
        problems.append('modules.json: The Climb is switched on, but the Cookies page does not say that it saves progress on the visitor\'s device. '
                        'Add a line naming The Climb to cookies in content/legal.json (docs/CLIMB.md has a draft).')
    for part in (x for page in legal.values() if isinstance(page, dict) for s in page['sections'] for x in [s] + [y for b in s['body'] for y in (b if isinstance(b, list) else [b])]):
        if isinstance(part, dict) and part.get('only', 'contact').removeprefix('no-') not in ('cloudflare', 'contact'):
            problems.append('content/legal.json: "only" can be cloudflare, no-cloudflare, contact or no-contact, not "%s".' % part['only'])
    spoken = mods.get('search-languages')
    words = search_words(content_dir, preview) if spoken and spoken['on'] else None
    if words and not words['languages']:
        spoken['on'] = False
    if problems:
        raise ContentError('\n'.join(problems))
    return {'heights': load_json(os.path.join(content_dir, 'heights.json'))['metres'], 'languages': i18n.languages(content_dir), 'language_names': language_names(content_dir), 'analytics_privacy': wording, 'search_words': words, 'legal': legal, 'site': site, 'modules': modules, 'mods': mods, 'countries': countries, 'cmap': cmap, 'legacy': legacy,
            'opps': opps, 'help': helps, 'apps': apps, 'team': team, 'team_words': load_json(os.path.join(content_dir, 'team.json')), 'clips': clips, 'areas': areas, 'forms': forms,
            'preview': preview, 'without': tuple(without), 'today': day, 'now': now, 'content_dir': content_dir, 'src': src,
            'help_gaps': load_json(os.path.join(content_dir, 'help', '_gaps.json')) if os.path.exists(os.path.join(content_dir, 'help', '_gaps.json')) else {}}


def on(ctx, mid):
    m = ctx['mods'].get(mid)
    return bool(m and m['on'])


def link(ctx, mid, prefix):
    m = ctx['mods'][mid]
    return prefix + m['route']


def footer_links(ctx, prefix):
    items = [m for m in ctx['modules'] if m['on'] and m.get('footer') and m.get('route')]
    if not items:
        return ''
    links = [(m['route'], m['title']) for m in items]
    links.insert(1 if links and items[0]['id'] == 'start' else 0, ('programmes/', 'What we do'))
    return '<nav class="foot-links" aria-label="Site">' + ''.join(
        '<a href="%s%s">%s</a>' % (h(prefix), h(r), h(t)) for r, t in links) + '</nav>'


# ---------------------------------------------------------------- shared layout

ICON = lambda path, box='0 0 24 24': ('<svg viewBox="%s" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" '
                                     'stroke-linejoin="round" aria-hidden="true" focusable="false">%s</svg>' % (box, path))
ARROW_SVG = ICON('<path d="M2 12h19m-7-7 7 7-7 7"/>')       # the home page's arrow
NE_SVG = ICON('<path d="M5 19 19 5M6 5h13v13"/>')            # the home page's arrow to another page
MENU_SVG = ICON('<path d="M2 9h20M2 15h20"/>')


UNDER_START = ('opportunities', 'volunteer', 'help', 'learn', 'planner')


def nav_items(ctx, prefix, active=None):
    """The home page's six header links, in its order: the three foundations (each opens its view on the
    home page), What we do, Team and Start here. Each is (label, address, foundation or None, mark): the mark
    is what the header's sun stands under, the page itself or, on the pages Start here leads to, Start here."""
    home = prefix or './'
    page, here = ' aria-current="page"', ' class="here"'
    items = [(v, '%s#%s' % (home, k), k, '') for k, v in SECTOR_LABEL.items()]
    items.append(('What we do', prefix + 'programmes/', None, page if active == 'programmes' else ''))
    for mid in ('team', 'start'):
        m = ctx['mods'].get(mid)
        if m and m['on'] and m.get('route'):
            items.append((m['title'], prefix + m['route'], None, page if active == mid else here if mid == 'start' and active in UNDER_START else ''))
    return items


def layout(ctx, assets, route, title, body, description='', scripts=(), data=None, sector=None, active=None, noindex=False, prefix=None, head_extra='', night=False, styles=()):
    depth = route.count('/') if route else 0
    if prefix is None:
        prefix = '../' * depth
    site = ctx['site']
    items = nav_items(ctx, prefix, active)
    nav = ''.join('<a href="%s"%s>%s</a>' % (h(u), c, h(t)) for t, u, k, c in items)
    menu = ''.join('<a href="%s"%s><span>%s</span>%s</a>' % (h(u), c, h(t), ARROW_SVG) for t, u, k, c in items)
    preview = '<div class="preview-bar" role="note">Preview build: listings marked &ldquo;Waiting for review&rdquo; are not on the public site yet.</div>' if ctx['preview'] else ''
    canonical = site.get('base_url', '').rstrip('/') + '/' + route if site.get('base_url') else ''
    data_tag = '<script type="application/json" id="page-data">%s</script>' % js_json(data) if data is not None else ''
    if on(ctx, 'analytics'):
        scripts = list(scripts) + ['stats.js']
    script_tags = ''.join('<script src="%s%s" defer></script>' % (prefix, assets[s]) for s in ['header.js'] + (['arabic.js'] if scripts else []) + (['password.js'] if 'desk.js' in scripts else []) + list(scripts))
    full_title = '%s · %s' % (title, site['name']) if title else '%s — %s' % (site['name'], site.get('motto', ''))
    mark = next((i for i, (t, u, k, c) in enumerate(items) if c), None)
    place = title or site['name'] if mark is None else items[mark][0]
    return TEMPLATE % {
        'place': h(place), 'at': '' if mark is None else ' style="--at:%.4g"' % (mark / (len(items) - 1)), 'theme': THEMES.get(sector, '#ffc49c'),
        'night': ' data-tone="dark"' if night or sector == 'opportunity' else '', 'title': h(full_title), 'page': h(active or ''), 'desc': h(description or site.get('disclaimer', '')), 'icon': assets['logo_icon'], 'tab_icon': assets['tab_icon'], 'prefix': prefix,
        'font': assets['font'], 'font_display': assets['font:noto-serif-display-latin'], 'font_ru': assets['font:noto-serif-display-cyrillic'], 'css': assets['css'],
        'sector': ' data-sector="%s"' % sector if sector else '', 'preview': preview, 'head_extra': head_extra,
        'styles': ''.join('<link rel="stylesheet" href="%s%s">\n' % (h(prefix), assets[s]) for s in styles),
        'home': prefix or './', 'nav': nav, 'menu': menu, 'menu_icon': MENU_SVG, 'body': body, 'foot': footer_links(ctx, prefix),
        'byline': h(site.get('byline', '')), 'motto': h(site.get('motto', '')), 'disc': h(site.get('disclaimer', '')),
        'data': data_tag, 'scripts': script_tags,
        'robots': '<meta name="robots" content="noindex">\n' if (noindex or ctx['preview']) else '',
        'canonical': '<link rel="canonical" href="%s">\n' % h(canonical) if canonical and not noindex else ''}


THEMES = {'health': '#ffd9c6', 'knowledge': '#cfd9fb', 'opportunity': '#0b0a2a'}


# The phone menu is a details element, so it opens without JavaScript. src/header/menus.js closes it with
# Escape, a tap outside or a Tab past its last link, here and on the home page.
TEMPLATE = '''<!doctype html>
<html lang="en" dir="ltr"%(night)s>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%(title)s</title>
<meta name="description" content="%(desc)s">
<meta name="theme-color" content="%(theme)s">
%(robots)s%(canonical)s<meta property="og:type" content="website">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<link rel="icon" type="image/png" sizes="48x48" href="%(prefix)s%(tab_icon)s">
<link rel="apple-touch-icon" href="%(prefix)s%(icon)s">
<link rel="preload" href="%(prefix)s%(font_display)s" as="font" type="font/woff2" crossorigin data-decoration>
<link rel="preload" href="%(prefix)s%(font)s" data-ru="%(prefix)s%(font_ru)s" as="font" type="font/woff2" crossorigin data-decoration>
%(head_extra)s<link rel="stylesheet" href="%(prefix)s%(css)s">
%(styles)s<script>document.documentElement.classList.add('js');
var leaf=window.AbortController?new AbortController:{};
function hear(t,n,f,o){var m=document.getElementById('main');t.addEventListener(n,function(e){if(m.isConnected)f(e)},Object.assign({signal:leaf.signal},o))}
function T(s){var e,a=arguments,i=0;if(!T.m){e=document.getElementById('i18n');T.m=e?JSON.parse(e.textContent):{}}return(T.m[s]||s).replace(/\\{(\\d*)\\}/g,function(x,n){return a[n?+n:++i]})}</script>
</head>
<body%(sector)s data-page="%(page)s">
%(preview)s<a class="skip" href="#main">Skip to content</a>
<header class="top bar">
  <a class="brand" href="%(home)s"><span class="logo" aria-hidden="true"></span><span class="name">Project Altiora</span></a>
  <p class="byline">%(byline)s</p>
  <nav class="nav" aria-label="Main">%(nav)s</nav><!--LANGS:bar-->
  <div class="dock"%(at)s><details class="menu"><summary><span class="place" aria-hidden="true">%(place)s</span><span class="word">Menu%(menu_icon)s</span></summary>
    <nav class="menu-box" aria-label="Menu" tabindex="-1">%(menu)s<!--LANGS:box--></nav>
  </details></div>
</header>
<main id="main" tabindex="-1">
%(body)s
</main>
<footer class="site-foot">
  <div class="wrap">
    <div class="foot-top">
      <a class="foot-brand" href="%(home)s"><span class="logo" aria-hidden="true"></span>Project Altiora</a>
      <p class="foot-motto">%(motto)s</p>
    </div>
    %(foot)s
    <div class="foot-row">
      <div>%(disc)s</div>
    </div><!--AI-NOTE-->
  </div>
</footer>
%(data)s%(scripts)s
</body>
</html>
'''


FONTS = ('noto-serif-display-latin', 'noto-serif-display-more', 'noto-serif-display-cyrillic', 'instrument-sans-variable', 'instrument-sans-more')
DECORATION = re.compile(rb'<(?:img|link|source) [^>]* data-decoration>\n?')


def light(page):
    return DECORATION.sub(b'', page).replace(b'<html ', b'<html data-light ', 1) if DECORATION.search(page) else page


WRITE_TO = re.compile(r'<a [^>]*href="mailto:[^>]*>.*?</a>', re.S)


def leave_addresses(page):
    return WRITE_TO.sub(r'<!--email_off-->\g<0><!--/email_off-->', page)


def crumbs_html(crumbs):
    if not crumbs:
        return ''
    return '<nav class="crumb" aria-label="You are here">' + '<span aria-hidden="true">/</span>'.join(
        ('<a href="%s">%s</a>' % (h(u), h(t)) if u else '<span aria-current="page">%s</span>' % h(t)) for t, u in crumbs) + '</nav>'


def head(title, lede='', crumbs=(), eyebrow='', title_html=None, extra='', look=''):
    """The top of an ordinary page: the warm gradient of the home page's Team view and a large display
    title. title_html may set a word in italics, as the home page does (What we <em>do</em>)."""
    return '<div class="page-head%s"><div class="wrap">%s%s<h1 class="page-title">%s</h1>%s%s</div></div>' % (
        look and ' ' + look, crumbs_html(crumbs), '<p class="eyebrow">%s</p>' % h(eyebrow) if eyebrow else '', title_html or h(title),
        '<p class="lede">%s</p>' % lede if lede else '', extra)


# ---------------------------------------------------------------- build

def inbox_on(ctx):
    return on(ctx, 'inbox') and on(ctx, 'accounts')


def contact_requests_on(ctx):
    return on(ctx, 'contact-requests') and inbox_on(ctx)


def admin_area_on(ctx):
    return on(ctx, 'admin-area') and on(ctx, 'accounts')


def drafts_on(ctx):
    return on(ctx, 'listing-drafts') and on(ctx, 'accounts')


def input_on(ctx):
    return on(ctx, 'input') and admin_area_on(ctx)


def two_step_on(ctx):
    return on(ctx, 'two-step') and on(ctx, 'accounts')


OPTIONAL_SCRIPTS = {'account-admin.js': admin_area_on, 'admin-listings.js': admin_area_on, 'admin-accounts.js': admin_area_on,
                    'admin-site.js': admin_area_on, 'desk.js': lambda ctx: on(ctx, 'accounts'), 'password.js': lambda ctx: on(ctx, 'accounts'),
                    'listing-tools.js': lambda ctx: on(ctx, 'accounts'), 'listing-editor.js': lambda ctx: on(ctx, 'accounts'),
                    'picture-desk.js': lambda ctx: on(ctx, 'accounts'), 'member-desk.js': lambda ctx: on(ctx, 'accounts'),
                    'stats.js': lambda ctx: on(ctx, 'analytics'),
                    'contact.js': contact_requests_on,
                    'account-more.js': lambda ctx: on(ctx, 'accounts') and (on(ctx, 'inbox') or on(ctx, 'analytics'))}


def optional_script_on(ctx, name):
    return OPTIONAL_SCRIPTS.get(name, lambda ctx: True)(ctx)


def lean(code):
    """A script as it is sent: without indentation, and without notes that stand on lines of their own."""
    return re.sub(r'(?m)^[ \t]+', '', re.sub(r'(?m)^[ \t]*/\*(?:(?!\*/)[\s\S])*\*/[ \t]*\n', '', code))


def static_script(asset, name):
    """One file of static/, with the shared pieces of static/parts/ it names filled in."""
    def part(m):
        with open(os.path.join(STATIC, 'parts', m[1]), encoding='utf-8') as f:
            return re.sub(r'/\*.*?\*/\s*', '', f.read(), flags=re.S)
    with open(os.path.join(STATIC, name), encoding='utf-8') as f:
        return asset.add_bytes(name, lean(re.sub(r'/\*INCLUDE:([\w-]+\.(?:js|css))\*/', part, f.read())).encode('utf-8'))


def header_script(ctx, asset):
    """The small script every page starts with: the menus, the glass once someone scrolls, points or presses, and
    the way from one page to the next once the page has loaded."""
    part = lambda *names: lean("(()=>{'use strict';\n%s})();\n" % '\n'.join(open(os.path.join(HEADER, n + '.js'), encoding='utf-8').read() for n in names))
    glass = asset.add_bytes('glass.js', part('echo', 'lens', 'glass', 'header', 'start').encode('utf-8'))
    turn = part(*('../passage/' + n for n in ('swing', 'bank', 'cloud', 'door', 'sheet', 'passage', 'start')))
    turn = asset.add_bytes('passage.js', turn.replace('HEIGHTS', js_json(ctx['heights'])).encode('utf-8'))
    head = part('menus', 'load')
    for name, file in (('GLASS_FILE', glass), ('PASSAGE_FILE', turn), ('PERSON_FILE', static_script(asset, 'person.js'))):
        head = head.replace(name, repr(file.split('/')[-1]))
    return asset.add_bytes('header.js', head.encode('utf-8'))


def static_assets(ctx, asset):
    """Shared CSS and scripts, fingerprinted. The CSS refers to the fonts by their fingerprinted names."""
    a = {}
    fonts = os.path.join(ctx['src'], 'media', 'fonts')
    css = open(os.path.join(STATIC, 'site.css'), encoding='utf-8').read()
    css = css.replace('/*INCLUDE:header.css*/\n', open(os.path.join(HEADER, 'header.css'), encoding='utf-8').read())
    css = css.replace('/*INCLUDE:avatar.css*/\n', open(os.path.join(STATIC, 'avatar.css'), encoding='utf-8').read())
    for n in FONTS:
        url = asset(os.path.join(fonts, n + '.woff2'))
        a['font:' + n] = url
        css = css.replace('/*FONT:%s*/' % n, url.split('/')[-1])
    a['font'] = a['font:instrument-sans-variable']
    css = css.replace('/*LOGO:mask*/', asset(LOGO_MASK).split('/')[-1])
    sky = lambda m: asset(os.path.join(ctx['src'], 'media', 'home', 'sky', m[1] + '.svg')).split('/')[-1]
    bare = lambda text: re.sub(r'/\*.*?\*/\s*', '', re.sub(r'/\*SKY:([a-z]+)\*/', sky, text), flags=re.S).encode('utf-8')
    a['css'] = asset.add_bytes('site.css', bare(css))
    for path in (os.path.join(HERE, 'src', 'letter.css'), os.path.join(STATIC, 'programmes.css'), os.path.join(STATIC, 'finder.css'), os.path.join(STATIC, 'team.css')):
        with open(path, encoding='utf-8') as f:
            a[os.path.basename(path)] = asset.add_bytes(os.path.basename(path), bare(f.read()))
    a['header.js'] = header_script(ctx, asset)
    a['logo_icon'] = asset(os.path.join(LOGO, 'icon.png'))
    a['tab_icon'] = asset(os.path.join(LOGO, 'icon-48.png'))
    for look in ('person', 'wave', 'mountain', 'earth', 'globe', 'three', 'three-rtl'):
        a['print:' + look] = asset(os.path.join(ctx['src'], 'media', 'home', 'film', 'print-%s.svg' % look))
    for name in ('chart', 'chart-tall'):
        a['sky:' + name] = asset(os.path.join(ctx['src'], 'media', 'home', 'sky', name + '.svg'))
    if on(ctx, 'accounts'):
        with open(os.path.join(STATIC, 'account-extra.css'), 'rb') as f:
            a['account-extra.css'] = asset.add_bytes('account-extra.css', f.read())
    for n in sorted(os.listdir(STATIC)):
        if n.endswith('.js') and optional_script_on(ctx, n):
            a[n] = static_script(asset, n)
    if on(ctx, 'search-languages'):
        a['search-words.js'] = asset.add_bytes('search-words.js', ('window.AltioraWords=%s;\n' % js_json(ctx['search_words'])).encode('utf-8'))
    return a


def write(out, rel, text, written):
    path = os.path.join(out, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = text.encode('utf-8') if isinstance(text, str) else text
    with open(path + '.tmp', 'wb') as f:
        f.write(data)
    os.replace(path + '.tmp', path)
    written.append(rel)


def try_records(ctx, asset):
    from . import pages
    assets, problems = static_assets(ctx, asset), []

    def listing(r):
        out = [pages.opp_detail(ctx, assets, r)[1], pages.opp_card(ctx, r, '../'), json.dumps(pages.finder_data(ctx, [r]), ensure_ascii=False),
               json.dumps(pages.search_index(dict(ctx, opps=[r])), ensure_ascii=False)]
        R.urgency(r, ctx['now'])
        return out + ([pages.ics(ctx, r)] if r['derived']['deadline_utc'] else [])

    parts = [('opportunities', ctx['opps'], '_file', listing), ('help', ctx['help'], '_file', lambda r: [pages.help_card(ctx, r)]),
             ('members', ctx['team'], 'file', lambda r: [pages.member_card(ctx, asset, r)])]
    for sub, records, key, show in parts:
        for r in records:
            try:
                for text in show(r):
                    text.encode('utf-8')
            except Exception as e:
                problems.append('%s/%s: its page could not be made (%s)' % (sub, r[key], type(e).__name__))
    if problems:
        raise ContentError('\n'.join(problems))


def climb(ctx):
    """The Climb, a course with its own design (docs/CLIMB.md): the files of src/climb/, copied as they are."""
    root = os.path.join(ctx['src'], 'climb')
    for folder, _, names in sorted(os.walk(root)) if on(ctx, 'climb') else []:
        for name in sorted(names):
            path = os.path.join(folder, name)
            with open(path, 'rb') as f:
                yield link(ctx, 'climb', '') + os.path.relpath(path, root).replace(os.sep, '/'), f.read()


def build_pages(ctx, out, asset, extra=(), home=None):
    """Write every page, in every language. home: the finished home page, which build.py makes. extra: (path, text)
    pages built elsewhere."""
    from . import pages
    assets = static_assets(ctx, asset)
    written = []
    swaps = (ctx.get('analytics_privacy') or {}).get('replace', []) if on(ctx, 'analytics') else []
    made = []
    for rel, text in ([('index.html', home)] if home else []) + list(pages.all_pages(ctx, assets, asset, extra)):
        if swaps and isinstance(text, str):
            for old, new in swaps:
                text = text.replace(old, new)
        made.append((rel, text))
    first = {'index.html'} | {x.code + '/index.html' for x in ctx['languages']}
    for rel, text in [x for x in made if not x[0].endswith('.html')] + i18n.pages(ctx, made, i18n.public_scripts(STATIC)):
        if rel.endswith('.html'):
            text = leave_addresses(text if rel in first else arabic.mark(text))
        write(out, rel, text, written)
    for rel, data in climb(ctx):
        write(out, rel, data, written)
    if home:
        written.remove('index.html')   # build.py lists the home page itself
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
        json.dump({'files': sorted(written), 'preview': ctx['preview'], 'analytics': on(ctx, 'analytics'),
                   'inbox': inbox_on(ctx), 'contact_requests': contact_requests_on(ctx),
                   'admin_area': admin_area_on(ctx), 'listing_drafts': drafts_on(ctx), 'input': input_on(ctx), 'two_step': two_step_on(ctx),
                   'modules': [m['id'] for m in ctx['modules'] if m['on']]}, f, indent=0)
    return written


NO_ANALYTICS = 'Altiora runs no statistics of its own'
STATS_SCRIPT = re.compile(r'<script src="[^"]*assets/stats\.[0-9a-f]{10}\.js"')


def statistics_honesty(ctx, out, files):
    problems = []
    pages = [rel for rel in files if rel.endswith('.html')]
    counting = [rel for rel in pages if STATS_SCRIPT.search(open(os.path.join(out, rel), encoding='utf-8').read())]
    privacy = os.path.join(out, 'privacy', 'index.html')
    says_none = os.path.exists(privacy) and NO_ANALYTICS in open(privacy, encoding='utf-8').read()
    if counting and says_none:
        problems.append('%d pages load the statistics script while the privacy page says the site runs no statistics' % len(counting))
    # The Climb never counts its visitors: it is a mental health course for 13 to 18 year olds (docs/CLIMB.md)
    silent = [rel for rel in pages if rel not in counting and not rel.startswith('climb/')]
    if on(ctx, 'analytics') and silent:
        problems.append('statistics are on, but %d pages do not load the statistics script' % len(silent))
    if any(rel.startswith('climb/') for rel in counting):
        problems.append('The Climb loads the statistics script, and it must never count its visitors')
    if not on(ctx, 'analytics') and counting:
        problems.append('statistics are off, but %d pages load the statistics script' % len(counting))
    if on(ctx, 'analytics'):
        for old, _ in (ctx.get('analytics_privacy') or {}).get('replace', []):
            for rel in files:
                p = os.path.join(out, rel)
                if rel.endswith(('.html', '.json')) and os.path.exists(p) and old in open(p, encoding='utf-8').read():
                    problems.append('%s still says "%s", which is not true while statistics are on' % (rel, old[:60]))
    return problems


OWN_WORDS = ('title', 'name', 'summary', 'what_it_offers', 'statement', 'bio', 'apply_url')
TAG_RE = re.compile(r'<[^>]*>')


def plain_words(text):
    text = text.replace('\\u003c', '&lt;').replace('\\"', '"').replace('\\n', ' ')
    return ' '.join(html.unescape(TAG_RE.sub(' ', text)).split())


def one_line(text):
    return ' '.join(text.split())


def strings(value):
    if isinstance(value, dict):
        return [s for v in value.values() for s in strings(v)]
    if isinstance(value, (list, tuple)):
        return [s for v in value for s in strings(v)]
    return [value] if isinstance(value, str) else []


def approved_words(ctx):
    parts = strings([R.public(r) for k in ('opps', 'help', 'apps', 'team') for r in ctx[k]])
    parts += strings([load_json(p) for p in sorted(glob.glob(os.path.join(ctx['content_dir'], '*.json')))])
    for pattern in ('altiora/*.py', 'static/*.js', 'src/*.html', 'src/data/*.json', 'src/journey/*.js'):
        for path in sorted(glob.glob(os.path.join(HERE, pattern))):
            with open(path, encoding='utf-8') as f:
                parts.append(f.read())
    return '\n'.join(x for text in parts for x in (one_line(text), plain_words(text)))


def leaks(ctx, texts):
    needles = []
    for sub in ('opportunities', 'help', 'apps', 'members'):
        for r in R.load_dir(os.path.join(ctx['content_dir'], sub), [], ctx['without']):
            where = '%s/%s' % (sub, r['_file'])
            note = one_line(r.get('editor_notes') or '')[:60]
            if len(note) >= 24:
                needles.append((where, 'its editor notes are', note))
            if ctx['preview'] or r.get('status') == 'published':
                continue
            needles += [(where, 'it is not published, but its words are', w) for w in
                        (one_line(r[k])[:60] for k in OWN_WORDS if isinstance(r.get(k), str)) if len(w) >= 20]
            needles += [(where, 'it is not published, but its picture is', os.path.splitext(os.path.basename(r[k]))[0])
                        for k in ('photo', 'photo_small') if r.get(k)]
            if sub != 'members' and r.get('id'):
                needles.append((where, 'it is not published, but its address is', '../%s/%s/' % (sub, r['id'])))
                needles.append((where, 'it is not published, but its address is', '"%s/%s/' % (sub, r['id'])))
    if not needles:
        return []
    allowed, problems = approved_words(ctx), []
    needles = [n for n in needles if n[2] not in allowed]
    for rel, text in texts.items():
        seen = text + '\n' + plain_words(text)
        for where, what, needle in needles:
            line = '%s: %s on %s' % (where, what, rel)
            if needle in seen and line not in problems:
                problems.append(line)
    return problems


HREF_RE = re.compile(r'''<[a-zA-Z][^<>]*?\s(?:href|src)="([^"#?]*)(?:[?#][^"]*)?"''')   # in a real tag, not in words someone typed


def check_output(ctx, out, files):
    """Look through what was written for anything that must not be public, and for broken links."""
    problems = []
    texts = {}
    problems += statistics_honesty(ctx, out, files)
    for rel in files:
        p = os.path.join(out, rel)
        if rel.endswith(('.html', '.json', '.xml', '.ics', '.txt', '.js', '.css')) and os.path.exists(p):
            texts[rel] = open(p, encoding='utf-8', errors='replace').read()
    problems += leaks(ctx, texts)
    for rel, t in texts.items():
        if not rel.endswith('.html'):
            continue
        base = os.path.dirname(rel)
        for m in HREF_RE.finditer(t):
            u = m.group(1)
            if not u or "'+" in u or u.startswith(('http:', 'https:', 'mailto:', 'tel:', 'sms:', 'data:', 'blob:', '/')):
                continue
            target = os.path.normpath(os.path.join(out, base, u))
            if u.endswith('/'):
                target = os.path.join(target, 'index.html')
            if not os.path.exists(target):
                problems.append('%s links to %s, which was not built' % (rel, u))
    return problems
