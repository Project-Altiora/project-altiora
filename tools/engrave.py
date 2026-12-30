#!/usr/bin/env python3
"""Cuts the engraved bands of the home page: python3 tools/engrave.py

Writes src/media/home/sky/*.svg, the same files every time. docs/JOURNEY.md says where each band lies."""
import math
import os
import random

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src', 'media', 'home', 'sky')
WIDE = 1600
NIGHT, INK, CORAL, EMBER, PEACH, WHITE = '#0b0a2a', '#1d155c', '#e8452f', '#ff7446', '#ffc49c', '#fffaf0'


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(x, a=0.0, b=1.0):
    t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


class Noise:
    def __init__(self, seed, waves=((1, .5), (2, .3), (3, .24), (5, .16), (8, .1))):
        rnd = random.Random(seed)
        self.parts = [(k, a, rnd.uniform(0, math.tau), rnd.uniform(0, math.tau), rnd.uniform(.35, .9)) for k, a in waves]

    def __call__(self, x, y):
        return sum(a * math.sin(math.tau * k * x / WIDE + p + q * math.sin(y * s)) for k, a, p, q, s in self.parts)


def ribbon(spots):
    """One engraved line: (x, y, thickness) along its middle, as closed shapes that end in points where it runs out."""
    out, run = [], []
    for spot in spots + [None]:
        if spot and spot[2] >= .3:
            run.append(spot)
            continue
        if len(run) > 1:
            n, upper, lower = len(run), [], []
            for i, (x, y, t) in enumerate(run):
                a, b = run[max(0, i - 1)], run[min(n - 1, i + 1)]
                dx, dy = b[0] - a[0], b[1] - a[1]
                size = math.hypot(dx, dy) or 1
                ends = (i == 0 and x > 0) or (i == n - 1 and x < WIDE)
                half = 0 if ends else t / 2
                upper.append((x + dy / size * half, y - dx / size * half))
                lower.append((x - dy / size * half, y + dx / size * half))
            shape = [(round(x * 10), round(y * 10)) for x, y in upper + lower[::-1]]
            text, last = 'm%d %d' % (shape[0][0] - out_at[0], shape[0][1] - out_at[1]), shape[0]
            for p in shape[1:]:
                if p != last:
                    text += 'l%d %d' % (p[0] - last[0], p[1] - last[1])
                    last = p
            out.append(text.replace(' -', '-') + 'z')
            out_at[:] = shape[0]
        run = []
    return ''.join(out)


out_at = [0, 0]


def path(colour, lines):
    out_at[:] = [0, 0]
    d = ''.join(ribbon(spots) for spots in lines)
    return '<path fill="%s" d="%s"/>' % (colour, 'M0 0' + d if d else '') if d else ''


def save(name, tall, body):
    os.makedirs(OUT, exist_ok=True)
    text = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>\n' % (WIDE, tall, WIDE * 10, tall * 10, body)
    with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as f:
        f.write(text)
    print('%s: %d by %d, %.1f KB' % (name, WIDE, tall, len(text) / 1024))


