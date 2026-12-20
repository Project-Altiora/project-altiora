#!/usr/bin/env python3
"""Builds the Project Altiora website from the pieces in src/ and content/.

    python3 build.py              the site, ready to host (index.html, the other pages and assets/)
    python3 build.py --preview    the same, plus records still waiting for review, each marked as such
    python3 build.py --inline     one self-contained file, altiora-preview.html, for previews that
                                  only accept a single file (the other pages are not included)
    python3 build.py --out DIR    write the site into DIR instead of beside this file

src/home.html       the home page (V6): styles, the cinematic journey and its navigation
src/data/           the four programmes (programmes.json, from the official pillar proposals) and
                    the scholars (scholars.json)
src/media/          fonts, the logo, the home page's pictures (home/) and smaller copies of them for
                    the other pages (pages/)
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
        '.css': 'text/css', '.js': 'text/javascript', '.vtt': 'text/vtt'}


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


HOME_PICTURES = ('portrait', 'ocean', 'tower', 'aerial', 'start', 'sphere') + tuple('sphere%d' % i for i in range(1, 10))


def picture_tiers(asset, folder):
    """Index only supplied exports. Keep the original as the small-screen fallback."""
    from altiora.images import _webp
    tiers = {}
    if asset.inline or not os.path.isdir(folder):
        return tiers
    for filename in sorted(os.listdir(folder)):
        if not filename.endswith('.webp'):
            continue
        name, _, suffix = filename[:-5].rpartition('-')
        if name not in HOME_PICTURES or not suffix.isdecimal():
            raise SystemExit('Expected NAME-WIDTH.webp in home/tiers: ' + filename)
        path = os.path.join(folder, filename)
        with open(path, 'rb') as source:
            w, h, _ = _webp(source.read())
        ratio = 1 if name.startswith('sphere') else 941 / 1672
        if str(w) != suffix or abs(w * ratio - h) > 1:
            raise SystemExit('Wrong resolution or aspect ratio in home/tiers: ' + filename)
        if name not in tiers:
            with open(os.path.join(os.path.dirname(folder), name + '.webp'), 'rb') as source:
                original, _, _ = _webp(source.read())
            tiers[name] = {original: None}
        if w in tiers[name]:
            raise SystemExit('Duplicate resolution in home/tiers: ' + filename)
        tiers[name][w] = asset(path)
    return tiers


def build_home(asset, ctx):
    """The home page, from src/home.html (V6): the morning-to-night pan across Health,
    Knowledge and Opportunity. The directory, team and start page are generated routes.

    Resolve links from the same public catalogue used by the other pages."""
    media = lambda *p: os.path.join(SRC, 'media', *p)
    # Compose the frontend before resolving the existing asset placeholders.
    page = re.sub(r'<!--include:([a-z-]+\.(?:css|js))-->',
                  lambda match: read('journey', match[1]), read('home.html'))
    for n in ('instrument-serif-regular', 'instrument-serif-italic', 'instrument-sans-variable'):
        page = page.replace('/*FONT:%s*/' % n, asset(media('fonts', n + '.woff2')))
    page = page.replace('/*LOGO:mask*/', asset(media('home', 'logo-mask.svg')))
    page = page.replace('/*LOGO:icon*/', asset(media('logo', 'icon.png')))
    pics = {n: asset(media('home', n + '.webp')) for n in HOME_PICTURES}
    missing = [n for n, u in pics.items() if not u]
    if missing:
        raise SystemExit('src/media/home/ is missing: ' + ', '.join(n + '.webp' for n in missing))
    page = page.replace('/*PICS*/{}', json.dumps(pics, separators=(',', ':')))
    tiers = picture_tiers(asset, media('home', 'tiers'))
    page = page.replace('/*TIERS*/{}', json.dumps(tiers, separators=(',', ':')))
    destinations = {m['id']: m['route'] for m in ctx['modules'] if m['on'] and m.get('route')}
    programmes = {sector: [{'title': a['title'], 'url': 'programmes/' + a['slug'] + '/'}
                            for a in ctx['areas'].values() if a['sector'] == sector] for sector in SECTORS}
    links = {'routes': destinations, 'programmes': programmes}
    payload = json.dumps(links, separators=(',', ':')).replace('<', r'\u003c')
    page = re.sub(r'/\*LINKS\*/\s*\{\}', lambda _: payload, page)
    # Never preload a fallback when the viewport may select a different export.
    if asset.inline:
        preload = []
    else:
        preload = ['<link rel="preload" href="%s" as="image" type="image/webp" fetchpriority="high">' % pics[n] for n in ('portrait', 'ocean') if n not in tiers]
        preload += ['<link rel="preload" href="%s" as="font" type="font/woff2" crossorigin>' % asset(media('fonts', n + '.woff2'))
                    for n in ('instrument-serif-regular', 'instrument-sans-variable', 'instrument-serif-italic')]
    page = page.replace('<!--PRELOAD-->', '\n'.join(preload))
    if sitegen_on(ctx, 'analytics') and not asset.inline:
        page = page.replace('</body>', '<script src="%s" defer></script></body>' % asset(os.path.join(HERE, 'static', 'stats.js')), 1)
    return page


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
    ap.add_argument('--today', default=None, help='build as if it were this date (YYYY-MM-DD); used by tests')
    args = ap.parse_args(argv)
    out = os.path.abspath(args.out)

    sys.path.insert(0, HERE)
    from altiora import site as sitegen  # every page other than the home page

    ctx = sitegen.load(args.content, src=SRC, preview=args.preview, today=args.today)
    asset = Assets(out, inline=args.inline)
    page = build_home(asset, ctx)

    if args.inline:
        target = os.path.join(out, 'altiora-preview.html')
        write(target, page)
        print('%s written: %.1f MB' % (os.path.relpath(target), len(page.encode('utf-8')) / 1e6))
        return 0

    write(os.path.join(out, 'index.html'), page)
    files = sitegen.build_pages(ctx, out, asset)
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
