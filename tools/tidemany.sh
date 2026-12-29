#!/bin/bash
S=/tmp/claude-0/s/060437587266/scratchpad
for l in $(seq $1 $2); do LUCK=$l $S/tools/tidetest.sh words 2>&1 | grep -v "^$\|user\|sys\|^ok\|real"; done
echo finished
