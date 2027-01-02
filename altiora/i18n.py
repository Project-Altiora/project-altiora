"""The site in other languages.

The English pages are built first. translated() then makes a copy of each one for every language in
content/i18n/, under that language's code (/es/, /ar/...). The words come from content/i18n/<code>.json, which
maps the exact English words on the page to the translation. English that has no translation yet, or that was
changed after it was translated, stays in English and is marked as English, so a page is never wrong or empty
because a translation is behind. tools/check.py counts what is missing.

What members write about themselves, and what a listing says, is never translated here."""
import datetime, html, json, os, re

from . import arabic
from .util import h, js_json, load_json

KEEP = {'Project Altiora', 'Altiora', 'Project <0>Altiora</0>'}     # the name is the same everywhere
ENGLISH = {'code': 'en', 'name': 'English', 'dir': 'ltr'}
LEGAL = ('privacy/', 'terms/', 'cookies/')        # the English text is the one that counts, so it is shown as it is
ONLY_ENGLISH = ('account/', 'forms/', '404.html', 'climb/', 'essentials/')  # signed-in and private pages, and the course that exists in English only
SLOT = '<!--LANGS:%s-->'
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
DATE = re.compile(r'^(\d{1,2}) (%s) (\d{4})$' % '|'.join(MONTHS))

INLINE = {'a', 'b', 'strong', 'em', 'i', 'span', 'small', 'abbr', 'time', 'sup', 'sub', 'code', 'bdi', 'button', 'q'}
ATOMS = {'wbr'}
PRIVATE_SCRIPTS = ('account', 'admin-', 'avatar', 'contact', 'desk', 'form', 'listing-', 'member-', 'password', 'picture-', 'planner', 'stats')   # scripts of pages that stay in English
THEIRS = re.compile(r'dir="auto"|class="evidence"')     # written by a member, or quoted from a provider
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
TOKEN = re.compile(r'(<!--.*?-->|<script\b.*?</script>|<style\b.*?</style>|<svg\b.*?</svg>|<textarea\b.*?</textarea>|<[^>]+>)', re.S)
NAME = re.compile(r'^</?([a-zA-Z0-9]+)')
ATTR = re.compile(r'(\s(?:aria-label|placeholder|title|alt)=")([^"]+)(")')
META = re.compile(r'^<meta (?:name="description"|property="og:(?:title|description)") content="')
LINK = re.compile(r'(\s(?:href|src|srcset|data-full|poster)=")([^"]*)(")')
LETTER = re.compile(r'[^\W\d_]')
MARK = re.compile(r'</?\d+/?>')
LISTED = re.compile(r', | and ')
LONGEST, DEEPEST, TYPED = 4000, 6, '\ue000'
PRICED = re.compile(r'^([^:;\d]+): ((?:[A-Z]{3} )?\d[\d.,]*)$')


