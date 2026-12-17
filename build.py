#!/usr/bin/env python3
"""Builds index.html from the pieces in src/.

    python3 build.py

src/shell.html    the page: styles, home page, scholars, scripts
src/parts/        the Health, Knowledge and Opportunity sector pages
src/data/         the text of the 24 focus-area pages
src/media/        sector pictures (.jpg), clips (.mp4) and their animated fallbacks (.webp)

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
    page = page.replace('/*VID:%s*/' % k, data_uri(k + '.mp4', 'video/mp4'))
    page = page.replace('/*ANIM:%s*/' % k, data_uri(k + '.webp', 'image/webp'))

with open(os.path.join(HERE, 'index.html'), 'w', encoding='utf-8') as f:
    f.write(page)
print('index.html written: %.1f MB' % (len(page.encode('utf-8')) / 1e6))
