"""Fills src/home.html, the home page's template, with the words in content/home.json.

{{hero.text}} is a piece of text, {{site.name}} one from content/site.json, {{page:help}} the address
of a page, {{if help}} ... {{end}} keeps a part only while that module is on."""
import json, os, re

from .site import ARROW_SVG, MENU_SVG, NE_SVG, SECTOR_LABEL, h, nav_items, on

PRINTS = {'global-health-literacy': 'person', 'mental-health-wellbeing': 'wave',
          'financial-digital-literacy': 'mountain', 'youth-innovation-entrepreneurship': 'earth'}


def words(ctx):
    with open(os.path.join(ctx['content_dir'], 'home.json'), encoding='utf-8') as f:
        return json.load(f)


def rich(text):
    return re.sub(r'\*([^*]+)\*', r'<em>\1</em>', h(text))


def letter(ctx, picture, spare=''):
    copy, leaves = words(ctx)['letter'], ''
    photo = '<img class="photo" src="%s" alt="%s" loading="lazy" decoding="async"%s>' % (
        picture(os.path.join(ctx['src'], 'media', 'home', copy['photo'])), h(copy.get('photo_description', '')), spare) if copy.get('photo') else ''
    for i, sheet in enumerate(copy['sheets']):
        leaves += '<div class="leaf"><p class="opening">%s</p>\n%s<div class="hand">%s</div></div>\n' % (
            rich(sheet['opening']), '' if i else photo, ''.join('<p>%s</p>' % rich(p) for p in sheet['text']))
    return '''<section class="letter" aria-labelledby="letter-title"><div class="wrap">
<h2 id="letter-title">%s</h2>
<div class="sheet">
<div class="stamp" aria-hidden="true"><img src="%s" width="192" height="192" alt="" loading="lazy" decoding="async"%s>%s</div>
%s<div class="last"><p class="farewell">%s</p>
<p class="sign"><b>%s</b> <span>%s</span></p></div>
</div>
</div></section>''' % (rich(copy['title']), picture(os.path.join(ctx['src'], 'media', 'home', 'film', 'print-stamp.svg')), spare, postmark(), leaves, rich(copy['close']), rich(copy['name']), rich(copy['role']))


def postmark():
    wave = 'c10-11 20-11 30 0s20 11 30 0 20-11 30 0 20 11 30 0 20-11 30 0 20 11 30 0'
    return '<svg viewBox="0 0 188 74" aria-hidden="true">%s</svg>' % ''.join('<path pathLength="1" d="M4 %d%s"/>' % (13 + 12 * i, wave) for i in range(5))


def short_letter(ctx, picture):
    copy = words(ctx)['letter']
    few = copy['home']
    return '''<section class="letter" aria-labelledby="letter-title">
<h2 id="letter-title">%s</h2>
<div class="sheet">
<div class="stamp" aria-hidden="true"><img src="%s" width="192" height="192" alt="" loading="lazy" decoding="async">%s</div>
<div class="first"><p class="opening">%s</p>
<p>%s</p></div>
<p class="large">%s</p>
<div class="last"><p class="farewell">%s</p>
<p class="sign"><b>%s</b> <span>%s</span></p>
%s</div>
</div>
</section>''' % (rich(copy['title']), picture(os.path.join(ctx['src'], 'media', 'home', 'film', 'print-stamp.svg')), postmark(), rich(few['opening']), rich(few['text']), rich(few['large']),
                rich(copy['close']), rich(copy['name']), rich(copy['role']),
                '<p class="ways"><a class="way" href="%s">%s</a></p>' % (h(ctx['mods']['about']['route']), rich(few['link'])) if on(ctx, 'about') else '')


def lines(title):
    return ' '.join('<span>%s</span>' % rich(x) for x in title)


def nav(ctx, arrows=False):
    out = ''
    for title, url, sector, _ in nav_items(ctx, ''):
        url = '#' + sector if sector else url
        mark = ' data-scene="%s"' % sector if sector else ' data-page="%s"' % url.strip('/')
        out += '<a href="%s"%s>%s</a>' % (h(url), mark, '<span>%s</span>%s' % (h(title), ARROW_SVG) if arrows else h(title))
    return out


