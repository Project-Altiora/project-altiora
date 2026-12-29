import io, sys
import numpy as np
from PIL import Image
sys.path.insert(0, '/tmp/claude-0/s/060437587266/scratchpad/tools')
from clouds3 import paint
O = '/tmp/claude-0/s/060437587266/scratchpad/clouds/'
d = np.load(O + 'v5.npz')
s, A = d['s'].astype('float64'), d['a'].astype('float64')
h, w = A.shape
y = np.linspace(-1, 1, h)[:, None]
lo, hi = np.percentile(s[A > .5], 3), np.percentile(s[A > .5], 97)
def squeeze(v, k, up):
    src = np.clip((np.arange(h) - h / 2 - up) / k + h / 2, 0, h - 1)
    a = np.floor(src).astype(int); f = (src - a)[:, None]; b = np.minimum(a + 1, h - 1)
    raw = (np.arange(h) - h / 2 - up) / k + h / 2
    return (v[a] * (1 - f) + v[b] * f), ((raw >= 0) & (raw <= h - 1))[:, None]
def behind(shift, k, up, shade):
    (a, inside), (l, _) = squeeze(np.roll(A[:, ::-1], shift, 1), k, up), squeeze(np.roll(s[:, ::-1], shift, 1), k, up)
    a = a * inside * np.clip((1 - np.abs(y) / k) / .12, 0, 1)
    return a, l - shade * (hi - lo)
best = None
for shift in range(0, w, 24):
    a, _ = behind(shift, .8, 0, 0)
    u = 1 - (1 - A) * (1 - a)
    score = (u[np.abs(y[:, 0]) < .42] < .93).sum()
    if best is None or score < best[0]: best = (score, shift)
print('left open', best)
a2, s2 = behind(best[1], .8, 0, .1)
B = 1 - (1 - A) * (1 - a2)
L = (A * s + (1 - A) * a2 * s2) / np.maximum(B, 1e-4)
im = np.asarray(paint(L, B, lo, hi)).astype('float64')
def encode(a, q, speed):
    f = io.BytesIO(); Image.fromarray(a.round().astype('uint8'), 'RGBA').save(f, 'AVIF', quality=q, subsampling='4:2:0', speed=speed); b = f.getvalue()
    return b, np.asarray(Image.open(io.BytesIO(b)).convert('RGBA')).astype('float64')
def seam(o):
    m = o[:, 0, 3] > 128
    low = lambda v: np.convolve(v, np.ones(12) / 12, 'same')
    j = [np.abs(low(o[m, 0, c] - o[m, -1, c])).mean() for c in range(3)]
    return float(np.mean(j))
q = 34
found = min((seam(encode(np.roll(im, r, 1), q, 4)[1]), r) for r in range(0, w, 30))
print('best turn', found)
b, o = encode(np.roll(im, found[1], 1), q, 0)
print(len(b), 'seam', round(seam(o), 2), 'alpha in the middle', o[int(h * .3):int(h * .7), :, 3].min())
open(O + 'bank7.avif', 'wb').write(b)
W = Image.new('RGB', (1440, 400), (24, 18, 48)); tile = Image.open(io.BytesIO(b)).convert('RGBA')
for x in (-360, 360, 1080): W.paste(tile, (x, 0), tile)
W.save(O + 'bank7.png')
