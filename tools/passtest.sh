#!/usr/bin/env bash
S=/tmp/claude-0/s/060437587266/scratchpad
parts=$(printf '"%s",' "$@"); parts=${parts%,}
cd ${ROOT:-/home/user/project-altiora}
node tests/passage_browser.js "{\"base\":\"${BASE:-http://127.0.0.1:4802}\",\"parts\":[$parts],\"axe\":\"$S/npm/node_modules/axe-core/axe.min.js\",\"shots\":\"$S/shots\"}" | python3 -c "
import json,sys
d=json.load(sys.stdin)
print(len(d['steps']),'steps ok', d['data'])
for p in d['problems']: print('-',p[:600])
print(len(d['problems']),'problems')"
