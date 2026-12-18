"""Measure the climb film and write src/media/climb.json. Run it again only when frames/ or the stills change.

    python3 tools/climb_data.py          (needs OpenCV and NumPy; the build itself does not)

It writes two things the home page uses:
  align  for each stop, how its sharp still sits on the film's picture at that stop (scale s, rotation r in
         degrees, shift x and y as fractions of the width and height). The page moves the film by this much
         so the still and the film line up and the hand-over at each stop shows no double picture.
  pace   for each step from one film picture to the next, how far the picture moves (median optical flow,
         pixels at 320 wide). The page spends more scrolling on steps that move a lot and less on steps that
         barely change, so the picture travels at an even speed.
"""
import json
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def grey(path, w):
    im = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
    return cv2.resize(im, (w, int(w * im.shape[0] / im.shape[1])), interpolation=cv2.INTER_AREA)


def main():
    frames_dir = os.path.join(HERE, 'frames')
    names = sorted(n for n in os.listdir(frames_dir) if n.endswith('.webp'))
    stills_dir = os.path.join(HERE, 'src', 'media', 'stills')
    stills = sorted(n for n in os.listdir(stills_dir) if n.endswith('.webp'))
    with open(os.path.join(HERE, 'src', 'media', 'stops.json')) as f:
        stops = json.load(f)

    sift = cv2.SIFT_create(4000)
    align = []
    for k, n in enumerate(stills):
        s = grey(os.path.join(stills_dir, n), 640)
        f = grey(os.path.join(frames_dir, names[stops[k]]), 640)
        ks, ds = sift.detectAndCompute(s, None)
        kf, df = sift.detectAndCompute(f, None)
        good = [a for a, b in cv2.BFMatcher().knnMatch(ds, df, k=2) if a.distance < .7 * b.distance]
        src = np.float32([ks[a.queryIdx].pt for a in good])
        dst = np.float32([kf[a.trainIdx].pt for a in good])
        m, _ = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=2)
        align.append({'s': round(float(np.hypot(m[0, 0], m[1, 0])), 5),
                      'r': round(float(np.degrees(np.arctan2(m[1, 0], m[0, 0]))), 3),
                      'x': round(float(m[0, 2]) / s.shape[1], 5), 'y': round(float(m[1, 2]) / s.shape[0], 5)})

    pace, prev = [], None
    for n in names:
        g = grey(os.path.join(frames_dir, n), 320)
        if prev is not None:
            flow = cv2.calcOpticalFlowFarneback(prev, g, None, .5, 3, 15, 3, 5, 1.2, 0)
            pace.append(round(float(np.median(np.hypot(flow[..., 0], flow[..., 1]))), 3))
        prev = g

    out = os.path.join(HERE, 'src', 'media', 'climb.json')
    with open(out, 'w') as f:
        json.dump({'align': align, 'pace': pace}, f, separators=(',', ':'))
    print('wrote', out, 'stops', len(align), 'steps', len(pace), file=sys.stderr)


if __name__ == '__main__':
    main()
