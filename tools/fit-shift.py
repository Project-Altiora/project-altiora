import sys
import numpy as np
from PIL import Image
im = np.asarray(Image.open(sys.argv[1]).convert('L')).astype(float)
w = im.shape[1] // 3
a, b = im[:620, :w], im[:620, w:2 * w]
def shift(p, q):
    gy, gx = np.gradient((p + q) / 2)
    d = q - p
    A = np.array([[np.sum(gx * gx), np.sum(gx * gy)], [np.sum(gx * gy), np.sum(gy * gy)]])
    v = -np.linalg.solve(A, np.array([np.sum(gx * d), np.sum(gy * d)]))
    return v
for y0 in range(100, 620, 130):
    print(' '.join('%6.3f,%6.3f' % tuple(shift(a[y0:y0 + 130, x0:x0 + 128], b[y0:y0 + 130, x0:x0 + 128])) for x0 in range(0, w, 128)))
