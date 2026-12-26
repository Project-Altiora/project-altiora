import re

LETTERS = '\u0620-\u063f\u0641-\u064a\u066e\u066f\u0671-\u06d3\u06d5\u06ee\u06ef\u06fa-\u06fc\u06ff\u0750-\u077f\u08a0-\u08c7\ufb50-\ufbb1\ufbd3-\ufdfb\ufe70-\ufefc'
ARABIC = re.compile('[%s]' % LETTERS)
ELSEWHERE = re.compile('[\u0679-\u06a3\u06a5-\u06d3\u06d5\u0750-\u077f]')
OTHER = re.compile(r'[^\W\d_%s]' % LETTERS)
ENTITY = re.compile(r'&(?:#\w+|\w+);')
RUN = re.compile('[%s](?:(?:[^\\w&]|[\\d%s\u064b-\u065f\u0670])*[%s\u064b-\u065f\u0670])?' % (LETTERS, LETTERS, LETTERS))
PHONE = re.compile(r'(?<![\w+])\+?\d(?:[ ().-]*\d){6,14}(?!\w)')
TOKEN = re.compile(r'<(script|style|title|textarea|svg)\b.*?</\1>|<[^>]*>|[^<]+', re.S)
OWN = re.compile(r'<[^>]* dir="auto"')
PAGE = re.compile(r'<html lang="(ar|ur)"')
SAID = re.compile(r'<\w[^>]* lang="(?:ar|ur|und-Arab)"')
OPENS = re.compile(r'<(?!(?:br|hr|img|input|li|script|source|style|svg|textarea|title|wbr)\b)\w(?![^>]* lang=)')


def language(text):
    letters = ARABIC.findall(text)
    return 'und-Arab' if len(ELSEWHERE.findall(text)) * 25 > len(letters) else 'ar'


def is_arabic(text, own):
    words = ENTITY.sub(' ', text)
    first, ours, others = ARABIC.search(words), len(ARABIC.findall(words)), len(OTHER.findall(words))
    other = OTHER.search(words)
    return bool(first) and ours > others and (own or not other or first.start() < other.start())


def attributes(text):
    return ' lang="%s" dir="rtl"' % language(text)


def number(text):
    return '<bdo dir="ltr">%s</bdo>' % text


def numbers(text):
    return PHONE.sub(lambda m: number(m[0]), text)


def runs(text):
    return RUN.sub(lambda m: '<bdi%s>%s</bdi>' % (attributes(m[0]), numbers(m[0])), text)


def mark(page):
    if not ARABIC.search(page):
        return page
    out = [m[0] for m in TOKEN.finditer(page)]
    here = PAGE.search(page)
    for i, text in enumerate(out):
        if text.startswith('<') or not ARABIC.search(text):
            continue
        tag = out[i - 1] if i else ''
        if SAID.match(tag):
            continue
        if here and not (OWN.match(tag) and (language(text) == 'ar') != (here[1] == 'ar')):
            out[i] = text if tag.startswith('<option') else numbers(text)
            continue
        alone = OPENS.match(tag) and i + 1 < len(out) and out[i + 1].startswith('</')
        whole = is_arabic(text, alone and OWN.match(tag))
        if whole and alone:
            out[i - 1] = tag.replace(' dir="auto"', '')[:-1] + attributes(text) + '>'
            out[i] = text if tag.startswith('<option') else numbers(text)
        elif whole:
            inner = text.strip()
            out[i] = text.replace(inner, '<bdi%s>%s</bdi>' % (attributes(inner), numbers(inner)), 1)
        elif not tag.startswith('<option'):
            out[i] = runs(text)
    return ''.join(out)
