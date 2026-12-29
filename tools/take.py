import sys, os, gzip, shutil
import numpy as np
D, OUT = sys.argv[1], '/home/user/project-altiora/src/media/home/film/'
sizes = {'person': (240, 240), 'wave': (278, 210), 'mountain': (285, 210)}
for a in sys.argv[2:]:
    n, w, h = a.split(':'); sizes[n] = (int(w), int(h))
total = 0
for n, (w, h) in sizes.items():
    raw = np.frombuffer(open(D + '/data/%s.bin' % n, 'rb').read(), dtype='<i2')
    if raw.size != w * h: raise SystemExit('%s holds %d numbers, not %d by %d' % (n, raw.size, w, h))
    a = raw.reshape(h, w).astype(np.int32)
    d = np.diff(np.diff(a, axis=1, prepend=0), axis=0, prepend=0).astype('<i2').astype(np.int32)
    z = ((d << 1) ^ (d >> 31)) & 0xffff
    b = (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()
    back = np.frombuffer(b, dtype=np.uint8); m = back.size // 2; y = back[:m].astype(np.int32) | (back[m:].astype(np.int32) << 8)
    y = (y >> 1) ^ -(y & 1); y = y.reshape(h, w); y = np.cumsum(np.cumsum(y, axis=0), axis=1).astype(np.int16)
    assert (y == a.astype(np.int16)).all(), n
    open(OUT + n + '-lines.bin', 'wb').write(b); total += len(gzip.compress(b, 9)); print(n, len(gzip.compress(b, 9)))
for f in sorted(os.listdir(D + '/data')):
    if f.endswith('.webp'):
        name = {'land.webp': 'earth-land.webp', 'albedo.webp': 'earth-light.webp'}.get(f, f)
        shutil.copy(D + '/data/' + f, OUT + name); total += os.path.getsize(OUT + name)
print('in all', total)
