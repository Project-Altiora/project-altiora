#!/usr/bin/env python3
"""Builds the Project Altiora website from the pieces in src/ and content/.

    python3 build.py              the site, ready to host (index.html, the other pages and assets/)
    python3 build.py --preview    the same, plus records still waiting for review, each marked as such
    python3 build.py --inline     one self-contained file, altiora-preview.html, for previews that
                                  only accept a single file (the other pages are not included)
    python3 build.py --out DIR    write the site into DIR instead of beside this file

src/home.html       the home page (the V4 design): styles, the Health, Knowledge and Opportunity
                    views, What we do, Team, Start here, and its script
src/shell.html      the programmes page, programmes/: What we do, the sector pages and the programme
                    pages (it was the home page before; its climb is no longer built)
src/parts/          the Health, Knowledge and Opportunity sector pages
src/data/           the programme pages (health.json, knowledge.json, opportunity.json) and the
                    scholars (scholars.json)
src/media/          fonts, the home page's pictures (home/), sector pictures and programme pictures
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


def scholars_for_page(scholars):
    """The home page script reads each scholar as {name, bio, statement, photo, focus:[[foundation, interest, programme]]}."""
    out = []
    for s in scholars:
        item = {'name': s['name'], 'bio': s.get('bio', '')}
        if s.get('statement'):
            item['statement'] = s['statement']
        if s.get('photo'):
            item['photo'] = s['photo']
        item['focus'] = [[f['foundation'], f['interest'], f.get('programme', '')] for f in s['focus']]
        out.append(item)
    return out


HOME_PICTURES = ('portrait', 'ocean', 'tower', 'aerial', 'start', 'sphere') + tuple('sphere%d' % i for i in range(1, 10))


def build_home(asset, ctx):
    """The home page, from src/home.html (the V4 design): the morning-to-night pan across Health,
    Knowledge and Opportunity, and the What we do, Team and Start here views.

    Its pictures are in src/media/home/ and its fonts are the site's own (src/media/fonts/). The Team
    view reads the built team page and the Start here view reads search-index.json, both from this site."""
    media = lambda *p: os.path.join(SRC, 'media', *p)
    page = read('home.html')
    for n in ('instrument-serif-regular', 'instrument-serif-italic', 'instrument-sans-variable'):
        page = page.replace('/*FONT:%s*/' % n, asset(media('fonts', n + '.woff2')))
    page = page.replace('/*LOGO:mask*/', asset(media('home', 'logo-mask.svg')))
    page = page.replace('/*LOGO:icon*/', asset(media('logo', 'icon.png')))
    pics = {n: asset(media('home', n + '.webp')) for n in HOME_PICTURES}
    missing = [n for n, u in pics.items() if not u]
    if missing:
        raise SystemExit('src/media/home/ is missing: ' + ', '.join(n + '.webp' for n in missing))
    page = page.replace('/*PICS*/{}', json.dumps(pics, separators=(',', ':')))
    preload = []
    if not asset.inline:
        preload += ['<link rel="preload" href="%s" as="image" type="image/webp" fetchpriority="high">' % pics[n] for n in ('portrait', 'ocean')]
        preload += ['<link rel="preload" href="%s" as="font" type="font/woff2" crossorigin>' % asset(media('fonts', n + '.woff2'))
                    for n in ('instrument-serif-regular', 'instrument-sans-variable')]
    page = page.replace('<!--PRELOAD-->', '\n'.join(preload))
    return page


def build_programmes(asset, ctx):
    """The programmes page, programmes/, from src/shell.html: What we do, the three sector pages and the
    four programme pages (#health, #health/health-medical, ...), in the look they always had.

    src/shell.html was the home page before the V4 home page (src/home.html). Its home view (the climb)
    sits between HOME-ONLY markers and is left out here, so the film and its stills are not loaded."""
    media = lambda *p: os.path.join(SRC, 'media', *p)
    prefix = '../'
    site_asset = asset
    asset = lambda path, prefix=prefix: site_asset(path, prefix)
    asset.inline = site_asset.inline
    from altiora import site as sitegen
    slots = sitegen.home_slots(ctx, site_asset, prefix)
    page = re.sub(r'<!--HOME-ONLY-->.*?<!--/HOME-ONLY-->\n?', '', read('shell.html'), flags=re.S)
    page = page.replace("'/*HOME_URL*/'", "'%s'" % prefix)
    page = page.replace('<a class="brand" href="./" data-route="home">', '<a class="brand" href="%s" data-route="home">' % prefix)
    page = page.replace('href="#" data-route="home"', 'href="%s" data-route="home"' % prefix)
    areas = {k: json.loads(read('data', k + '.json')) for k in SECTORS}
    # apps live on their own programme page (apps/<id>.json "programme": "health/health-medical"),
    # only when the apps module is switched on; there is no separate apps page
    from altiora.site import on as module_on
    if module_on(ctx, 'apps'):
        for a in ctx['apps']:
            k, _, slug = (a.get('programme') or '').partition('/')
            for area in areas.get(k, []):
                if area.get('slug') == slug and a.get('title'):
                    area.setdefault('apps', []).append({'title': a['title'], 'summary': a.get('summary', ''), 'url': a.get('url', ''),
                                                        'cost': a.get('cost', ''), 'data': a.get('data_it_collects', '')})
    js = lambda v: json.dumps(v, ensure_ascii=False, indent=1).replace('</', '<\\/')
    page = page.replace('/*AREAS*/', js(areas))
    page = page.replace('/*SCHOLARS*/[]', js(scholars_for_page(ctx['home_scholars'])))
    for k in SECTORS:
        page = page.replace('<!--' + k.upper() + '-->', read('parts', k + '.html').strip())
        page = page.replace('/*ART:%s*/' % k, asset(media(k + '.jpg')))
    for k in SECTORS + ['intro']:
        # clips are optional: with no file the page simply shows the picture
        page = page.replace('/*VID:%s*/' % k, asset(media(k + '.mp4')))
        page = page.replace('/*ANIM:%s*/' % k, asset(media(k + '.webp')))
    fonts = sorted(n[:-6] for n in os.listdir(media('fonts')) if n.endswith('.woff2')) if os.path.isdir(media('fonts')) else []
    font_url = {}
    for n in fonts:
        font_url[n] = asset(media('fonts', n + '.woff2'))
        page = page.replace('/*FONT:%s*/' % n, font_url[n])

    page = page.replace('/*FRAMES*/[]', '[]').replace('/*STILLS*/[]', '[]').replace('/*STOPS*/null', 'null').replace('/*CLIMB*/null', 'null')
    prog_dir = media('programmes')
    prog = sorted(n for n in os.listdir(prog_dir) if n.endswith('.jpg')) if os.path.isdir(prog_dir) else []
    for name in ('full-mark.png', 'icon.png', 'full.jpg'):
        page = page.replace('/*LOGO:%s*/' % name.split('.')[0], asset(media('logo', name)))
    page = page.replace('/*PROGART*/{}', json.dumps({n[:-4]: asset(media('programmes', n)) for n in prog}))

    # Fetch the title's fonts straight away, so the first screen settles sooner.
    preload = []
    if not asset.inline:
        for n in ('instrument-serif-regular', 'instrument-sans-variable'):
            if n in font_url:
                preload.append('<link rel="preload" href="%s" as="font" type="font/woff2" crossorigin>' % font_url[n])
    page = page.replace('<!--PRELOAD-->', '\n'.join(preload))
    for key, value in slots.items():
        page = page.replace(key, value)
    return page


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
    files = sitegen.build_pages(ctx, out, asset, extra=[('programmes/index.html', build_programmes(asset, ctx))])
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