class Language:
    def __init__(self, path):
        data = load_json(path)
        self.code, self.name, self.dir = data['code'], data['name'], data['dir']
        self.reviewed_by = data.get('reviewed_by') or ''
        self.months, self.date = data['months'], data['date']
        self.countries = data['countries']
        self.strings = dict(data['strings'])
        # {} stands for any words, or for a number when a key begins with it ("{} listings")
        self.patterns = [(re.compile('^' + re.sub(r'^\(\.\+\?\)(?=\\ )', r'(\\d+)', re.escape(k).replace(r'\{\}', '(.+?)')) + '$', re.S), v)
                         for k, v in sorted(self.strings.items(), key=lambda x: -len(x[0])) if '{}' in k]
        self.missing = set()
        self.found, self.said = {}, {}

    def find(self, text, deep=0):
        """The translation of one piece of English, or None. A key with {} matches any words there."""
        if text in self.found:
            return self.found[text]
        said = self.look(text, deep) if deep < DEEPEST and len(text) < LONGEST else None
        if not deep:
            self.found[text] = said
        return said

    def look(self, text, deep):
        said = self.exact(text, deep)
        m = said is None and PRICED.match(text)
        name = m and self.find(m[1], deep + 1)
        if name:
            return name + self.strings.get(': ', ': ') + m[2]
        if said is None and re.match('[A-Za-z][a-z]', text):
            said = self.exact(text[0].swapcase() + text[1:], deep)
            return said and (said[0].upper() if text[0].isupper() else said[0].lower()) + said[1:]
        return said

    def exact(self, text, deep):
        if text in KEEP:
            return text
        if text in self.strings:
            return self.strings[text]
        if text in self.countries:
            return self.countries[text]
        if ', ' in text and all(x in self.countries for x in text.split(', ')):
            return self.strings.get(', ', ', ').join(self.countries[x] for x in text.split(', '))
        if '; ' in text:
            said = [self.find(x, deep + 1) for x in text.split('; ')]
            if all(said):
                return self.strings.get('; ', '; ').join(said)
        m = DATE.match(text)
        if m:
            return self.date.replace('{d}', m[1]).replace('{m}', self.months[MONTHS.index(m[2])]).replace('{y}', m[3])
        for pattern, words in self.patterns:
            m = pattern.match(text)
            if m:
                return fill(words, [self.part(x, deep + 1) for x in m.groups()])
        return None

    def part(self, text, deep=0):
        whole = self.find(text, deep)
        if whole is None:
            named = [self.find(x, deep + 1) for x in LISTED.split(text)]
            if len(named) < 2 or not all(named):
                named = [self.find(x, deep + 1) or x for x in text.split(', ')]
            return self.strings.get(', ', ', ').join(named)
        return whole

    def get(self, text):
        found = self.find(text)
        if found is None and LETTER.search(text):
            self.missing.add(text)
        return found


def fill(words, values):
    left = iter(values)
    return re.sub(r'\{(\d*)\}', lambda m: values[int(m[1]) - 1] if m[1] else next(left), words)


def public_scripts(folder):
    out = {}
    for n in sorted(os.listdir(folder)):
        if n.endswith('.js') and not n.startswith(PRIVATE_SCRIPTS):
            with open(os.path.join(folder, n), encoding='utf-8') as f:
                out[n[:-3]] = f.read()
    return out


def languages(content_dir):
    folder = os.path.join(content_dir, 'i18n')
    if not os.path.isdir(folder):
        return []
    listed = [x['code'] for x in load_json(os.path.join(content_dir, 'site.json')).get('languages', [])]
    return [Language(os.path.join(folder, c + '.json')) for c in listed if os.path.exists(os.path.join(folder, c + '.json'))]


# ------------------------------------------------------------- one page, cut into pieces that can be translated

def tidy(text):
    return re.sub(r'\s+', ' ', html.unescape(text))


def blocks(page):
    """The page as a list of tokens, each ('text' | 'open' | 'close' | 'atom' | 'block', source). An inline element
    that holds a block (a card that is one big link) counts as a block itself."""
    out, stack = [], []
    for part in TOKEN.split(page):
        if not part:
            continue
        if part[0] != '<' or not re.match(r'<[!/a-zA-Z]', part):
            out.append(['text', part])
            continue
        m = NAME.match(part)
        name = m[1].lower() if m else ''
        if part.startswith('<!--') or name == 'svg' or name in ATOMS:
            out.append(['atom', part])
        elif name in INLINE:
            if part.startswith('</'):
                kind = 'close'
                if stack and stack[-1][1] == name:
                    kind = {'open': 'close', 'block': 'block'}[out[stack.pop()[0]][0]]
                out.append([kind, part])
            else:
                stack.append((len(out), name))
                out.append(['open', part])
        else:
            for at, _ in stack:
                out[at][0] = 'block'
            if not (part.startswith('<!') or name in VOID or name in ('script', 'style', 'textarea', 'select', 'option')):
                if part.startswith('</'):
                    while stack and stack[-1][1] != name:
                        stack.pop()
                    if stack:
                        stack.pop()
                else:
                    stack.append((len(out), name))
            out.append(['block', part])
    return out


