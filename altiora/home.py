"""Fills src/home.html, the home page's template, with the words in content/home.json.

{{hero.text}} is a piece of text, {{site.name}} one from content/site.json, {{page:help}} the address
of a page, {{if help}} ... {{end}} keeps a part only while that module is on."""
import json, os, re

from .site import ARROW_SVG, MENU_SVG, NE_SVG, SECTOR_LABEL, h, nav_items, on

PRINTS = {'global-health-literacy': 'person', 'mental-health-wellbeing': 'wave',
          'financial-digital-literacy': 'mountain', 'youth-innovation-entrepreneurship': 'earth'}


STROKE = '<svg viewBox="0 0 290 16" aria-hidden="true"><path d="M3 10.5C52 4.6 121 2.9 178 4.4c39 1 71 2.3 105-1.6-41 3.6-86 5-121 10.4"/></svg>'


def words(ctx):
    with open(os.path.join(ctx['content_dir'], 'home.json'), encoding='utf-8') as f:
        return json.load(f)


def rich(text):
    return re.sub(r'\*([^*]+)\*', r'<em>\1</em>', h(text))


def photo(ctx, letter, picture):
    inside = '<span class="blank" aria-hidden="true"></span>'
    if letter.get('photo'):
        inside = '<img src="%s" alt="%s" loading="lazy" decoding="async">' % (picture(os.path.join(ctx['src'], 'media', 'home', letter['photo'])), h(letter.get('photo_description', '')))
    return '<div class="photo">%s</div>' % inside


def letter(ctx, picture, spare=''):
    copy = words(ctx)['letter']
    stamp = '<div class="stamp" aria-hidden="true"><img src="%s" width="192" height="192" alt="" loading="lazy" decoding="async"%s></div>\n' % (
        picture(os.path.join(ctx['src'], 'media', 'home', 'film', 'orb5.webp')), spare)
    end = '\n<p class="farewell">%s</p>\n<p class="sign"><b>%s%s</b> <span>%s</span></p>' % (rich(copy['close']), rich(copy['name']), STROKE, rich(copy['role']))
    sheets, last = '', len(copy['sheets']) - 1
    for i, sheet in enumerate(copy['sheets']):
        sheets += '<div class="leaf">\n%s<p class="opening">%s</p>\n<div class="ruled">%s</div>%s\n</div>\n' % (
            '' if i else stamp, rich(sheet['opening']), ''.join('<p>%s</p>' % rich(p) for p in sheet['text']), end if i == last else '')
    return '''<section class="letter" aria-labelledby="letter-title">
<div class="cover"><h2 id="letter-title">%s</h2>
%s</div>
<div class="sheets">
%s</div>
</section>''' % (rich(copy['title']), photo(ctx, copy, picture), sheets)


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
</section>''' % (rich(copy['title']), picture(os.path.join(ctx['src'], 'media', 'home', 'film', 'orb5.webp')), postmark(), rich(few['opening']), rich(few['text']), rich(few['large']),
                rich(copy['close']), rich(copy['name']), rich(copy['role']),
                '<p class="ways"><a class="way" href="%s">%s</a></p>' % (h(ctx['mods']['about']['route']), rich(few['link'])) if on(ctx, 'about') else '')


def lines(title):
    return ' '.join('<span>%s</span>' % rich(x) for x in title)


def nav(ctx, arrows=False):
    out = ''
    for title, url, sector, _ in nav_items(ctx, ''):
        url = '#' + sector if sector else url
        dot = '<i data-sector="%s"></i>' % sector if sector else ''
        mark = ' data-scene="%s"' % sector if sector else ' data-page="%s"' % url.strip('/')
        out += '<a href="%s"%s>%s</a>' % (h(url), mark, '<span>%s%s</span>%s' % (dot, h(title), ARROW_SVG) if arrows else dot + h(title))
    return out


def foot_links(ctx):
    """The pages a visitor must be able to reach from anywhere: how to write to the team, and the legal pages."""
    return ''.join('<a href="%s">%s</a>' % (h(ctx['mods'][m]['route']), h(ctx['mods'][m]['title']))
                   for m in ('contact', 'accessibility', 'privacy', 'terms', 'cookies') if on(ctx, m))


def cards(ctx, copy, art):
    out = ''
    for a in sorted(ctx['areas'].values(), key=lambda a: list(SECTOR_LABEL).index(a['sector'])):
        title = h(a['title'])
        for words_ in copy['work']['keep_together']:
            title = title.replace(h(words_), h(words_).replace(' ', '&nbsp;'))
        look = PRINTS.get(a['slug'], 'earth')
        out += '<li><a class="print %s" href="programmes/%s/"><img src="%s" width="720" height="960" alt="" loading="lazy" decoding="async"><small>%s</small> <h3>%s</h3></a></li>' % (
            look, a['slug'], art('print-' + look), h(SECTOR_LABEL[a['sector']]), title)
    return out


def people(ctx, art, asset):
    pictures = [art('orb%d' % i) for i in range(1, 8)]
    if not ctx['team']:
        return '<div class="orbs" aria-hidden="true">%s</div>' % ''.join(
            '<img src="%s" width="192" height="192" alt="" loading="lazy" decoding="async">' % x for x in pictures)
    out = ''
    for i, p in enumerate(ctx['team']):
        small, large = (asset(os.path.join(os.path.dirname(ctx['src']), p[k])) if p.get(k) else '' for k in ('photo_small', 'photo'))
        sizes = ' srcset="%s 128w, %s 512w" sizes="(max-width: 700px) 28vw, 160px"' % (h(small), h(large)) if small and large else ''
        out += '<li><a href="team/#%s"><img src="%s"%s width="160" height="160" alt="" loading="lazy" decoding="async"><span dir="auto">%s</span></a></li>' % (
            h(p['id']), h(small or large or pictures[i % len(pictures)]), sizes, h(p['name']))
    return '<ul class="faces" role="list" aria-label="Team members">%s</ul>' % out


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
    flat.update({'letter': short_letter(ctx, asset), 'nav': nav(ctx), 'menu': nav(ctx, arrows=True), 'cards': cards(ctx, copy, art), 'icon.menu': MENU_SVG, 'icon.out': NE_SVG,
                 'team.people': people(ctx, art, asset), 'foot.links': foot_links(ctx)})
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
