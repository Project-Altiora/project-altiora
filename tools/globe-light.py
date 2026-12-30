import gzip, re, sys
import numpy as np
sys.path.insert(0, '/home/user/project-altiora/tools')
from trace import thin
src, out, slack, q, least = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
text = open(src).read()
C, R = np.array([1904., 3291.]), 1125.
paths, n0, n1 = [], 0, 0
for fill, d in re.findall(r'<path fill="([^"]+)"[^>]* d="([^"]+)"', text):
    at, got, last = np.zeros(2), [], np.zeros(2)
    for part in re.split(r'(?<=z)|(?=M)', d):
        if not part or part.startswith('M0 0') and len(part) < 5:
            continue
        nums = np.array([float(x) for x in re.findall(r'-?\d+(?:\.\d+)?', part.replace('M0 0', ''))]).reshape(-1, 2)
        if not len(nums): continue
        pts = np.cumsum(nums, 0) + at
        at = pts[0].copy()
        n0 += len(pts)
        far = np.hypot(*(pts - C).T)
        if far.min() > R * 1.02: continue
        line = np.vstack([pts, pts[:1]])
        half = len(line) // 2
        line = np.concatenate([thin(line[:half + 1], slack), thin(line[half:], slack)[1:]])[:-1] if len(line) > 4 else line[:-1]
        x, y = line.T
        if abs(np.dot(x, np.roll(y, -1)) - np.dot(np.roll(x, -1), y)) / 2 < least: continue
        got.append(np.round((line - C + R) / q).astype(int))
    body, was = [], np.zeros(2, int)
    for line in got:
        keep = [line[0]] + [b for a, b in zip(line, line[1:]) if (a != b).any()]
        if len(keep) < 3: continue
        n1 += len(keep)
        body.append('m%d %d' % tuple(keep[0] - was) + ''.join(' %d %d' % tuple(b - a) for a, b in zip(keep, keep[1:])) + 'z')
        was = keep[0]
    paths.append('<path fill="%s" fill-rule="evenodd" d="M0 0%s"/>' % (fill, ''.join(body).replace(' -', '-')))
side = round(2 * R / q)
svg = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" preserveAspectRatio="xMinYMin">%s</svg>\n' % (side // 4 * 1, side // 4 * 1, side, side, ''.join(paths))
open(out, 'w').write(svg)
print(out.split('/')[-1], 'points', n0, '->', n1, 'KB', round(len(gzip.compress(svg.encode(), 9)) / 1000, 1), 'was', round(len(gzip.compress(text.encode(), 9)) / 1000, 1))