def tree(run):
    root = []
    path = [root]
    for kind, src in run:
        if kind == 'open':
            node = ['el', src, [], '']
            path[-1].append(node)
            path.append(node[2])
        elif kind == 'close' and len(path) > 1:
            path.pop()
            path[-1][-1][3] = src
        else:
            path[-1].append([kind, src])
    return root


def source(nodes):
    return ''.join(n[1] + source(n[2]) + n[3] if n[0] == 'el' else n[1] for n in nodes)


def has_words(nodes):
    return any(has_words(n[2]) if n[0] == 'el' else n[0] == 'text' and LETTER.search(html.unescape(n[1])) for n in nodes)


def key_of(nodes):
    """(key, tags): the words with each tag replaced by its number, and the tags those numbers stand for."""
    tags = []

    def walk(items):
        out = ''
        for n in items:
            if n[0] == 'text':
                out += html.unescape(n[1]).replace('<', TYPED)
            else:
                i = len(tags)
                tags.append((n[1], n[3]) if n[0] == 'el' else (n[1], None))
                out += '<%d>%s</%d>' % (i, walk(n[2]), i) if n[0] == 'el' else '<%d/>' % i
        return out
    return re.sub(r'\s+', ' ', walk(nodes)).strip(), tags


def put_back(words, tags):
    out = ''
    for part in re.split(r'(</?\d+/?>)', words):
        if MARK.fullmatch(part):
            opening, closing = tags[int(re.search(r'\d+', part)[0])]
            out += closing if part[1] == '/' else opening
        else:
            out += html.escape(part.replace(TYPED, '<'), quote=False)
    return out


def segment(nodes, parent, put):
    """Give put() every smallest piece that reads as one sentence, and put the result back."""
    first, last = 0, len(nodes)
    blank = lambda n: n[0] == 'atom' or (not n[1].strip() if n[0] == 'text' else not has_words([n]) and not re.search(r'\w', html.unescape(re.sub(r'<[^>]+>', '', source(n[2])))))
    while first < last and blank(nodes[first]):
        first += 1
    while last > first and blank(nodes[last - 1]):
        last -= 1
    middle = nodes[first:last]
    if not has_words(middle):
        return source(nodes)
    before, after = source(nodes[:first]), source(nodes[last:])
    # a label and what follows it with no space between are set on lines of their own: two pieces, not a sentence
    for i in range(len(middle) - 1):
        if middle[i][0] == 'el' and middle[i + 1][0] == 'text' and re.match(r'\w', html.unescape(middle[i + 1][1])):
            return before + segment(middle[:i + 1], parent, put) + segment(middle[i + 1:], parent, put) + after
    elements = [n for n in middle if n[0] == 'el']
    loose = any(n[0] == 'text' and re.search(r'[^\s/·|→×]', html.unescape(n[1])) for n in middle)
    heading = len(elements) > 1 and all(n[1].startswith('<span') for n in elements) and re.match(r'<(h[1-3]|p class="ask")', parent or '')
    if loose or heading:
        text = source(middle)
        lead, tail = re.match(r'\s*', text)[0], re.search(r'\s*$', text)[0]
        return before + lead + put(middle) + tail + after
    return before + ''.join(own(n, put) if n[0] == 'el' else n[1] for n in middle) + after


def own(n, put):
    if THEIRS.search(n[1]):
        return source([n])
    return n[1] + segment(n[2], n[1], put) + n[3]


