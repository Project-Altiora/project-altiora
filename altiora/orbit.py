import math
import unicodedata

from .sky import number
from .util import h

STEPS = 240
LETTERS = ((.15, " '’"), (.21, '.,jli'), (.26, '-IJ1t"'), (.31, 'fsr'), (.36, 'cze73'), (.44, 'abdghknopquvxy024569FSL8'), (.51, 'ABCEGKPRTVYZ'), (.57, 'DHNOQUX'), (.69, 'mwMW'))
WIDE = {'spans': (645, 1180), 'turn': -7, 'rings': {1: (.36,), 2: (.19, .395), 3: (.165, .28, .395), 4: (.15, .233, .316, .4)}, 'least': (108, 176), 'step': 62, 'planet': 84, 'core': 67,
        'type': 21, 'room': 120, 'sign': 120, 'sans': 21, 'row': 19, 'edge': 10, 'like': 40,
        'tries': ((92, 250, 1), (84, 262, 1), (76, 274, 1), (68, 290, 1), (60, 320, 1), (54, 350, 1), (66, 270, 0), (58, 290, 0), (50, 320, 0), (44, 380, 0), (38, 900, 0), (34, 3000, 0))}
TALL = {'spans': (354, 390), 'turn': 0, 'rings': {1: (.34,), 2: (.175, .36), 3: (.17, .28, .39)}, 'tight': {2: (.18, .42), 3: (.16, .285, .43)}, 'least': (90, 170), 'step': 50, 'give': 190,
        'planet': 48, 'core': 38, 'type': 18, 'room': 96, 'sign': 104, 'sans': 18.5, 'row': 17, 'edge': 7, 'like': 75,
        'tries': ((66, 240, 1), (60, 262, 1), (54, 290, 1), (48, 330, 1), (44, 390, 1), (50, 330, 0), (44, 390, 0), (38, 470, 0), (34, 900, 0), (32, 3000, 0))}
MOON = {'spans': (296, 296), 'turn': -7, 'rings': {1: (.36,), 2: (.2, .39), 3: (.17, .29, .42)}, 'least': (78, 82), 'step': 50, 'give': 60, 'planet': 34, 'core': 19, 'type': 18, 'room': 96, 'sign': 104, 'sans': 18.5, 'row': 17, 'edge': 0, 'like': 40,
        'tries': ((60, 84, 1), (56, 110, 1), (52, 140, 1), (46, 236, 1), (52, 150, 0), (44, 200, 0), (36, 900, 0), (32, 3000, 0))}
NEAR, FAR = 1.12, .82


class Full(Exception):
    pass


def measure(text, size):
    plain = [c for c in unicodedata.normalize('NFD', text) if not unicodedata.combining(c)]
    return size * sum(next((w for w, letters in LETTERS if c in letters), .58 if ord(c) < 0x2e80 else 1) for c in plain)


def lines(text, size, room):
    out = []
    for word in text.replace('-', '- ').split():
        joined = (out[-1] + ('' if out[-1].endswith('-') else ' ') + word) if out else word
        if out and measure(joined, size) <= room:
            out[-1] = joined
        else:
            out.append(word)
    return [row for text in out for row in [text] + [''] * int(measure(text, size) / room)]


def tall(text):
    return 1.35 if any('\u0600' <= c <= '\u06ff' for c in text) else 1.06


def sign(said, view, room):
    rows = [lines(text, view['sans'], room) for text in said]
    return (min(room, max(measure(row, view['sans']) for some in rows for row in some)), view['row'] * max(map(len, rows))) if rows else (0, 0)


def cells_for(people, view):
    boxes, small = [(0, 0), (0, 0)], set()
    for p in people:
        size = view['type']
        rows = lines(p['name'], size, view['room'])
        if len(rows) > 2:
            small.add(p['id'])
            size *= .84
            rows = lines(p['name'], size, view['room'])
        i = p['id'] in small
        boxes[i] = max(boxes[i][0], min(view['room'], max(measure(r, size) for r in rows)) + 8), max(boxes[i][1], len(rows) * size * tall(p['name']))
    return boxes if boxes[0][0] else [boxes[1]] * 2, small


def turned(x, y, turn):
    t = math.radians(turn)
    return x * math.cos(t) - y * math.sin(t), x * math.sin(t) + y * math.cos(t)


def on_ring(t):
    return -math.cos(math.tau * t / STEPS), math.sin(math.tau * t / STEPS)


