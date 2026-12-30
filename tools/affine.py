import sys
import numpy as np
from PIL import Image
def load(p): return np.asarray(Image.open(p).convert('L')).astype(float)
def fit(p, q):
    gy, gx = np.gradient((p + q) / 2); h, w = p.shape
    Y, X = np.mgrid[0:h, 0:w]; X = X - w / 2; Y = Y - h / 2
    G = np.stack([gx, gx * X, gy, gy * Y], -1).reshape(-1, 4); d = (p - q).reshape(-1)
    v = np.linalg.lstsq(G, d, rcond=None)[0]
    return 'x %+.2f px, width %+.3f %%, y %+.2f px, height %+.3f %%' % (v[0], v[1] * 100, v[2], v[3] * 100)
a, b = load(sys.argv[1]), load(sys.argv[2])
print(' ', fit(a, b), ' mean %.2f' % np.abs(a - b).mean())