def walk(page, put, attribute, other):
    """Rebuild the page: put(nodes) for each piece of text, attribute(text) for words in attributes, other(tag) for
    every tag. What stands inside dir="auto" was written by a member and is left alone."""
    out, run, parent, theirs = [], [], '', []

    def flush():
        nonlocal run
        if run:
            nodes = tree(run)
            out.append(source(nodes) if theirs else segment(nodes, parent, put))
            run = []

    def tag(src):
        return ATTR.sub(lambda m: m[1] + h(attribute(html.unescape(m[2]))) + m[3], other(src))
    for kind, src in blocks(page):
        if kind == 'text':
            run.append((kind, src))
        elif kind != 'block':
            run.append((kind, tag(src) if src.startswith('<') and not src.startswith(('<!--', '</')) else src))
        else:
            flush()
            name = (NAME.match(src) or [None, ''])[1].lower()
            if src.startswith('</'):
                if theirs and theirs[-1] == name:
                    theirs.pop()
            elif theirs and name == theirs[-1] and name not in VOID:
                theirs.append(name)
            elif THEIRS.search(src) and name not in VOID and name not in ('input', 'select') and not theirs:
                theirs.append(name)
            out.append(src if src.startswith(('</', '<!', '<script', '<style')) else tag(src))
            parent = src
    flush()
    return ''.join(out)


# ------------------------------------------------------------- a page in one language

def translate(page, lang, rel, exists, scripts):
    """One English page (rel is its path) in one language. exists: the paths that also exist in that language."""
    here = os.path.dirname(rel)

    def address(value):
        """A page that exists in this language keeps its relative address; everything else is found from the top of the site."""
        path = re.split(r'[?#]', value)[0]
        if not path or re.match(r'^([a-z]+:|//|/)', value):
            return value
        target = os.path.normpath(os.path.join(here, path)).replace(os.sep, '/')
        target = '' if target == '.' else target
        if path.endswith(('/', '.')) or path in ('.', './', '..'):
            target = (target + '/' if target else '') + 'index.html'
        if target in exists:
            return value
        folder = path.endswith('/') and target.endswith('index.html')
        return '../' * (rel.count('/') + 1) + (target[:-len('index.html')] if folder else target) + value[len(path):]

    def links(tag):
        tag = LINK.sub(lambda m: m[1] + (', '.join(address(x.strip()) for x in m[2].split(',')) if 'srcset' in m[1] else address(m[2])) + m[3], tag)
        if META.match(tag):
            tag = re.sub(r'content="([^"]*)"', lambda m: 'content="%s"' % h(title(html.unescape(m[1]))), tag)
        return tag

    def title(text):
        found = lang.get(text) if text in lang.strings else None
        if found is None and ' · ' in text:
            return ' · '.join(lang.get(x) or x for x in text.split(' · '))
        return found or lang.get(text) or text

    def put(nodes):
        key, tags = key_of(nodes)
        found = lang.get(key)
        if found is not None:
            return put_back(found, tags)
        plain = source(nodes)
        words = html.unescape(re.sub(r'<[^>]+>', ' ', plain))
        if arabic.is_arabic(words, True):
            same = lang.dir == 'ltr' or (arabic.language(words) == 'ar') == (lang.code == 'ar')
            return plain if same else '<bdi%s>%s</bdi>' % (arabic.attributes(words), plain.strip())
        return plain if quiet[0] else '<span lang="en" dir="ltr">%s</span>' % plain.strip()
    quiet = [False]

    head, rest = page.split('</head>', 1)
    head = re.sub(r'<title>(.*?)</title>', lambda m: '<title>%s</title>' % h(title(html.unescape(m[1]))), head, flags=re.S)
    head = ''.join(x if x.startswith(('<!--', '<script', '<style')) else links(x) if x.startswith('<') else x for x in TOKEN.split(head))
    head = head.replace('<html lang="en" dir="ltr"', '<html lang="%s" dir="%s"' % (lang.code, lang.dir), 1)
    head = re.sub(r'url\((["\']?)assets/', r'url(\1../assets/', head)

    data = re.search(r'<script type="application/json" id="page-data">(.*?)</script>', rest, re.S)
    main = None
    if rel.startswith(LEGAL):      # the words between the page's top and its end stay English
        at = rest.index('<div class="wrap', rest.index('</h1>'))
        end = rest.index('</main>')
        main = '<div class="wrap"><p class="notice" style="margin-top:28px">%s</p></div>\n<div lang="en" dir="ltr">%s</div>\n' % (
            h(lang.get(LEGAL_NOTE) or LEGAL_NOTE),
            ''.join(links(x) if x.startswith('<') and not x.startswith('<!--') else x for x in TOKEN.split(rest[at:end])))
        rest = rest[:at] + '<!--LEGAL-->' + rest[end:]
    options = lambda m: m[1] + h(lang.get(html.unescape(m[2]).strip()) or html.unescape(m[2]).strip()) + m[3]
    kept = {}

    def select(m):
        kept[len(kept)] = LINK.sub(lambda x: x[0], re.sub(r'(<option[^>]*>)([^<]*)(</option>)', options, m[0]))
        return '<input data-kept="%d">' % (len(kept) - 1)
    rest = re.sub(r'<select\b.*?</select>', select, rest, flags=re.S)
    rest = walk(rest, put, lambda t: lang.get(t) or t, links)
    rest = re.sub(r'<input data-kept="(\d+)">', lambda m: kept[int(m[1])], rest)
    rest = re.sub(r'<textarea ', '<textarea lang="en" dir="ltr" ', rest)
    if main:
        rest = rest.replace('<!--LEGAL-->', main)
    rest = re.sub(r'(<script\b[^>]*\bsrc=")([^"]+)(")', lambda m: m[1] + address(m[2]) + m[3], rest)
    if data:
        rest = re.sub(r'(<script type="application/json" id="page-data">).*?(</script>)',
                      lambda m: m[1] + js_json(page_data(json.loads(data[1]), lang)) + m[2], rest, count=1, flags=re.S)
        words = script_words(lang, scripts, rest)
        rest = rest.replace('<script type="application/json" id="page-data">',
                            '<script type="application/json" id="i18n">%s</script><script type="application/json" id="page-data">' % js_json(words), 1)
    elif any(s in rest for s in ('assets/help.', 'assets/copy.', 'assets/corrections.')):
        rest = rest.replace('</main>', '</main>\n<script type="application/json" id="i18n">%s</script>' % js_json(script_words(lang, scripts, rest)), 1)
    return head + '</head>' + rest


