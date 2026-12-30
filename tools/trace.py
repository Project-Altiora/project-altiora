#!/usr/bin/env python3
"""Turns very large pictures of the film into lines: python3 tools/trace.py <folder of print-*.png> <folder for the .svg files> <pixels per unit>

tools/stills.js calls this for the prints. It needs numpy, Pillow and contourpy, which the site itself never does.
docs/JOURNEY.md says why the prints are lines and not photographs."""
import glob
import os
import sys

import numpy as np
from contourpy import LineType, contour_generator
from PIL import Image

FINE = 10
LEVEL = .34
STRIP = 125
THREE = (('person', 112), ('mountain', 168), ('earth', 128))


def palette(im, least=.004):
    flat = im.reshape(-1, 3).astype(np.int64)
    key, count = np.unique(flat[:, 0] * 65536 + flat[:, 1] * 256 + flat[:, 2], return_counts=True)
    out = []
    for i in np.argsort(-count)[:4000]:
        c = np.array([key[i] // 65536, key[i] // 256 % 256, key[i] % 256], float)
        if count[i] < least * len(flat):
            break
        if all(np.abs(c - k).sum() > 40 for k in out):
            out.append(c)
    out.sort(key=lambda c: np.abs(c - im[0, 0]).sum() > 40)
    return np.array(out, np.float32)


def shares(im, inks):
    flat = im.reshape(-1, 3).astype(np.float32)
    far = np.abs(flat[:, None] - inks[None]).sum(2)
    kind = far.argmin(1)
    soft = np.flatnonzero(far.min(1) > 6)
    px, best = flat[soft], np.full(len(soft), 1e12, np.float32)
    one, two, part = kind[soft], kind[soft], np.zeros(len(soft), np.float32)
    for a in range(len(inks)):
        for b in range(a + 1, len(inks)):
            way = inks[b] - inks[a]
            t = np.clip((px - inks[a]) @ way / (way @ way), 0, 1)
            off = ((px - inks[a] - t[:, None] * way) ** 2).sum(1)
            near = off < best - 1
            best[near], one[near], two[near], part[near] = off[near], a, b, t[near]
    out = np.zeros((len(inks), len(flat)), np.float32)
    out[kind, np.arange(len(flat))] = 1
    out[:, soft] = 0
    out[one, soft] = 1 - part
    out[two, soft] += part
    return out.reshape(len(inks), *im.shape[:2])


def soften(m, times=1):
    for _ in range(times):
        m = (np.roll(m, 1, 0) + 2 * m + np.roll(m, -1, 0)) / 4
        m = (np.roll(m, 1, 1) + 2 * m + np.roll(m, -1, 1)) / 4
    return m


def grow(m, times):
    for _ in range(times):
        m = m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    return m


def thin(line, slack):
    keep, stack = np.zeros(len(line), bool), [(0, len(line) - 1)]
    keep[0] = keep[-1] = True
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        p, way = line[a + 1:b] - line[a], line[b] - line[a]
        size = np.hypot(*way)
        off = np.hypot(p[:, 0], p[:, 1]) if size < 1e-6 else np.abs(p[:, 0] * way[1] - p[:, 1] * way[0]) / size
        i = int(off.argmax())
        if off[i] > slack:
            keep[a + 1 + i] = True
            stack += [(a, a + 1 + i), (a + 1 + i, b)]
    return line[keep]


def outline(mask, scale, slack, least):
    m = soften(np.pad(mask, 3))
    text, at = [], (0, 0)
    for line in contour_generator(z=m, line_type=LineType.Separate).lines(LEVEL):
        x, y = line[:, 0], line[:, 1]
        if abs(np.dot(x[:-1], y[1:]) - np.dot(x[1:], y[:-1])) / 2 < least:
            continue
        half = len(line) // 2
        line = np.concatenate([thin(line[:half + 1], slack), thin(line[half:], slack)[1:]]) - 2.5
        spots = np.round(np.clip(line, 0, [mask.shape[1], mask.shape[0]]) / scale * FINE).astype(int).tolist()
        steps, last = ['m%d %d' % (spots[0][0] - at[0], spots[0][1] - at[1])], spots[0]
        for p in spots[1:-1]:
            if p != last:
                steps.append('%d %d' % (p[0] - last[0], p[1] - last[1]))
                last = p
        if len(steps) > 2:
            text.append(' '.join(steps).replace(' -', '-') + 'z')
            at = spots[0]
    return ''.join(text)


def trace(im, scale, ground=False, slack=.6, least=14):
    inks = palette(im)
    share = shares(im, inks)
    order = sorted(range(1, len(inks)), key=lambda i: np.abs(inks[i] - inks[0]).sum(), reverse=True)
    out, above = '', np.zeros(im.shape[:2], bool)
    for i in order:
        own = share[i] > .5
        d = outline(np.maximum(share[i], grow(own, 3) & above), scale, slack, least)
        above |= own
        out = '<path fill="%s" fill-rule="evenodd" d="M0 0%s"/>' % (colour(inks[i]), d) + out
    h, w = im.shape[:2]
    return ('<path fill="%s" d="M0 0h%dv%dH0z"/>' % (colour(inks[0]), round(w / scale * FINE), round(h / scale * FINE)) if ground else '') + out


def colour(ink):
    return '#%02x%02x%02x' % tuple(np.round(ink).astype(int))


def save(path, wide, tall, body):
    with open(path, 'w', encoding='utf-8') as f:
        f.write('<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" preserveAspectRatio="xMinYMin">%s</svg>\n' % (wide, tall, wide * FINE, tall * FINE, body))
    print('%s: %d by %d, %.1f KB' % (os.path.basename(path), wide, tall, os.path.getsize(path) / 1024))


def three(out, strips, tall):
    """The three strips side by side, and the same for pages that read from the right: turned round, all but the Earth."""
    turned = [(name, body if name == 'earth' else '<g transform="matrix(-1 0 0 1 %d 0)">%s</g>' % (STRIP * FINE, body)) for name, body in reversed(strips)]
    for end, row in (('', strips), ('-rtl', turned)):
        save(os.path.join(out, 'print-three%s.svg' % end), 3 * STRIP, tall, ''.join(
            '<svg x="%d" width="%d" height="%d">%s</svg>' % (i * STRIP * FINE, STRIP * FINE, tall * FINE, body) for i, (_, body) in enumerate(row)))


def main(folder, out, scale):
    prints = {os.path.basename(p)[6:-4]: np.asarray(Image.open(p).convert('RGB')) for p in sorted(glob.glob(os.path.join(folder, 'print-*.png')))}
    for name, im in prints.items():
        save(os.path.join(out, 'print-%s.svg' % name), im.shape[1] // scale, im.shape[0] // scale, trace(im, scale))
    if all(name in prints for name, _ in THREE):
        strips = [(name, trace(prints[name][:, left * scale:(left + STRIP) * scale], scale, True)) for name, left in THREE]
        three(out, strips, prints[THREE[0][0]].shape[0] // scale)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]))