def person(t, a, b, view, disc, words):
    x, y = on_ring(t)
    size = disc / 2 * (FAR + (NEAR - FAR) * (y + 1) / 2)
    rim, up = size + 5, y < -.3
    x, y = turned(x * a, y * b, view['turn'])
    if not words:
        return ((x - rim, y - rim, x + rim, y + rim),)
    w, high = words
    top = y - size - 7 - high if up else y + size + 7
    return (x - rim, y - rim, x + rim, y + rim), (x - w / 2, top, x + w / 2, top + high)


def label(t, a, b, view, size):
    x, y = on_ring(t)
    x, y = turned(x * a, y * b, view['turn'])
    return ((x - size[0] / 2 - 3, y - size[1] / 2 - 3, x + size[0] / 2 + 3, y + size[1] / 2 + 3),)


def apart(mine, others, gap):
    for a in mine:
        for c in others:
            if a[0] < c[2] + gap and c[0] < a[2] + gap and a[1] < c[3] + gap and c[1] < a[3] + gap:
                return False
    return True


def clear(boxes, words, view, span):
    p = view['planet']
    ball = [(-p * w, -p * t, p * w, p * t) for w, t in ((1, .3), (.92, .5), (.75, .7), (.5, .88))]
    inside = lambda some, edge: all(edge - span / 2 < c[0] and c[2] < span / 2 - edge for c in some)
    return apart(words, ball, 2) and inside(boxes, 0) and inside(words, view['edge'])


def walk(cells, free, kinds, first, gap):
    out, placed = [first], [[own[kinds[0]][first] for own in cells]]
    for t in range(first + 1, first + STEPS):
        kind = kinds[len(out)] if len(out) < len(kinds) else None
        if kind is None:
            break
        if free[kind][t % STEPS]:
            mine = [own[kind][t % STEPS] for own in cells]
            if all(apart(a, c, gap) for near in (placed[-1], placed[0], *placed[-4:-1]) for a, c in zip(mine, near)):
                out.append(t % STEPS)
                placed.append(mine)
    return out if len(out) == len(kinds) else None


def around(a, b, wide, high):
    spots = [(math.cos(math.tau * i / 72) * a / wide, math.sin(math.tau * i / 72) * b / high) for i in range(73)]
    return sum(max(abs(x - u), abs(y - v)) for (x, y), (u, v) in zip(spots, spots[1:]))


