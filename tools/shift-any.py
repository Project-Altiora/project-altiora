import sys
import numpy as np
from PIL import Image
def cut(path, part):
    im = Image.open(path).convert('L'); w = im.width // 3
    return np.asarray(im.crop((part * w, 0, part * w + w, 620))).astype(float)
def shift(p, q):
    gy, gx = np.gradient((p + q) / 2); d = q - p
    A = np.array([[np.sum(gx * gx), np.sum(gx * gy)], [np.sum(gx * gy), np.sum(gy * gy)]])
    return -np.linalg.solve(A, np.array([np.sum(gx * d), np.sum(gy * d)]))
x = {'firefox page': cut(sys.argv[1], 0), 'firefox door': cut(sys.argv[1], 1), 'chromium page': cut(sys.argv[2], 0), 'chromium door': cut(sys.argv[2], 1)}
for n in list(x)[:2]:
    print(n, 'against chromium page', ['%.3f' % v for v in shift(x['chromium page'][120:], x[n][120:])])
