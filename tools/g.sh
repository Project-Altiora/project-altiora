#!/bin/bash
S=/tmp/claude-0/s/060437587266/scratchpad; cd /home/user/project-altiora
for n in ${CHECK//,/ }; do a=$(date +%s); node -r $S/tools/as.js tests/${SCRIPT:-glass_browser.js} "{\"base\":\"${BASE:-http://127.0.0.1:4820}\",\"shots\":\"$S/runs\",\"axe\":\"$S/npm/node_modules/axe-core/axe.min.js\",\"check\":\"$n\"${MORE:+,$MORE}}" > $S/runs/g-$n.json 2>&1; python3 - $S/runs/g-$n.json $n $(( $(date +%s) - a )) <<'P'
import json,sys
t=open(sys.argv[1]).read()
try: d=json.loads(t[t.index('{"problems"'):])
except Exception: print(sys.argv[2],'NO ANSWER',t[:1500]); sys.exit()
print(sys.argv[2],'%ss'%sys.argv[3],len(d['steps']),'steps fine,',len(d['problems']),'problems',json.dumps(d['data'])[:900])
for p in d['problems'][:14]: print('   ',p[:600])
P
done
