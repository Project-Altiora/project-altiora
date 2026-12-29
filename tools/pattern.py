import sys, glob, os, numpy as np
from PIL import Image
name, w, dsf = sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 1
d = os.environ.get('DIR', '/tmp/claude-0/s/060437587266/scratchpad/pattern')
PPD = float(os.environ.get('PPD', '46')) * dsf
N = int(round(PPD * 2))
lin = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
rows = []
for f in sorted(glob.glob(f'{d}/{name}-{w}-*.png'), key=lambda f: float(f.rsplit('-', 1)[1][:-4])):
    a = lin(np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255)
    Y = a @ np.array([.2126, .7152, .0722], np.float32)
    H, W = Y.shape
    win = np.outer(np.hanning(N), np.hanning(N))
    fy, fx = np.meshgrid(np.fft.fftfreq(N) * PPD, np.fft.rfftfreq(N) * PPD, indexing='ij')
    r = np.hypot(fx, fy); band = (r >= 1.2) & (r <= 9)
    risky = total = 0; worst = 0; peakf = []
    for y in range(0, H - N + 1, N // 2):
        for x in range(0, W - N + 1, N // 2):
            t = Y[y:y+N, x:x+N]; m = t.mean(); F = np.abs(np.fft.rfft2((t - m) * win)) ** 2
            total += 1
            e = F[band].sum()
            if e <= 0: continue
            k = np.argmax(np.where(band, F, 0)); fy0, fx0 = fy.flat[k], fx.flat[k]
            near = ((np.hypot(fx - fx0, fy - fy0) < 1.1) | (np.hypot(fx + fx0, fy + fy0) < 1.1)) & band
            share = F[near].sum() / F[r > .6].sum()
            amp = 2 * np.sqrt(2 * F[near].sum()) / win.sum() * np.sqrt(N * N / 1.0) / N
            amp = 2 * np.sqrt(F.flat[k] * 1.0) / win.sum()
            peak = 2 * amp; con = amp / max(m, 1e-4)
            if con > .1 and amp * 2 * 300 > 20 and share > .25: risky += 1; peakf.append(r.flat[k])
            worst = max(worst, con)
    rows.append((float(f.rsplit('-', 1)[1][:-4]), risky / total, worst, np.median(peakf) if peakf else 0))
for x, s, c, f in rows: print(f'{x:5.2f}  striped {100*s:4.0f}%  strongest {c:4.2f}  about {f:3.1f} lines per degree')
