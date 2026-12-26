import html.parser
import json
import math
import os
import re

LONG = 25
ENOUGH = 40
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
INLINE = {'a', 'abbr', 'b', 'bdi', 'bdo', 'cite', 'code', 'em', 'i', 'label', 'mark', 'small', 'span', 'strong', 'sub', 'sup', 'svg', 'time', 'u'}
LEFT_OUT = {'script', 'select', 'style', 'svg', 'textarea', 'title'}
HEADINGS = {'h1', 'h2', 'h3', 'h4'}
WORD = re.compile(r"[^\W_]+(?:[’'.,/@-][^\W_]+)*")
NAME = re.compile(r"[A-Z][^’']")
QUOTED = re.compile(r'“[^”]{40,}”')
END = re.compile(r'(?<=[.?!])\s+(?=["“‘(]?[A-Z0-9])|(?<=[.?!]["”’)])\s+(?=["“‘(]?[A-Z0-9])')


class Blocks(html.parser.HTMLParser):

    def __init__(self):
        super().__init__()
        self.open, self.text, self.closed, self.heading, self.found = [], '', False, '', []

    def finish(self):
        text, self.text = ' '.join(self.text.split()), ''
        if text and any(tag in HEADINGS for tag, _ in self.open):
            self.heading = text
        if text:
            self.found.append((self.heading, text))

    def handle_starttag(self, tag, attrs):
        if tag in VOID:
            self.text += ' ' if tag == 'br' else ''
            return
        if tag not in INLINE or self.closed:
            self.finish()
        attrs, inside = dict(attrs), bool(self.open and self.open[-1][1])
        foreign = not (attrs.get('lang') or 'en').startswith('en')
        self.open.append((tag, inside or foreign or tag in LEFT_OUT or attrs.get('aria-hidden') == 'true'))
        self.closed = False

    def handle_endtag(self, tag):
        if tag not in INLINE:
            self.finish()
        if any(t == tag for t, _ in self.open):
            while self.open.pop()[0] != tag:
                pass
        self.closed = True

    def handle_data(self, data):
        if not (self.open and self.open[-1][1]):
            self.text += (' ' if self.closed and data[:1].isalnum() else '') + data
        self.closed = False


def blocks(page):
    p = Blocks()
    p.feed(page)
    p.close()
    p.finish()
    return [(heading, QUOTED.sub('“…”', text)) for heading, text in p.found]


def sentences(text):
    return [s for s in END.split(text) if WORD.search(s)]


def count(sentence):
    return len(WORD.findall(sentence))


def level(parts):
    kept = [[w for i, w in enumerate(WORD.findall(s)) if not i or not NAME.match(w)] for s in parts]
    words = sum(len(s) for s in kept)
    letters = sum(ch.isalnum() for s in kept for w in s for ch in w)
    return max(1, math.ceil(4.71 * letters / words + 0.5 * words / len(kept) - 21.43))


def pages(site):
    try:
        with open(os.path.join(site, '.altiora-build.json'), encoding='utf-8') as f:
            names = json.load(f)['files']
        names = ['index.html'] + sorted(n for n in names if n.endswith('.html') and n != 'index.html')
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return {}
    found = {}
    for name in names:
        try:
            with open(os.path.join(site, name), encoding='utf-8') as f:
                found['/' + (name[:-10] if name.endswith('index.html') else name)] = f.read()
        except (OSError, ValueError):
            continue
    return found


def report(site, limit=None):
    limit = limit if type(limit) is int and limit > 0 else None
    long, passages, seen = {}, {}, pages(site)
    for address, page in seen.items():
        running = {}
        for heading, text in blocks(page):
            parts = sentences(text)
            for s in parts:
                if count(s) > LONG and address not in long.setdefault(s, []):
                    long[s].append(address)
            if parts and text[-1] in '.?!':
                running.setdefault(heading, []).extend(parts)
        for heading, parts in running.items():
            if sum(count(s) for s in parts) >= ENOUGH:
                passages.setdefault((heading, tuple(parts)), []).append(address)
    measured = sorted(({'level': level(parts), 'heading': heading, 'pages': found} for (heading, parts), found in passages.items()),
                      key=lambda p: -p['level'])
    return {'pages': len(seen), 'long_sentences': [{'words': count(s), 'sentence': s, 'pages': p} for s, p in long.items()],
            'level': limit, 'levels': [p['level'] for p in measured],
            'above_level': [p for p in measured if limit and p['level'] > limit]}
