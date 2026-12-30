#!/usr/bin/env python3
"""Cuts the site's typefaces into the letters most pages need and the rare ones: python3 tools/fonts.py <folder of the whole .woff2 files>

It needs fontTools and brotli, which the site itself never does. It writes to src/media/fonts/ and prints the
unicode-range lines that static/site.css and src/journey/home.css must carry. docs/JOURNEY.md says why.
Run it on a built site: only pairs of letters that stand side by side somewhere on it keep their own spacing."""
import glob
import html
import os
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.varStore import VarStoreInstancer

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'src', 'media', 'fonts')
SIGNS = [*range(0x20, 0x7F), 0xA0, 0xA9, 0xAB, 0xAD, 0xB7, 0xBB, *range(0x2010, 0x2016), *range(0x2018, 0x201F), 0x2022, 0x2026, 0x2039, 0x203A, 0x20AC, 0x2122, 0x2212]
LETTERS = 'áàâãçéèêëíîïñóôõöúùûüœÁÀÂÃÇÉÈÊËÍÎÏÑÓÔÕÖÚÙÛÜŒäÄßı¿¡ªº°×'
EVERYDAY = sorted({*SIGNS, *map(ord, LETTERS)})
FACES = {'noto-serif-display-latin': 'noto-serif-display-more', 'instrument-sans-variable': 'instrument-sans-more'}
FEATURES = ['kern', 'liga', 'mark', 'mkmk', 'locl', 'ccmp', 'tnum']


def neighbours():
    """Every two letters that stand side by side in the texts of the site."""
    pairs = set()
    for path in [*glob.glob(os.path.join(HERE, '**', '*.html'), recursive=True), *glob.glob(os.path.join(HERE, 'content', '**', '*.json'), recursive=True), *glob.glob(os.path.join(HERE, '**', '*.md'), recursive=True)]:
        with open(path, encoding='utf-8') as f:
            text = html.unescape(re.sub(r'<(script|style)\b.*?</\1>|<[^>]+>', ' ', f.read(), flags=re.S))
        pairs.update(zip(text, text[1:]))
    return pairs


def one_spacing(font, pairs, least=4, step=2):
    """The spacing between two letters as it is at the middle weight, for every weight, and only where it can be seen."""
    if 'fvar' not in font or 'GPOS' not in font:
        return
    names = font.getBestCmap()
    seen = {(names[ord(a)], names[ord(b)]) for a, b in pairs if ord(a) in names and ord(b) in names}
    store = VarStoreInstancer(font['GDEF'].table.VarStore, font['fvar'].axes, {'wght': .5})

    def settle(value, wanted=True):
        by = getattr(value, 'XAdvDevice', None)
        far = value.XAdvance + (store[(by.StartSize << 16) + by.EndSize] if by else 0)
        value.XAdvance = round(far / step) * step if wanted and abs(far) >= least else 0
        if hasattr(value, 'XAdvDevice'):
            del value.XAdvDevice

    for lookup in font['GPOS'].table.LookupList.Lookup:
        for table in lookup.SubTable:
            table = getattr(table, 'ExtSubTable', table)
            if table.LookupType != 2:
                continue
            table.ValueFormat1 = 4
            if table.Format == 1:
                for row in table.PairSet:
                    for pair in row.PairValueRecord:
                        settle(pair.Value1)
                continue
            first = {g: table.ClassDef1.classDefs.get(g, 0) for g in table.Coverage.glyphs}
            live = {(first[a], table.ClassDef2.classDefs.get(b, 0)) for a, b in seen if a in first}
            for i, row in enumerate(table.Class1Record):
                for k, cell in enumerate(row.Class2Record):
                    settle(cell.Value1, (i, k) in live)


def cut(source, chars, target, pairs):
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
    one_spacing(font, pairs)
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
    pairs = neighbours()
    for name, more in FACES.items():
        source = os.path.join(folder, name + '.woff2')
        every = {c for c in TTFont(source).getBestCmap() if c >= 0x20}
        cut(source, EVERYDAY, os.path.join(OUT, name + '.woff2'), pairs)
        print('  unicode-range:' + ranges(cut(source, every - set(EVERYDAY), os.path.join(OUT, more + '.woff2'), pairs)))


if __name__ == '__main__':
    main(sys.argv[1])
