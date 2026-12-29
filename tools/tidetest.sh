#!/bin/bash
S=/tmp/claude-0/s/060437587266/scratchpad
parts=$(printf '"%s",' "$@"); cd ${ROOT:-/home/user/project-altiora}
time node tests/tide_browser.js "{\"base\":\"http://127.0.0.1:4804\",\"few\":\"http://127.0.0.1:4812\",\"luck\":${LUCK:-0},\"parts\":[${parts%,}],\"shots\":\"$S/shots/tidetest\",\"axe\":\"$S/npm/node_modules/axe-core/axe.min.js\"}" | python3 -c "
import json,sys
d=json.load(sys.stdin); print('\n'.join('ok  '+s for s in d['steps'])); print('\n'.join('BAD '+p[:1500] for p in d['problems'])); print(d['data'], len(d['axe']))"