def along(step):
    return [i * step for i in range(WIDE // step + 1)]


def band(name, seed, ink, warm=None, tall=168, pitch=7, amp=.2):
    """From a full ground of ink to nothing: every line a little thinner than the one above it."""
    rnd, noise, lines, glow = random.Random(seed), Noise(seed), [], []
    rows = tall // pitch
    for r in range(rows):
        y, t, jitter = (r + .5) * pitch, (r + .5) / rows, rnd.uniform(-.05, .05)
        lines.append([(x, y, pitch * clamp(1.14 - 1.18 * smooth(t + jitter + amp * noise(x, r * .23), -.02, 1.02), 0, 1.1)) for x in along(50)])
        if warm and .3 < t < .95:
            glow.append([(x, y + pitch / 2, pitch * .5 * smooth(noise(x + 300, r * .31 + 4) * (1 - abs(t - .62) * 2.4), .2, .8)) for x in along(50)])
    save(name, tall, (path(warm, glow) if warm else '') + path(ink, lines))


def sea(seed=41, sky=300, deep=430, radius=170):
    """The end of the page: the sun on the horizon, the lines of the sky going round it, and the sea thickening into solid ink."""
    noise, swell, glint = Noise(seed), Noise(seed + 1, ((2, .5), (3, .4), (5, .3))), Noise(seed + 2, ((7, .5), (13, .5), (23, .5)))
    mid, arcs = WIDE / 2, []
    for r in range(17):
        c = 5 + r * 9.5
        spots = []
        for x in sorted(set(along(40)) | {round(mid + side * at) for side in (-1, 1) for at in range(100, 320, 6)} | {round(mid + at) for at in range(-100, 101, 20)}):
            dx, lo, hi = x - mid, 0.0, 700.0
            lo = math.sqrt(max(0, radius ** 2 - dx * dx))
            for _ in range(40):
                y = (lo + hi) / 2
                if y * (1 - radius ** 2 / max(dx * dx + y * y, 1)) < c:
                    lo = y
                else:
                    hi = y
            near = math.exp(-(dx / 430) ** 2)
            spots.append((x, sky - lo, 5.2 * clamp(near * (1 - r / 17) ** .8 * (.62 + .55 * noise(x, r * .4)) + .1 * (1 - r / 17), 0, .8)))
        arcs.append(spots)
    water, warm, white, y, r = [], [], [], sky + 2.0, 0
    while y < sky + deep:
        t = (y - sky) / deep
        pitch = mix(4.2, 9.5, smooth(t, 0, .6))
        middle = y + pitch / 2
        wide = mix(150, 330, t) * (1 + .25 * noise(400, r * .5))
        ink, coral, light = [], [], []
        for x in sorted(set(along(50)) | {round(mid + at) for at in range(-420, 421, 12)}):
            off, lift = abs(x - mid) / wide, 9 * smooth(t, .04, .5) * swell(x, r * .16)
            path_ = 1 - smooth(off, .42, 1.12)
            deep_ = 1.18 * smooth(t + .16 * noise(x, r * .2), -.32, .82)
            shine = clamp(path_ * 1.25 - smooth(t, .42, .96) * 1.2 + .5 * glint(x, r * 1.7) * path_)
            ink.append((x, middle + lift, pitch * clamp(deep_ * (1 - shine) + 1.3 * smooth(t, .8, .95), 0, 1.16)))
            core = clamp((1 - smooth(off, .1, .55)) * 1.1 + .7 * glint(x + 40, r * 2.3) - smooth(t, .3, .78))
            light.append((x, middle + lift, pitch * .95 * smooth(core, .35, .8)))
            coral.append((x, middle + lift + pitch * .5, pitch * .62 * smooth(path_ * (1.1 - t) + .35 * glint(x, r * 1.1) - .25, .1, .7)))
        water.append(ink)
        warm.append(coral)
        white.append(light)
        y += pitch
        r += 1
    disc = '<path fill="%s" d="M%d %da%d %d 0 0 1 %d 0z"/>' % (WHITE, (mid - radius) * 10, sky * 10, radius * 10, radius * 10, radius * 20)
    save('sea', sky + deep, path(CORAL, arcs) + disc + path(CORAL, warm) + path(WHITE, white) + path(INK, water)
         + '<path fill="%s" d="M0 %dh%dv260H0z"/>' % (INK, (sky + deep - 26) * 10, WIDE * 10))


def stamp(across=11, down=13, bite=31, edge=78):
    """The founder's letter carries it: paper with a perforated edge round a piece of night, where the Earth lands."""
    w, t, r = across * 100, down * 100, bite
    side = lambda n, step, arc: ''.join('%sa%d %d 0 0 0 %s' % (step(100 - 2 * r if i else 50 - r), r, r, arc) for i in range(n)) + step(50 - r)
    d = 'M0 0' + side(across, lambda v: 'h%d' % v, '%d 0' % (2 * r)) + side(down, lambda v: 'v%d' % v, '0 %d' % (2 * r))
    d += side(across, lambda v: 'h-%d' % v, '-%d 0' % (2 * r)) + side(down, lambda v: 'v-%d' % v, '0-%d' % (2 * r)) + 'z'
    text = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d"><path fill="%s" d="%s"/><path fill="%s" d="M%d %dh%dv%dh-%dz"/></svg>\n' % (
        w, t, WHITE, d, NIGHT, edge, edge, w - 2 * edge, t - 2 * edge, w - 2 * edge)
    with open(os.path.join(OUT, 'stamp.svg'), 'w', encoding='utf-8') as f:
        f.write(text)
    print('stamp: %d by %d, %.1f KB' % (w, t, len(text) / 1024))


FINE = 5


def burin(spots):
    """One line of the star chart as a closed shape with soft bends: a point only where the line turns or grows."""
    kept, last, bend = [spots[0]], spots[0], 0.0
    for a, b, c in zip(spots, spots[1:], spots[2:]):
        bend += abs(math.remainder(math.atan2(c[1] - b[1], c[0] - b[0]) - math.atan2(b[1] - a[1], b[0] - a[0]), math.tau))
        if bend > .16 or math.hypot(b[0] - last[0], b[1] - last[1]) > 190:
            kept.append(b)
            last, bend = b, 0.0
    kept.append(spots[-1])
    sides = [[], []]
    for i, (x, y, t) in enumerate(kept):
        a, b = kept[max(0, i - 1)], kept[min(len(kept) - 1, i + 1)]
        size = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        for side, way in zip(sides, (1, -1)):
            side.append((x + way * (b[1] - a[1]) / size * t / 2, y - way * (b[0] - a[0]) / size * t / 2))
    at = [round(v * FINE) for v in sides[0][0]]
    text = 'M%d %d' % tuple(at)

    def go(way, *ends):
        nonlocal at, text
        text += way + ' '.join('%d %d' % (x - at[0], y - at[1]) for x, y in ends)
        at = ends[-1]
    for side in (sides[0], sides[1][::-1]):
        if side is not sides[0]:
            go('l', [round(v * FINE) for v in side[0]])
        go('l', [round((a + b) / 2 * FINE) for a, b in zip(*side[:2])])
        pull = [round(v * FINE) for v in side[1]]
        for i, (near, far) in enumerate(zip(side[1:-1], side[2:])):
            end = [round((p + v * FINE) / 2) for p, v in zip(pull, far)]
            go(*(('q', pull, end) if not i else ('t', end)))
            pull = [2 * e - p for e, p in zip(end, pull)]
        go('l', [round(v * FINE) for v in side[-1]])
    return text.replace(' -', '-') + 'z'


def chart(name, calm, seed=19, radius=300, side=1400, tall=560):
    """The night over the finder: lines that part round the dial of the star chart, as they part round the Earth in the film."""
    rnd, noise, shapes, room, turn = random.Random(seed), Noise(seed, ((1, .5), (2, .35), (3, .2))), [], (radius + 20) ** 2, math.radians(-11)
    for way in (-1, 1):
        c, r = 5.0, 0
        while c < 640:
            spots, x, early = [], -side * 1.15, rnd.uniform(-70, 60)
            while x < side * 1.15:
                lo, hi = math.sqrt(max(0, room - x * x)), 1500.0
                for _ in range(40):
                    y = (lo + hi) / 2
                    if y * (1 - room / max(x * x + y * y, 1)) < c:
                        lo = y
                    else:
                        hi = y
                away = math.hypot(x, lo)
                y = way * lo + 17 * noise(x + 900, r * .16 + way) * smooth(away, radius * 1.1, radius * 2.4)
                px, py = x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)
                close = 1 - smooth(away, radius, radius * 1.9)
                thick = (1.2 + 1.5 * close) * (.7 + .5 * noise(x * 1.5 + 200, r * .53 + way * 3)) * (1 - calm(px, py, early)) * smooth(px + side * .92 + early * 4, 0, 320)
                spots.append((px + side, py + tall, thick) if abs(px) < side + 40 and abs(py) < tall + 40 else None)
                x += 4 if abs(x) < radius * 1.35 else 20
            run = []
            for spot in spots + [None]:
                if spot and spot[2] > .22:
                    run.append(spot)
                else:
                    if len(run) > 9:
                        shapes.append(burin(run))
                    run = []
            c += 9 + .085 * c + rnd.uniform(-1.5, 2.5)
            r += 1
    with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as f:
        f.write('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d"><path fill="#f6ecdc" d="%s"/></svg>\n' % (side * 2, tall * 2, side * 2 * FINE, tall * 2 * FINE, ''.join(shapes)))
    print('%s: %d lines, %.1f KB' % (name, len(shapes), sum(map(len, shapes)) / 1024))


