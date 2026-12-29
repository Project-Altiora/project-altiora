#!/usr/bin/env bash
S=/tmp/claude-0/s/060437587266/scratchpad; R=/home/user/project-altiora
cd $R
python3 build.py > /dev/null || exit 1
P="$S/venv/bin/python $S/tools/peopled.py $R"
$P $S/people --people 13 --faces 3 --spread today --listings 39 2>&1 | tail -1 &
$P $S/now --people 13 --faces 13 --spread now --listings 2 2>&1 | tail -1 &
$P $S/sixty --people 40 --faces 20 --spread wide --listings 60 2>&1 | tail -1 &
$P $S/crowd --people 40 --faces 40 --spread now --listings 2 2>&1 | tail -1 &
wait