LEGAL_NOTE = 'This page is in English only, because its exact words matter. Ask someone you trust to read it with you if you need help.'
AI_NOTE = 'This translation was made with AI and nobody has checked it yet, so it may contain mistakes. <0>Read this page in English</0>'


def script_words(lang, scripts, page):
    """The translations of the words this page's scripts show, and no others."""
    used = [n for n in re.findall(r'<script src="[^"]*/([\w-]+)\.[0-9a-f]+\.js"', page) if n in scripts]
    for n in used:
        if n not in lang.said:
            text = re.sub(r'\\u([0-9a-f]{4})', lambda m: chr(int(m[1], 16)), scripts[n])
            lang.said[n] = {k for k in lang.strings if "'" + k.replace("'", "\\'") + "'" in text}
    return {k: v for k, v in lang.strings.items() if any(k in lang.said[n] for n in used)}


def page_data(d, lang):
    say = lambda t: lang.part(t) if isinstance(t, str) else t
    for c in d.get('countries') or []:
        c['aliases'] = c.get('aliases', []) + [c['name']]     # the English name still finds the country
        c['name'] = lang.countries.get(c['name'], c['name'])
    for it in d.get('index') or []:
        if it['type'] in ('programme', 'page'):
            it['words'] = ' '.join([it.get('words') or '', it['title']])
            it['title'], it['summary'] = lang.get(it['title']) or it['title'], lang.get(it['summary']) or it['summary']
            if (it.get('url') or '').startswith(ONLY_ENGLISH):
                it['url'] = '../' + it['url']     # there is no page in this language, so lead to the English one
    for o in d.get('opps') or []:
        o['search'] = ' '.join(str(o.get(k) or '') for k in ('where', 'who'))
        for k in ('who', 'age', 'where', 'cost', 'deadline'):
            o[k] = say(o.get(k))
    if 'api' in d:
        d['api'] = '../' + d['api']
    return d