def foot_links(ctx):
    """The pages a visitor must be able to reach from anywhere: how to write to the team, and the legal pages."""
    return ''.join('<a href="%s">%s</a>' % (h(ctx['mods'][m]['route']), h(ctx['mods'][m]['title']))
                   for m in ('contact', 'accessibility', 'privacy', 'terms', 'cookies') if on(ctx, m))


def cards(ctx, copy, asset):
    out = ''
    for a in sorted(ctx['areas'].values(), key=lambda a: list(SECTOR_LABEL).index(a['sector'])):
        title = h(a['title'])
        for words_ in copy['work']['keep_together']:
            title = title.replace(h(words_), h(words_).replace(' ', '&nbsp;'))
        look = PRINTS.get(a['slug'], 'earth')
        out += '<li><a class="print %s" href="programmes/%s/"><img src="%s" width="360" height="480" alt="" loading="lazy" decoding="async"><small>%s</small> <h3>%s</h3></a></li>' % (
            look, a['slug'], asset(os.path.join(ctx['src'], 'media', 'home', 'film', 'print-%s.svg' % look)), h(SECTOR_LABEL[a['sector']]), title)
    return out


def even(n, columns):
    return max((c for c in columns if c <= n), key=lambda c: (n % c or c) / c, default=n)


def people(ctx, asset):
    if not ctx['team']:
        return ''
    out = ''
    for p in ctx['team']:
        small, large = (asset(os.path.join(os.path.dirname(ctx['src']), p[k])) if p.get(k) else '' for k in ('photo_small', 'photo'))
        sizes = ' srcset="%s 128w, %s 512w" sizes="(max-width: 700px) 28vw, 160px"' % (h(small), h(large)) if small and large else ''
        face = '<img src="%s"%s width="160" height="160" alt="" loading="lazy" decoding="async">' % (h(small or large), sizes) if small or large else '<b aria-hidden="true"><span dir="auto">%s</span></b>' % h(p['name'][:1])
        out += '<li><a href="team/#%s">%s<span dir="auto">%s</span></a></li>' % (h(p['id']), face, h(p['name']))
    n = len(ctx['team'])
    return '<ul class="faces" role="list" aria-label="Team members" style="--wide:%d;--mid:%d">%s</ul>' % (
        even(n, (5, 6, 7) if n < 22 else (7, 8, 9)) if n > 4 else 5, even(n, (4, 5)) if n > 3 else 4, out)


def render(ctx, template, art, asset):
    copy = words(ctx)
    flat = {'site.' + k: h(v) for k, v in ctx['site'].items() if isinstance(v, str)}
    for part, values in copy.items():
        if isinstance(values, dict):
            for k, v in values.items():
                if isinstance(v, dict):
                    flat.update({'%s.%s.%s' % (part, k, n): rich(t) for n, t in v.items()})
                elif isinstance(v, str):
                    flat['%s.%s' % (part, k)] = rich(v)
                elif k == 'lines':
                    flat['%s.%s' % (part, k)] = lines(v)
    flat.update({'name.' + k: h(v) for k, v in SECTOR_LABEL.items()})
    flat['help.text'] = flat['work.help.listed' if ctx['help'] else 'work.help.text']
    flat.update({'letter': short_letter(ctx, asset), 'nav': nav(ctx), 'menu': nav(ctx, arrows=True), 'cards': cards(ctx, copy, asset), 'icon.menu': MENU_SVG, 'icon.out': NE_SVG,
                 'team.people': people(ctx, asset), 'foot.links': foot_links(ctx)})
    page = re.sub(r'\{\{if ([a-z-]+)\}\}(.*?)\{\{end\}\}', lambda m: m[2] if on(ctx, m[1]) else '', template, flags=re.S)

    def fill(m):
        key = m[1]
        if key.startswith('page:'):
            return h(ctx['mods'][key[5:]]['route'])
        if key not in flat:
            raise SystemExit('src/home.html asks for {{%s}}, which is not in content/home.json' % key)
        return flat[key]
    page = re.sub(r'\{\{([a-z_.:-]+)\}\}', fill, page)
    for old, new in (ctx.get('analytics_privacy') or {}).get('replace', []) if on(ctx, 'analytics') else []:
        page = page.replace(old, new)
    return page