def seat(slots, part, b, most, view, disc, words, small, taken):
    kinds = [1 if who is None else 2 * (who['id'] in small) for _, who in slots]
    signs = [sign(said, view, view['sign']) for said, who in slots if who is None]
    size = signs and tuple(max(s) for s in zip(*signs))
    wide, high = (max(disc, words[0][0]), disc * .97 + 7 + words[0][1]) if words else (disc, disc)
    normal, long_ = words or (None, None)

    def fits(b):
        if len(kinds) > 1 and around(view['spans'][0] * part, b, wide + 4, high + 4) < len(kinds) - kinds.count(1):
            return None
        cells = [([person(t, span * part, b, view, disc, normal) for t in range(STEPS)], [label(t, span * part, b, view, size) for t in range(STEPS)] if signs else (),
                  [person(t, span * part, b, view, disc, long_) for t in range(STEPS)] if 2 in kinds else ()) for span in view['spans']]
        free = [[all(apart(own[kind][t], q, 4) and clear(own[kind][t], own[kind][t][kind != 1:], view, span) for own, q, span in zip(cells, taken, view['spans'])) for t in range(STEPS)]
                if kind in kinds else () for kind in range(3)]
        starts = [STEPS // 4] if len(kinds) == 1 else range(0, STEPS, STEPS // 15)
        got = next((w for t in starts if free[kinds[0]][t] for w in [walk(cells, free, kinds, t, 4)] if w), None)
        return got and (b, got, cells, free, kinds)

    for near in [*range(b, most, 24), most]:
        got = fits(near)
        if got:
            return next((x for x in (fits(c) for c in range(max(b, near - 16), near, 8)) if x), got) if near > b else got
    return None


def evened(got, cells, free, kinds, aim):
    low, high, open_ = 4, 64, free[kinds[0]]
    while high - low > 3:
        gap = (low + high) // 2
        new = next((w for t in range(0, STEPS, STEPS // 15) if open_[t] for w in [walk(cells, free, kinds, t, gap)] if w), None)
        got, low, high = (new, gap, high) if new else (got, low, gap)
    for off in range(0, STEPS // 4, 3):
        for t in ((aim + off) % STEPS, (aim - off) % STEPS):
            new = open_[t] and walk(cells, free, kinds, t, max(4, low * .8))
            if new:
                return new
    return got


def taller(slots, words, view):
    more = max((sign(said, view, view['room'] + 6) for said, who in slots if said and who), key=lambda s: s[1], default=(0, 0))
    return [(max(w, more[0] + 6), high + more[1]) for w, high in words]


def shared(groups, rings):
    more = len(rings) - len(groups)
    big = max(range(len(groups)), key=lambda i: len(groups[i]))
    if more < 1 or len(groups[big]) < 5 * (more + 1):
        return groups
    out, left, parts = [], groups[big], rings[big:big + more + 1]
    for i, part in enumerate(parts):
        many = round(len(left) * part / sum(parts[i:]))
        out.append(left[:many])
        left = left[many:]
    return groups[:big] + out + groups[big + 1:]


def filled(groups, view, parts, disc, most, words, small):
    rings, left, b, taken = [], list(groups), 0, [((-view['core'], -view['core'], view['core'], view['core']),) for _ in view['spans']]
    for r, part in enumerate(parts):
        outer = len(parts) - 1 - r
        b = b + view['step'] if b else view['least'][len(parts) == 1]
        here, best = [], None
        while len(left) > outer:
            more = here + left[0]
            got = seat(more, part, b, best[0] if best and outer else most if not outer else b + (view.get('give', 0) if disc > 36 else 900), view, disc, words and taller(more, words, view), small, taken)
            if not got:
                break
            here, best = more, got
            left.pop(0)
        if not best:
            return None
        b, spots, cells, free, kinds = best
        if len(here) > 1:
            spots = evened(spots, cells, free, kinds, STEPS // 4 if here[0][1] and here[0][0] else 0)
        taken = [q + tuple(c for t, kind in zip(spots, kinds) for c in own[kind][t]) for q, own in zip(taken, cells)]
        rings.append((part, b, here, spots))
        if not left:
            return None if outer else rings
    return None


def seated(groups, view):
    slots = [[(said, None)] * (len(people) > 1 and bool(said)) + [([] if len(people) > 1 else said, p) for p in people] for said, people in groups]
    words, small = cells_for([p for _, people in groups for p in people], view)
    fewest = min(2, len(slots)) if sum(map(len, slots)) > 4 else 1
    for disc, most, named in view['tries']:
        best = None
        for count, parts in (view['rings'] if named else {**view['rings'], **view.get('tight', {})}).items():
            split = shared(slots, parts)
            rings = filled(split, view, parts, disc, most, words if named else None, small) if fewest <= count <= len(split) else None
            if rings and (best is None or rings[-1][1] - view['like'] * count < best[-1][1] - view['like'] * len(best)):
                best = rings
        if best:
            return best, disc, named, small
    raise Full(sum(len(people) for _, people in groups))


def places(rings, view, disc, named, small):
    out, top, low, taken = [], 0, 0, []
    for r, (part, b, slots, spots) in enumerate(rings):
        top, low = max(top, b), max(low, b)
        for (said, who), t in zip(slots, spots):
            x, y = on_ring(t)
            if who:
                size = view['type'] * (.84 if who['id'] in small else 1)
                rows, (more, under) = lines(who['name'], size, view['room']), sign(said, view, view['room'] + 6)
                words = (max(more, min(view['room'] + 5, measure(who['name'], size) * 1.04)) + 6, len(rows) * size * tall(who['name']) + under)
                real = [person(t, span * part, b, view, disc, words if named else None) for span in view['spans']]
            else:
                real = [label(t, span * part, b, view, sign(said, view, view['sign'])) for span in view['spans']]
            taken += real[0]
            top, low = max([top] + [-c[1] for own in real for c in own]), max([low] + [c[3] for own in real for c in own])
            across, down = turned(x * part * 100, 0, view['turn']), turned(0, y * b, view['turn'])
            here = turned(x * part * view['spans'][0], y * b, view['turn'])
            far = math.hypot(*here) or 1
            out.append((across[0], down[0], down[1], across[1], (y + 1) / 2, -here[0] / far, -here[1] / far, int(y < -.3)))
    return out, math.ceil(max(top, view['planet'] + 12)), math.ceil(max(low, view['planet'] + 12)), taken


def open_line(part, b, view, taken):
    many, a = STEPS * 2, view['spans'][0] * part
    bare = []
    for i in range(many):
        x, y = on_ring(i / 2)
        x, y = turned(x * a, y * b, view['turn'])
        bare.append(all(not (c[0] - 9 < x < c[2] + 9 and c[1] - 5 < y < c[3] + 5) for c in taken))
    start = next((i for i in range(many) if not bare[i]), 0)
    bare[start] = False
    out, begun = '', None
    at = lambda i: '%s %s' % (number(500 + 1000 * part * on_ring(i / 2)[0]), number(b * on_ring(i / 2)[1]))
    for i in range(start + 1, start + many + 1):
        if bare[i % many] and begun is None:
            begun = i
        elif not bare[i % many] and begun is not None:
            (x, y), (u, v) = on_ring(begun / 2), on_ring((i - 1) / 2)
            if i - begun > STEPS / 2 or math.hypot((u - x) * a, (v - y) * b) > 26:
                out += 'M%sA%s %d 0 %d 0 %s' % (at(begun), number(1000 * part), b, i - 1 - begun > STEPS, at(i - 1))
            begun = None
    return out


def values(letters, numbers):
    return ';'.join('--%s:%s' % (k, number(v)) for k, v in zip(letters, numbers) if k != ' ')


def sides(groups, *views):
    out = []
    for name, view in zip(('wide', 'tall'), views):
        if sum(len(people) for _, people in groups) == 1 and view['core'] < 30:
            view = dict(view, rings={1: (.28,)}, least=(46, 46))
        rings, disc, named, small = seated(groups, view)
        spots, top, low, taken = places(rings, view, disc, named, small)
        reach = max(b for _, b, *_ in rings) + 2
        whole = ''.join('<ellipse cx="500" rx="%s" ry="%d"/>' % (number(1000 * part), b) for part, b, *_ in rings)
        drawn = '<svg class="paths %s" viewBox="0 %d 1000 %d" preserveAspectRatio="none" style="--b:%d"><path d="%s"/>%s</svg>' % (
            name, -reach, 2 * reach, reach, ''.join(open_line(part, b, view, taken) for part, b, *_ in rings), whole)
        spin = ' '.join(['%d' % view['turn']] + ['%s %d' % (number(part), b) for part, b, *_ in rings])
        seats = ['%d %d' % (r, t) for r, ring in enumerate(rings) for t in ring[3]]
        out.append((rings, disc, named, small, spots, top, low, drawn, spin, seats))
    return out


def system(groups, face, late, wide=WIDE, tall=TALL, title=''):
    (rings, disc, named, small, spots, top, low, drawn, spin, here), (_, dot, called, little, points, high, deep, sketch, roll, there) = sides(groups, wide, tall)
    out = ''
    slots = [s for ring in rings for s in ring[2]]
    for (said, who), a, b, c, d in zip(slots, spots, points, here, there):
        style = values('xpykzabo', a) + ';' + values('i j wcde', b)
        if who:
            out += '<a class="who%s%s" href="#%s" tabindex="-1" data-o="%s %s" style="%s"><span class="disc">%s</span><span class="said"><b>%s</b>%s</span></a>' % (
                ' long' if who['id'] in small | little else '', ' late' if who['id'] in late else '', h(who['id']), c, d, style, face(who), h(who['name']), '<small>%s</small>' % h(said[0]) if said else '')
        else:
            out += '<span class="kin" style="%s">%s</span>' % (style, h(said[0]))
    return '%s<div class="system%s%s" data-wide="%s" data-tall="%s" style="%s">%s<i class="planet"></i>%s</div>' % (
        '<p class="theme">%s</p>' % h(title) if title else '', '' if named else ' bare', '' if called else ' crowd', spin, roll,
        values('hmsgnt', (top + low, top, disc, high + deep, high, dot)), drawn + sketch, out)


def moon(area, people, face, late):
    for span in (296, 400, 500):
        view = dict(MOON, spans=(span, span))
        rings, _, named, _ = seated([([], people)], view)
        if named and rings[-1][1] < span * .52:
            break
    return '<div class="moon" data-sector="%s" style="--span:%d">%s</div>' % (
        h(area['sector']), span, system([([], people)], face, late, view, dict(MOON, spans=(310, 330), turn=0), area['title']))


def later(people, weight, most):
    out = set()
    for p in people:
        most -= weight(p)
        if most < 0:
            most += weight(p)
            out.add(p['id'])
    return out


def orbits(groups, areas, said, face, weight, most):
    met, main, moons = set(), [], []
    for k, people in groups:
        fresh = [p for p in people if p['id'] not in met]
        met |= {p['id'] for p in fresh}
        if fresh and k in areas:
            moons.append((areas[k], fresh))
        elif fresh:
            main.append((said(k), fresh))
    if not main:
        main, moons = [(said(area['key']), people) for area, people in moons], []
    late = later([p for _, people in main + moons for p in people], weight, most)
    try:
        center, around_it = system(main, face, late), ''.join(moon(area, people, face, late) for area, people in moons)
    except Full:
        return '', ''
    return '<div class="orbits" aria-hidden="true">%s</div>' % center, '<div class="moons" aria-hidden="true">%s</div>' % around_it if around_it else ''
