#!/usr/bin/env python3
"""Builds the Project Altiora website from the pieces in src/ and content/.

    python3 build.py              the site, ready to host (index.html, the other pages and assets/)
    python3 build.py --preview    the same, plus records still waiting for review, each marked as such
    python3 build.py --inline     one self-contained file, altiora-preview.html, for previews that
                                  only accept a single file (the other pages are not included)
    python3 build.py --out DIR    write the site into DIR instead of beside this file

src/home.html       the home page: four screens drawn as an engraving, and the page under them. Its words
                    are in content/home.json, its styles and film code in src/journey/
src/data/           the four programmes (programmes.json)
src/media/          fonts, the logo, the film's plates, line fields and settled frames (home/film/) and the
                    pictures the other pages use (pages/)
altiora/, static/   every other page, in the same design: What we do and the programme pages
                    (programmes/), Start here, Team, About, the finders and the forms
content/            everything the other pages show: opportunities, local help, contact details,
                    the module list and the forms. See EDITING.md.

Pictures and fonts are written to assets/ with a short fingerprint in their names, so a browser can
keep them for a long time and still gets the new file as soon as one changes.
"""
import argparse
import shutil, base64, hashlib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'src')
SECTORS = ['health', 'knowledge', 'opportunity']
MIME = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
        '.avif': 'image/avif', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
        '.css': 'text/css', '.js': 'text/javascript', '.vtt': 'text/vtt', '.bin': 'application/octet-stream'}


def read(*p):
    with open(os.path.join(SRC, *p), encoding='utf-8') as f:
        return f.read()


def _put(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    if os.path.exists(path):
        return
    with open(path + '.tmp', 'wb') as f:
        f.write(data)
    os.replace(path + '.tmp', path)


class Assets:
    """Copies a file into assets/ under a fingerprinted name and returns the address to use for it.

    In inline mode the file is embedded instead, as before, so the page stays a single file."""

    def __init__(self, out, inline=False):
        self.inline = inline
        self.dir = os.path.join(out, 'assets')
        self.written = {}

    def add_bytes(self, name, data, prefix=''):
        base, ext = os.path.splitext(name)
        ext = ext.lower()
        if self.inline:
            return 'data:%s;base64,%s' % (MIME.get(ext, 'application/octet-stream'), base64.b64encode(data).decode())
        fname = '%s.%s%s' % (base, hashlib.sha256(data).hexdigest()[:10], ext)
        _put(os.path.join(self.dir, fname), data)
        self.written[fname] = True
        return prefix + 'assets/' + fname

    def __call__(self, path, prefix=''):
        if not path or not os.path.exists(path):
            return ''
        with open(path, 'rb') as f:
            return self.add_bytes(os.path.basename(path), f.read(), prefix)

    def prune(self):
        """Remove fingerprinted files no page uses any more."""
        if self.inline or not os.path.isdir(self.dir):
            return
        for n in os.listdir(self.dir):
            if n not in self.written:
                os.remove(os.path.join(self.dir, n))


FILM = ('wave-lines.bin', 'wave-tone.webp', 'wave-clear.webp', 'wave-warm.webp', 'wave-white.webp', 'person-lines.bin', 'person-tone.webp', 'person-skin.webp', 'person-ink.webp', 'face-lines.bin',
        'mountain-lines.bin', 'mountain-tone.webp', 'mountain-clear.webp', 'mountain-warm.webp', 'climber.webp', 'earth-land.webp', 'earth-light.webp')
STILLS = ('hero', 'health', 'knowledge', 'opportunity')
# the pictures are found from the script's own address, so the film also plays on /es/ and the other languages
FILM_FILES = "((m,at)=>{for(const n in m)if(!m[n].startsWith('data:'))m[n]=at+m[n];return m})(%s,((document.currentScript||{}).src||'').replace(/assets\\/[^/]*$/,''))"
TALL = '(max-aspect-ratio: 95/100),(max-width: 1000px)'


def still(asset, media, name):
    """One settled frame of the film: the home page for anyone who asks for reduced motion, saves data, or
    has no WebGL 2 or no JavaScript. While the film plays, the browser never fetches it. In Arabic and Urdu the
    pictures are mirrored; the Earth has one of its own there, because Africa may not be back to front."""
    at = lambda shape, kind, side='': asset(media('home', 'film', 'still-%s-%s%s.%s' % (name, shape, side, kind)))
    pair = lambda shape, kind: '"%s"%s' % (at(shape, kind), ' data-rtl="%s"' % at(shape, kind, '-rtl') if name == 'opportunity' else '')
    sources = ''.join('<source%s srcset=%s type="image/%s">' % (' media="%s"' % TALL if shape == 'tall' else '', pair(shape, kind), kind) for shape in ('tall', 'wide') for kind in ('avif', 'webp'))
    return '<picture class="still">%s<img src=%s alt="" loading="lazy" decoding="async"></picture>' % (sources, pair('wide', 'webp'))


def build_home(asset, ctx):
    """The home page: src/home.html filled with the words in content/home.json, and the film.

    The scroll engine stands inside the page, so the first gesture already counts. The film's code and
    plates load after the first words are on screen. docs/JOURNEY.md explains how it is directed."""
    from altiora import home
    from altiora.site import FONTS, lean
    media = lambda *p: os.path.join(SRC, 'media', *p)
    page = re.sub(r'<!--include:([a-z-]+\.(?:css|js))-->', lambda match: read('journey', match[1]).strip(), read('home.html'))
    page = page.replace('/*HEADER*/', read('header', 'header.css').strip())
    lost = [n for n in FILM + tuple('still-%s-%s.webp' % (n, s) for n in STILLS for s in ('wide', 'tall') + ('wide-rtl', 'tall-rtl') * (n == 'opportunity'))
            if not os.path.exists(media('home', 'film', n))]
    if lost:
        raise SystemExit('src/media/home/film/ is missing: ' + ', '.join(lost))
    page = home.render(ctx, page, lambda n: asset(media('home', 'film', n + '.webp')), asset)
    for n in FONTS:
        page = page.replace('/*FONT:%s*/' % n, asset(media('fonts', n + '.woff2')))
    page = re.sub(r'/\*LOGO:([a-z0-9-]+)\*/', lambda m: asset(media('logo', m[1] + '.png')), page)
    page = page.replace('/*LOGO*/', asset(media('home', 'logo-mask.svg')))
    page = re.sub(r'/\*SKY:([a-z]+)\*/', lambda m: asset(media('home', 'sky', m[1] + '.svg')), page)
    page = re.sub(r'<!--STILL:([a-z]+)-->', lambda m: still(asset, media, m[1]), page)
    part = lambda *names: lean("(()=>{'use strict';\n%s})();" % '\n'.join(read('journey', n + '.js') for n in names))
    page = page.replace('<!--LID-->', part('maths', 'motion', 'lid', 'start'))
    files = json.dumps({n.rsplit('.', 1)[0]: asset(media('home', 'film', n)) for n in FILM}, separators=(',', ':'))
    code = "(()=>{'use strict';\nconst MEDIA=%s;\n%splayFilm(window.altioraStage);\n})();\n" % (
        FILM_FILES % files, '\n'.join(read('journey', n + '.js') for n in ('maths', 'gl', 'shader', 'engraving', 'dawn')))
    page = page.replace('<!--FILM-->', '<template class="film-script"><script src="%s"></script></template>' % asset.add_bytes('film.js', lean(code).encode('utf-8')))
    preload = []
    if not asset.inline:
        font = lambda n: asset(media('fonts', n + '.woff2'))
        preload = ['<link rel="preload" href="%s"%s as="font" type="font/woff2" crossorigin>' % (font(n), ' data-ru="%s"' % font(ru) if ru else '')
                   for n, ru in (('noto-serif-display-latin', ''), ('instrument-sans-variable', 'noto-serif-display-cyrillic'))]
    page = page.replace('<!--PRELOAD-->', '\n'.join(preload))
    page = page.replace('<!--HEADER-->', '' if asset.inline else '<script src="%s" defer></script>' % sitegen_header(ctx, asset))
    if sitegen_on(ctx, 'analytics') and not asset.inline:
        page = page.replace('</body>', '<script src="%s" defer></script></body>' % asset.add_bytes('stats.js', lean(open(os.path.join(HERE, 'static', 'stats.js'), encoding='utf-8').read()).encode('utf-8')), 1)
    return page


def sitegen_header(ctx, asset):
    from altiora import site
    return site.header_script(ctx, asset)


def sitegen_on(ctx, mid):
    m = ctx['mods'].get(mid)
    return bool(m and m['on'])


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + '.tmp', 'w', encoding='utf-8') as f:
        f.write(text)
    os.replace(path + '.tmp', path)


