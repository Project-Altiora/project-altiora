#!/bin/bash
# weigh-some.sh '"/team/","/start/"' [saves] : the project's weight test on some pages of the running test site
S=/tmp/claude-0/s/060437587266/scratchpad
cd /home/user/project-altiora
node tests/light_pages.js "{\"base\":\"$(cat $S/runs/weigh-url.txt)\",\"axe\":\"$S/npm/node_modules/axe-core/axe.min.js\",\"shots\":\"$S/runs/weigh-shots\",\"pages\":[$1],\"limit\":150000,\"people\":13,\"saves\":${2:-false},\"more\":${3:-false}}" > $S/runs/weigh-some.json
python3 - <<'PY'
import json
d=json.load(open('/tmp/claude-0/s/060437587266/scratchpad/runs/weigh-some.json'))
print('problems:'); [print('  ',p[:600]) for p in d['problems']]
print('\n'.join(d['data'].get('log',[])))
PY
