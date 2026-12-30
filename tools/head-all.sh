S=/tmp/claude-0/s/060437587266/scratchpad; cd $S
P=/programmes/,/opportunities/,/programmes/global-health-literacy/,/programmes/mental-health-wellbeing/,/programmes/financial-digital-literacy/,/about/,/help/
for e in chromium webkit firefox; do
  for s in 1440x900 390x844; do node tools/head-contrast.js $e $s $P 173; node tools/head-contrast.js $e $s / 173 still; done
  node tools/head-contrast.js $e 1440x900 / 0 film; node tools/head-contrast.js $e 1100x800 /ar/ 211 still
done
echo finished