def main(argv=None):
    ap = argparse.ArgumentParser(description='Build the Project Altiora website.')
    ap.add_argument('--inline', action='store_true', help='write one self-contained preview file')
    ap.add_argument('--preview', action='store_true', help='include records still waiting for review, marked as such')
    ap.add_argument('--out', default=HERE, help='where to write the site (default: beside this file)')
    ap.add_argument('--content', default=os.path.join(HERE, 'content'), help='the content folder to build from')
    ap.add_argument('--without', action='append', default=[], metavar='FOLDER/FILE',
                    help='leave out a record, for example opportunities/one.json; can be given more than once')
    ap.add_argument('--today', default=None, help='build as if it were this date (YYYY-MM-DD); used by tests')
    args = ap.parse_args(argv)
    out = os.path.abspath(args.out)

    sys.path.insert(0, HERE)
    from altiora import site as sitegen  # every page other than the home page

    asset = Assets(out, inline=args.inline)
    try:
        ctx = sitegen.load(args.content, src=SRC, preview=args.preview, today=args.today, without=args.without)
        if not args.inline:
            sitegen.try_records(ctx, asset)
    except sitegen.ContentError as e:
        for p in str(e).splitlines():
            print('PROBLEM:', p)
        return 1
    page = build_home(asset, ctx)

    if args.inline:
        page = re.sub(r'<!--(?:LANGS:[a-z]+|AI-NOTE)-->', '', page)
        target = os.path.join(out, 'altiora-preview.html')
        write(target, page)
        print('%s written: %.1f MB' % (os.path.relpath(target), len(page.encode('utf-8')) / 1e6))
        return 0

    files = sitegen.build_pages(ctx, out, asset, home=page)
    asset.prune()
    problems = sitegen.check_output(ctx, out, ['index.html'] + files)
    print('index.html written: %.0f KB; %d other files; %d assets%s' % (
        len(page.encode('utf-8')) / 1024, len(files), len(asset.written),
        ' (preview build: includes records waiting for review)' if args.preview else ''))
    for p in problems:
        print('PROBLEM:', p)
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
