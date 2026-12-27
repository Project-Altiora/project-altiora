import json, os

from . import records as R
from .site import HERE
from .util import h

with open(os.path.join(HERE, 'src', 'sky', 'orion.json'), encoding='utf-8') as f:
    ORION = json.load(f)
SIZES = ((2, 54), (7, 40), (23, 27), (len(ORION['stars']), 21))
TINT = ('', ' warm', ' cool')
GLASS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.6 15.6 5 5"/></svg>'


def number(v):
    out = ('%.2f' % v).rstrip('0').rstrip('.')
    return out.replace('0.', '.', 1) if abs(v) < 1 and '.' in out else out


def figure():
    draw = lambda line: 'M' + ' '.join('%s %s' % (number(x), number(-y)) for x, y in line)
    return '<svg class="figure" viewBox="-13.5 -16.7 27 33.4"><path pathLength="1" d="%s"/><g class="trail"></g></svg>' % ''.join(map(draw, ORION['figure']))


def star(r, place, x, y, tint, prefix):
    size = next(s for last, s in SIZES if place < last)
    return ('<a class="star%s" href="%sopportunities/%s/" data-star="%s" data-door="" tabindex="-1" style="--x:%s;--y:%s;--s:%d;--n:%d"><b></b><span class="name"><span>%s</span><small><i>%s</i> · <i data-star-status>%s</i></small></span></a>' % (
        TINT[tint], prefix, h(r['id']), h(r['id']), number(x), number(y), size, place, h(r['title']), h(R.TYPE_LABEL[r['type']]), h(R.STATUS_LABEL[r['derived']['status']])))


def search():
    return ('<div class="ask no-js-hide" role="search" aria-label="Search opportunities"><label for="q">Search opportunities</label><span><input type="search" id="q" name="q" form="filters" dir="auto" placeholder="e.g. science, essay, Egypt" autocomplete="off" enterkeyhint="search">'
            '<button type="submit" form="filters" aria-label="Search">%s</button></span><p><a href="#found" id="echo" hidden></a><span aria-hidden="true">Every star is an opportunity.</span></p></div>' % GLASS)


def night(shown, prefix, waiting):
    stars = ''.join(star(r, i, *place, prefix) for i, (r, place) in enumerate(zip(shown, ORION['stars'])))
    return '%s<div class="sky" aria-hidden="true">%s%s</div>' % (search() if shown else waiting, figure(), stars)
