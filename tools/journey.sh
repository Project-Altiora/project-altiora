#!/usr/bin/env bash
S=/tmp/claude-0/s/060437587266/scratchpad
cd /home/user/project-altiora
base=${BASE:-http://127.0.0.1:4806/}
for n in "$@"; do
  s=$(date +%s)
  timeout ${LIMIT:-240} node tests/journey_browser.js $base $n > $S/runs/journey/$n.log 2>&1
  echo "$n exit $? $(( $(date +%s) - s )) s: $(grep -v '^    at ' $S/runs/journey/$n.log | head -4 | cut -c1-700 | tr '\n' ' ')"
done
