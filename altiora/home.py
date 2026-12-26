"""Fills src/home.html, the home page's template, with the words in content/home.json.

{{hero.text}} is a piece of text, {{site.name}} one from content/site.json, {{page:help}} the address
of a page, {{if help}} ... {{end}} keeps a part only while that module is on."""
import json, os, re

from .site import ARROW_SVG, MENU_SVG, NE_SVG, SECTOR_LABEL, h, nav_items, on

ART = {'global-health-literacy': 'wave', 'mental-health-wellbeing': 'ring',
       'financial-digital-literacy': 'leaf', 'youth-innovation-entrepreneurship': 'rosette'}


def words(ctx):
    with open(os.path.join(ctx['content_dir'], 'home.json'), encoding='utf-8') as f:
        return json.load(f)


def rich(text):
    return re.sub(r'\*([^*]+)\*', r'<em>\1</em>', h(text))


def photo(ctx, letter, asset):
    inside = '<span class="blank" aria-hidden="true"></span>'
    if letter.get('photo'):
        inside = '<img src="%s" alt="%s" loading="lazy" decoding="async">' % (asset(os.path.join(ctx['src'], 'media', 'home', letter['photo'])), h(letter.get('photo_description', '')))
    return '<div class="photo">%s</div>' % inside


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
        picture = '<img src="%s" width="328" height="144" alt="" loading="lazy" decoding="async">' % art('card-' + ART[a['slug']]) if a['slug'] in ART else ''
        out += '<li><a class="card" href="programmes/%s/">%s<i data-sector="%s"></i><h3>%s</h3></a></li>' % (a['slug'], picture, a['sector'], title)
    return out


def people(ctx, art, asset):
    pictures = [art('orb%d' % i) for i in range(1, 8)]
    if not ctx['team']:
        return '<div class="orbs" aria-hidden="true">%s</div>' % ''.join(
            '<img src="%s" width="192" height="192" alt="" loading="lazy" decoding="async">' % x for x in pictures)
    out = ''
    for i, p in enumerate(ctx['team']):
        own = p.get('photo_small') or p.get('photo')
        picture = asset(os.path.join(os.path.dirname(ctx['src']), own)) if own else pictures[i % len(pictures)]
        out += '<li><a href="team/#%s"><img src="%s" width="104" height="104" alt="" loading="lazy" decoding="async"><span dir="auto">%s</span>%s</a></li>' % (
            h(p['id']), h(picture), h(p['name']), ARROW_SVG)
    return '<ul class="roster" aria-label="Team members">%s</ul>' % out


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
                elif k in ('title', 'question'):
                    flat['%s.%s' % (part, k)] = lines(v)
                elif k == 'list':
                    flat['%s.%s' % (part, k)] = ''.join('<li>%s</li>' % rich(x) for x in v)
    flat.update({'name.' + k: h(v) for k, v in SECTOR_LABEL.items()})
    flat.update({'letter.text': ''.join('<p>%s</p>' % rich(p) for p in copy['letter']['text']), 'letter.picture': photo(ctx, copy['letter'], asset),
                 'letter.stamp': '<img src="%s" width="192" height="192" alt="" loading="lazy" decoding="async">' % art('orb5')})
    flat.update({'nav': nav(ctx), 'menu': nav(ctx, arrows=True), 'cards': cards(ctx, copy, art), 'icon.menu': MENU_SVG, 'icon.out': NE_SVG,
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
