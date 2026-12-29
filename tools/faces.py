import os, random, sys
from PIL import Image, ImageDraw, ImageFilter
out = '/tmp/claude-0/s/060437587266/scratchpad/faces'
SKIN = ['#f2cfb4', '#e3b08c', '#c98d63', '#a56a43', '#7a4a2c', '#5a3521', '#ecc19c', '#d79f77']
HAIR = ['#1d1512', '#2f1f17', '#5a3a22', '#8c5c2f', '#c99a55', '#3a2a2a', '#111214', '#6d3b24']
BACK = [('#9db7c9', '#e9ddcf'), ('#c8a98c', '#f1e2cf'), ('#5f7a63', '#bcd0b4'), ('#40526b', '#9aa9bd'), ('#d8cfc4', '#ffffff'), ('#7b4a4f', '#d7a79d'), ('#2f3b46', '#7f8b94'), ('#e0b57c', '#fbe9c8')]
for i in range(40):
    r = random.Random(i * 7 + 3)
    S = 1024
    a, b = [Image.new('RGB', (1, 1), c).getpixel((0, 0)) for c in BACK[i % len(BACK)]]
    im = Image.new('RGB', (S, S))
    d = ImageDraw.Draw(im)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=tuple(int(a[k] + (b[k] - a[k]) * t) for k in range(3)))
    for _ in range(9):
        x, y, q = r.randint(0, S), r.randint(0, S), r.randint(60, 260)
        c = tuple(min(255, max(0, v + r.randint(-40, 40))) for v in a)
        d.ellipse([x - q, y - q, x + q, y + q], fill=c)
    im = im.filter(ImageFilter.GaussianBlur(46))
    d = ImageDraw.Draw(im)
    skin, hair, cloth = SKIN[r.randrange(8)], HAIR[r.randrange(8)], ['#20283a', '#6b2737', '#f3efe7', '#2f5d50', '#b5793b', '#4b4e6d'][r.randrange(6)]
    cx, cy = S // 2 + r.randint(-30, 30), 430 + r.randint(-24, 24)
    long = r.random() < .5
    if long:
        d.rounded_rectangle([cx - 240, cy - 250, cx + 240, cy + 430], 220, fill=hair)
    d.ellipse([cx - 430, 800, cx + 430, 1500], fill=cloth)
    d.rounded_rectangle([cx - 88, cy + 170, cx + 88, cy + 440], 70, fill=skin)
    d.ellipse([cx - 190, cy - 240, cx + 190, cy + 270], fill=skin)
    d.pieslice([cx - 214, cy - 272, cx + 214, cy + 150], 180, 360, fill=hair)
    d.ellipse([cx - 176, cy - 130, cx + 176, cy + 200], fill=skin)
    for s in (-1, 1):
        d.ellipse([cx + s * 76 - 22, cy - 6, cx + s * 76 + 22, cy + 22], fill='#fbf7f2')
        d.ellipse([cx + s * 76 - 11, cy - 4, cx + s * 76 + 11, cy + 20], fill='#2b1a12')
        d.line([(cx + s * 76 - 34, cy - 40), (cx + s * 76 + 34, cy - 44)], fill=hair, width=11)
    d.arc([cx - 70, cy + 70, cx + 70, cy + 160], 20, 160, fill='#8c3f3a', width=12)
    d.line([(cx, cy + 20), (cx - 16, cy + 84), (cx + 10, cy + 88)], fill='#0000', width=8)
    im = im.filter(ImageFilter.GaussianBlur(3))
    im.resize((512, 512), Image.LANCZOS).save(f'{out}/{i}-big.png')
    im.resize((128, 128), Image.LANCZOS).save(f'{out}/{i}-small.png')
