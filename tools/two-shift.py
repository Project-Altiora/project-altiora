import json, sys
import numpy as np
from PIL import Image
im = Image.open(sys.argv[1]).convert('L'); W = im.width // 3
x0, y0, x1, y1 = [int(v) for v in sys.argv[2].split(',')]
f = lambda n: np.asarray(im.crop((n * W + x0, y0, n * W + x1, y1))).astype(float)
def shift(p, q):
    gy, gx = np.gradient((p + q) / 2); d = q - p
    A = np.array([[np.sum(gx * gx), np.sum(gx * gy)], [np.sum(gx * gy), np.sum(gy * gy)]])
    return -np.linalg.solve(A, np.array([np.sum(gx * d), np.sum(gy * d)]))
p, q = f(0), f(1)
print('  whole', ['%.3f' % v for v in shift(p, q)], 'mean %.2f' % np.abs(p - q).mean())
h, w = p.shape
for y in range(3):
    print('   ', '  '.join('%6.2f,%6.2f' % tuple(shift(p[y * h // 3:(y + 1) * h // 3, x * w // 4:(x + 1) * w // 4], q[y * h // 3:(y + 1) * h // 3, x * w // 4:(x + 1) * w // 4])) for x in range(4)))
