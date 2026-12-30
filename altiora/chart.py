"""The star chart of the finder: a real Orion, where every star that shows is a published listing. docs/FINDER.md says how it is meant."""
import json
import math
import os

from . import records as R
from .site import HERE
from .util import h

with open(os.path.join(HERE, 'src', 'chart', 'orion.json'), encoding='utf-8') as f:
    ORION = json.load(f)
REACH, MIDDLE = 21.6, (83.21, 4.62)
RANKS = ((2, 4.7), (7, 3.5), (16, 2.6), (len(ORION['stars']), 2.1))
GLASS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.6 15.6 5 5"/></svg>'

DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v15m-6-6 6 6 6-6"/></svg>'


def number(v, places=2):
    out = ('%.*f' % (places, v)).rstrip('0').rstrip('.')
    return {'-0': '0', '': '0'}.get(out, out.replace('0.', '.', 1) if abs(v) < 1 and '.' in out else out)


def project(ra, dec):
    """Where a place in the sky lies on the chart, in degrees from its middle: east is left, as when you look up."""
    a, d, d0 = math.radians(ra - MIDDLE[0]), math.radians(dec), math.radians(MIDDLE[1])
    k = 2 / (1 + math.sin(d0) * math.sin(d) + math.cos(d0) * math.cos(d) * math.cos(a))
    x, y = k * math.cos(d) * math.sin(a), k * (math.cos(d0) * math.sin(d) - math.sin(d0) * math.cos(d) * math.cos(a))
    return -math.degrees(x), math.degrees(y)


def arc(points):
    inside = [p for p in points if math.hypot(*p) < REACH - .6]
    return 'M' + ' '.join('%s %s' % (number(x), number(-y)) for x, y in inside) if len(inside) > 1 else ''


def grid():
    lines = [arc([project(ra, d) for d in range(-22, 32, 3)]) for ra in range(60, 108, 5)]
    lines += [arc([project(ra, d) for ra in range(56, 112, 4)]) for d in (-15, -10, -5, 5, 10, 15, 20, 25)]
    return ''.join(lines), arc([project(ra, 0) for ra in range(56, 112, 4)])


def figure():
    return ''.join(arc(line) for line in ORION['figure'])


def star(r, place, x, y, prefix):
    size = next(s for last, s in RANKS if place < last)
    return ('<a class="star" href="%sopportunities/%s/" data-star="%s" tabindex="-1" style="--x:%s;--y:%s;--s:%s;--n:%d"><b></b><span class="name"><span>%s</span><small><i>%s</i>&nbsp;· <i data-star-status>%s</i></small></span></a>' % (
        prefix, h(r['id']), h(r['id']), number(x), number(y), number(size), place, h(r['title']), h(R.TYPE_LABEL[r['type']]), h(R.STATUS_LABEL[r['derived']['status']])))


def search(now):
    return ('<div class="seek no-js-hide" role="search" aria-label="Search opportunities"><label for="q">Search opportunities</label>'
            '<div class="seek-line"><input type="search" id="q" name="q" form="filters" dir="auto" placeholder="e.g. science, essay, Egypt" autocomplete="off" enterkeyhint="search">'
            '<button type="submit" form="filters" aria-label="Search">%s</button></div>'
            '<p><a href="#found" id="echo" hidden><span></span>%s</a><span class="hint" aria-hidden="true">Every star is an opportunity.</span></p>%s</div>' % (GLASS, DOWN, now))


def plate(assets, prefix, shown):
    lines, equator = grid()
    stars = ''.join(star(r, i, *place[:2], prefix) for i, (r, place) in enumerate(zip(shown, ORION['stars'])))
    return ('<div class="chart fresh" aria-hidden="true"><picture><source media="(max-width:960px),(max-aspect-ratio:1/1)" srcset="%s%s">'
            '<img class="lines" src="%s%s" alt="" width="2800" height="1120" decoding="async" data-decoration></picture>'
            '<svg class="plate" viewBox="-24 -24 48 48"><path class="grid" d="%s"/><path class="equator" d="%s"/><path class="figure" pathLength="1" d="%s"/></svg>'
            '<svg class="dial" viewBox="-24 -24 48 48"><circle r="21.6"/><circle r="22.25" pathLength="720"/><circle r="22.5" pathLength="72"/></svg>'
            '<div class="thread"></div>%s</div>' % (prefix, assets['sky:chart-tall'], prefix, assets['sky:chart'], lines, equator, figure(), stars))
