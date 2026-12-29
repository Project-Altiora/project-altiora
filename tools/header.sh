#!/bin/bash
S=/tmp/claude-0/s/060437587266/scratchpad
parts=''; [ $# -gt 0 ] && parts=$(printf '"%s",' "$@"); parts=${parts%,}
cd /home/user/project-altiora
node tests/header_browser.js "{\"base\":\"${BASE:-http://127.0.0.1:4802}\",\"shots\":\"$S/shots/sun\",\"axe\":\"$S/npm/node_modules/axe-core/axe.min.js\"${parts:+,\"parts\":[$parts]}}" | python3 -c "
import json,sys
d=json.load(sys.stdin)
print(len(d['steps']),'steps ok'); print('\n'.join(d['problems']) or 'no problems'); 
if '$SHOW': print(json.dumps(d['data'])[:4000])"
