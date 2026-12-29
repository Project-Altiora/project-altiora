#!/usr/bin/env python3
"""Cuts the engraved bands of the home page: python3 tools/engrave.py

Writes src/media/home/sky/*.svg, the same files every time. docs/JOURNEY.md says where each band lies."""
import math
import os
import random

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src', 'media', 'home', 'sky')
WIDE = 1600


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(x, a=0.0, b=1.0):
    t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)


class Noise:
    def __init__(self, seed, waves=((1, .5), (2, .3), (3, .24), (5, .16), (8, .1))):
        rnd = random.Random(seed)
        self.parts = [(k, a, rnd.uniform(0, math.tau), rnd.uniform(0, math.tau), rnd.uniform(.35, .9)) for k, a in waves]

    def __call__(self, x, y):
        return sum(a * math.sin(math.tau * k * x / WIDE + p + q * math.sin(y * s)) for k, a, p, q, s in self.parts)


def number(v):
    text = ('%.1f' % v).rstrip('0').rstrip('.')
    return '0' if text in ('-0', '') else text


def swell(y, pitch, weight, step=50):
    """One engraved line: a closed shape that swells and thins along the way, cut where it runs out."""
    n = WIDE // step
    thick = [clamp(weight(i * step), 0, 1.08) * pitch for i in range(n + 1)]
    out, i = [], 0
    while i <= n:
        if thick[i] < .35:
            i += 1
            continue
        j = i
        while j < n and thick[j + 1] >= .35:
            j += 1
        spots = [(k * step, thick[k] / 2) for k in range(i, j + 1)]
        if i > 0:
            spots.insert(0, (i * step - step * .7, 0))
        if j < n:
            spots.append((j * step + step * .7, 0))
        upper = ''.join('L%s %s' % (number(x), number(y - t)) for x, t in spots)
        lower = ''.join('L%s %s' % (number(x), number(y + t)) for x, t in reversed(spots) if t)
        out.append('M' + upper[1:] + lower + 'z')
        i = j + 1
    return ''.join(out)


def save(name, tall, shapes):
    os.makedirs(OUT, exist_ok=True)
    body = ''.join('<path fill="%s" d="%s"/>' % (colour, d) for colour, d in shapes if d)
    text = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d">%s</svg>\n' % (WIDE, tall, WIDE, tall, body)
    with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as f:
        f.write(text)
    print('%s: %d by %d, %.1f KB' % (name, WIDE, tall, len(text) / 1024))


def band(name, seed, ink, tall=168, pitch=7, amp=.62, warm=None):
    """From a full ground of ink to nothing: every line a little thinner than the one above it."""
    rnd, noise, lines, glow = random.Random(seed), Noise(seed), [], []
    rows = tall // pitch
    for r in range(rows):
        y, t = (r + .5) * pitch, (r + .5) / rows
        jitter = rnd.uniform(-.05, .05)
        lines.append(swell(y, pitch, lambda x: 1.12 - 1.16 * smooth(t + jitter + amp * .3 * noise(x, r * .23), -.05, 1.02)))
        if warm and .3 < t < .95:
            glow.append(swell(y + pitch / 2, pitch, lambda x: .5 * smooth(noise(x + 300, r * .31 + 4) * (1 - abs(t - .62) * 2.4), .2, .8)))
    save(name, tall, [(warm, ''.join(glow))] * bool(warm) + [(ink, ''.join(lines))])


if __name__ == '__main__':
    band('night', 11, '#0b0a2a')
    band('dusk', 23, '#1d155c', warm='#ff7446')
    band('dawn', 5, '#ff7446')
