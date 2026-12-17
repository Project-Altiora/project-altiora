#!/usr/bin/env python3
"""Builds index.html from the pieces in src/.

    python3 build.py

src/shell.html    the page: styles, home page, scholars, scripts
src/parts/        the Health, Knowledge and Opportunity sector pages
src/data/         the text of the 24 focus-area pages
src/media/        sector pictures (.jpg) and, in frames/, the pictures that make up the scroll film

Everything is written into one self-contained index.html, so the site is a single file to host.
"""
import base64, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'src')
SECTORS = ['health', 'knowledge', 'opportunity']

def read(*p):
    with open(os.path.join(SRC, *p), encoding='utf-8') as f:
        return f.read()

def data_uri(name, mime):
    path = os.path.join(SRC, 'media', name)
    if not os.path.exists(path):
        return ''
    with open(path, 'rb') as f:
        return 'data:%s;base64,%s' % (mime, base64.b64encode(f.read()).decode())

page = read('shell.html')
areas = {k: json.loads(read('data', k + '.json')) for k in SECTORS}
page = page.replace('/*AREAS*/', json.dumps(areas, ensure_ascii=False, indent=1).replace('</', '<\\/'))
for k in SECTORS:
    page = page.replace('<!--' + k.upper() + '-->', read('parts', k + '.html').strip())
    page = page.replace('/*ART:%s*/' % k, data_uri(k + '.jpg', 'image/jpeg'))
for k in SECTORS + ['intro']:
    # clips are optional: with no file the page simply shows the picture
    has = lambda n: os.path.exists(os.path.join(SRC, 'media', n))
    page = page.replace('/*VID:%s*/' % k, data_uri(k + '.mp4', 'video/mp4') if has(k + '.mp4') else '')
    page = page.replace('/*ANIM:%s*/' % k, data_uri(k + '.webp', 'image/webp') if has(k + '.webp') else '')

# The scroll film: its pictures are separate files in frames/ beside index.html (they load as the
# visitor scrolls); the five stops are embedded so the page still works as a lone file.
frames_dir = os.path.join(HERE, 'frames')
frames = sorted(n for n in os.listdir(frames_dir) if n.endswith('.webp')) if os.path.isdir(frames_dir) else []
page = page.replace('/*FRAMES*/[]', json.dumps(['frames/' + n for n in frames]))
prog_dir = os.path.join(SRC, 'media', 'programmes')
prog = sorted(n for n in os.listdir(prog_dir) if n.endswith('.jpg')) if os.path.isdir(prog_dir) else []
page = page.replace('/*PROGART*/{}', json.dumps({n[:-4]: data_uri('programmes/' + n, 'image/jpeg') for n in prog}))
stops_file = os.path.join(SRC, 'media', 'stops.json')
if os.path.exists(stops_file):
    page = page.replace('/*STOPS*/null', json.dumps(json.load(open(stops_file))))
stills_dir = os.path.join(SRC, 'media', 'stills')
stills = sorted(n for n in os.listdir(stills_dir) if n.endswith('.webp')) if os.path.isdir(stills_dir) else []
page = page.replace('/*STILLS*/[]', json.dumps([data_uri('stills/' + n, 'image/webp') for n in stills]))

with open(os.path.join(HERE, 'index.html'), 'w', encoding='utf-8') as f:
    f.write(page)
print('index.html written: %.1f MB' % (len(page.encode('utf-8')) / 1e6))
