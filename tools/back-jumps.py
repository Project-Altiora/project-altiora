import sys, glob
import numpy as np
from PIL import Image
for d in sys.argv[1:]:
    f = sorted(glob.glob(d + '/f-*.png'))
    a = [np.asarray(Image.open(x).convert('L').resize((235, 147))).astype(float) for x in f]
    out = []
    for i in range(3, len(a) - 1):
        near = abs(a[i] - a[i-1]).mean(); far = min(abs(a[i] - a[j]).mean() for j in range(max(0, i-9), i-1)); nxt = abs(a[i+1] - a[i-1]).mean()
        if near > 3 and (far < near * .5 or nxt < near * .5): out.append((i, round(near, 1), round(far, 1), round(nxt, 1)))
    print(d.split('/')[-1], len(f), 'frames, odd ones:', out)