def teeth(seed=77, wide=130, tall=640):
    """The ragged side of a big print beside words: cuts of bare paper, each as long as the burin happened to run."""
    rnd, d, y = random.Random(seed), '', 0
    while y < tall:
        t = min(2 + 6 * rnd.random(), tall - y)
        far = round(wide * (1 - (.12 + .88 * rnd.random() ** 1.6)))
        d += 'M%d %.1fL%d %.1f %d %.1fz' % (wide, max(0, y - .3), far, y + t * .62, wide, min(tall, y + t * 1.3))
        y += t
    with open(os.path.join(OUT, 'teeth.svg'), 'w', encoding='utf-8') as f:
        f.write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d"><path d="%s"/></svg>\n' % (wide, tall, d))
    print('teeth: %d by %d, %.1f KB' % (wide, tall, len(d) / 1024))


if __name__ == '__main__':
    band('night', 11, NIGHT)
    band('dusk', 23, INK, warm=EMBER)
    band('dawn', 5, EMBER)
    sea()
    stamp()
    teeth()
    chart('chart', lambda x, y, early: smooth(-x + early * .9 - 26 * math.cos(y / 150), 318, 420) * smooth(330 - abs(y + 12) + early * .4, 0, 90))
    chart('chart-tall', lambda x, y, early: smooth(-y + early * .3 - .06 * abs(x), 318, 352), side=330, tall=430)
