S=/tmp/claude-0/s/060437587266/scratchpad; cd $S
for e in ${ENGINES:-chromium webkit firefox}; do
  for t in ${TESTS:-":1440x900:global-health-literacy:0,117,627,800" ":1366x641:mental-health-wellbeing:0,117,595,641" ":390x844:mental-health-wellbeing:0,90,390,366" ":768x1024:financial-digital-literacy:0,90,768,620" ":1440x900:youth-innovation-entrepreneurship:0,117,627,800" "ar:1440x900:global-health-literacy:813,117,1440,800" "ar:1366x641:mental-health-wellbeing:771,117,1366,641" "ar:390x844:mental-health-wellbeing:0,90,390,366" "ar:1440x900:youth-innovation-entrepreneurship:813,117,1440,800"}; do
    IFS=: read -r l s p c <<< "$t"; o=$S/runs/fa-$e-$l$s-${p%%-*}.png
    LANG_=$l timeout 60 node tools/fit-two.js $e $s $p $o > /dev/null 2>&1; echo "$e $l $s $p $($S/venv/bin/python - $o $c <<'PY'
import sys
import numpy as np
from PIL import Image
im = Image.open(sys.argv[1]).convert('L'); W = im.width // 3; x0, y0, x1, y1 = [int(v) for v in sys.argv[2].split(',')]
p, q = [np.asarray(im.crop((n * W + x0, y0, n * W + x1, y1))).astype(float) for n in (0, 1)]
gy, gx = np.gradient((p + q) / 2); h, w = p.shape; Y, X = np.mgrid[0:h, 0:w]; X = X - w / 2; Y = Y - h / 2
v = np.linalg.lstsq(np.stack([gx, gx * X, gy, gy * Y], -1).reshape(-1, 4), (p - q).reshape(-1), rcond=None)[0]
print('x %+.2f y %+.2f px, wide %+.3f high %+.3f %%, mean %.2f' % (v[0], v[2], v[1] * 100, v[3] * 100, np.abs(p - q).mean()))
PY
)"
  done
done
