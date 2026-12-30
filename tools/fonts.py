#!/usr/bin/env python3
"""Cuts the site's typefaces into the letters most pages need and the rare ones: python3 tools/fonts.py <folder of the whole .woff2 files>

It needs fontTools and brotli, which the site itself never does. It writes to src/media/fonts/ and prints the
unicode-range lines that static/site.css and src/journey/home.css must carry. docs/JOURNEY.md says why."""
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'src', 'media', 'fonts')
SIGNS = [*range(0x20, 0x7F), 0xA0, 0xA9, 0xAB, 0xAD, 0xB7, 0xBB, *range(0x2010, 0x2016), *range(0x2018, 0x201F), 0x2022, 0x2026, 0x2039, 0x203A, 0x20AC, 0x2122, 0x2212]
LETTERS = 'áàâãçéèêëíîïñóôõöúùûüœÁÀÂÃÇÉÈÊËÍÎÏÑÓÔÕÖÚÙÛÜŒäÄßı¿¡ªº°×'
EVERYDAY = sorted({*SIGNS, *map(ord, LETTERS)})
FACES = {'noto-serif-display-latin': 'noto-serif-display-more', 'instrument-sans-variable': 'instrument-sans-more'}
FEATURES = ['kern', 'liga', 'mark', 'mkmk', 'locl', 'ccmp', 'tnum']


def cut(source, chars, target):
    options = subset.Options()
    options.layout_features = FEATURES
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.notdef_outline = True
    options.glyph_names = False
    font = TTFont(source)
    chars = sorted(set(chars) & set(font.getBestCmap()))
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=chars)
    cutter.subset(font)
    font.flavor = 'woff2'
    font.save(target)
    print('%s: %d letters, %d bytes' % (os.path.basename(target), len(chars), os.path.getsize(target)))
    return chars


def ranges(chars):
    runs = []
    for c in chars:
        if runs and c == runs[-1][1] + 1:
            runs[-1][1] = c
        else:
            runs.append([c, c])
    return ','.join('U+%X' % a if a == b else 'U+%X-%X' % (a, b) for a, b in runs)


def main(folder):
    for name, more in FACES.items():
        source = os.path.join(folder, name + '.woff2')
        every = {c for c in TTFont(source).getBestCmap() if c >= 0x20}
        cut(source, EVERYDAY, os.path.join(OUT, name + '.woff2'))
        print('  unicode-range:' + ranges(cut(source, every - set(EVERYDAY), os.path.join(OUT, more + '.woff2'))))


if __name__ == '__main__':
    main(sys.argv[1])
