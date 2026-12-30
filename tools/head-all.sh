S=/tmp/claude-0/s/060437587266/scratchpad; cd $S
P=/programmes/,/opportunities/,/programmes/global-health-literacy/,/programmes/mental-health-wellbeing/,/programmes/financial-digital-literacy/,/about/,/help/
one() {
  for s in 1440x900 390x844; do node tools/head-contrast.js $1 $s $P 173; node tools/head-contrast.js $1 $s / 173 still; done
  node tools/head-contrast.js $1 1440x900 / 0 film; node tools/head-contrast.js $1 1100x800 /ar/ 211 still
}
for e in ${1:-chromium webkit firefox}; do one $e > runs/head-$e.txt 2>&1 & done
wait
echo finished > runs/head-done.txt
