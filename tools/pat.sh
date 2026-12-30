#!/bin/bash
S=/tmp/claude-0/s/060437587266/scratchpad; cd $S
for t in "$@"; do IFS='|' read -r name size dsf xs ppd <<< "$t"
 (NOTEXT=1 DSF=$dsf X=$xs timeout 300 node tools/pattern-site.js $name $size && for q in ${ppd//,/ }; do echo "$name $size at $q px a degree: $(PPD=$q $S/venv/bin/python tools/pattern.py $name ${size%x*} $dsf | awk '{print $1, $3}' | paste -sd' ')"; done > runs/pat-$name.txt) &
done; wait
for t in "$@"; do cat runs/pat-${t%%|*}.txt; done