# ------------------------------------------------------------- the language menu

GLOBE = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" '
         'aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9.2"/><path d="M2.8 12h18.4M12 2.8c5.6 5 5.6 13.4 0 18.4-5.6-5-5.6-13.4 0-18.4Z"/></svg>')


GLASS = '<span class="glass" aria-hidden="true"><i></i></span>'


def menu(place, langs, here, rel):
    """The list of languages, each linking to this same page. place: 'bar' (wide screens) or 'box' (the phone menu)."""
    depth = rel.count('/') + (here['code'] != 'en')
    route = rel[:-len('index.html')]
    items = ''
    for x in [ENGLISH] + [{'code': l.code, 'name': l.name} for l in langs]:
        url = '../' * depth + ('' if x['code'] == 'en' else x['code'] + '/') + route or './'
        items += '<li><a href="%s" lang="%s" hreflang="%s"%s>%s</a></li>' % (
            h(url), x['code'], x['code'], ' aria-current="true"' if x['code'] == here['code'] else '', h(x['name']))
    return ('<details class="langs langs-%s"><summary>%s<span class="sr-only">%s: </span><span lang="%s">%s</span></summary>%s<ul>%s</ul></details>'
            % (place, GLOBE, h(here['word']), here['code'], h(here['name']), GLASS if place == 'bar' else '', items))


def finish(page, langs, here, rel, base):
    """Put the language menu and the search engines' list of languages into a page."""
    if not langs or rel.startswith(ONLY_ENGLISH):
        return re.sub(r'<!--LANGS:[a-z]+-->', '', page)
    page = re.sub(r'<!--LANGS:([a-z]+)-->', lambda m: menu(m[1], langs, here, rel), page)
    if base and 'content="noindex"' not in page:
        route = rel[:-len('index.html')]
        full = lambda c: base.rstrip('/') + '/' + ('' if c == 'en' else c + '/') + route
        page = page.replace('</head>', ''.join('<link rel="alternate" hreflang="%s" href="%s">\n' % (c, h(full(c))) for c in ['en'] + [l.code for l in langs])
                            + '<link rel="alternate" hreflang="x-default" href="%s">\n</head>' % h(full('en')), 1)
        if here['code'] != 'en':
            page = page.replace('<link rel="canonical" href="%s">' % h(full('en')), '<link rel="canonical" href="%s">' % h(full(here['code'])))
    return page


def pages(ctx, written, scripts):
    """(path, text) of every page in every language, and the English pages with their language menu."""
    langs = ctx['languages']
    base = ctx['site'].get('base_url', '')
    english = [(rel, text) for rel, text in written if rel.endswith('.html')]
    exists = {rel for rel, _ in english if not rel.startswith(ONLY_ENGLISH)}
    out = [(rel, finish(text, langs, dict(ENGLISH, word='Language'), rel, base)) for rel, text in english]
    for lang in langs:
        here = {'code': lang.code, 'name': lang.name, 'word': lang.get('Language') or 'Language'}
        for rel, text in english:
            if rel not in exists:
                continue
            page = translate(text, lang, rel, exists, scripts)
            if not lang.reviewed_by:
                up = '../' * (rel.count('/') + 1)
                note = put_back(lang.get(AI_NOTE) or AI_NOTE, [('<a href="%s" lang="%s">' % (h(up + rel[:-len('index.html')]), lang.code), '</a>')])
                page = page.replace('<!--AI-NOTE-->', '<p class="ai-note">%s</p>' % note)
            out.append((lang.code + '/' + rel, finish(page, langs, here, rel, base).replace('<!--AI-NOTE-->', '')))
    return [(rel, text.replace('<!--AI-NOTE-->', '')) for rel, text in out]
