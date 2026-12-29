#!/bin/bash
S=/tmp/claude-0/s/060437587266/scratchpad
parts=$(printf '"%s",' "$@"); parts=${parts%,}
cd ${ROOT:-/home/user/project-altiora}
pages=$(python3 -c "
import json,sys
sys.path.insert(0,'.')
from tests.test_every_page import pages
print(json.dumps(pages('$S/site')))")
node tests/pocket_browser.js "{\"base\":\"${BASE:-http://127.0.0.1:4802}\",\"tray\":\"${TRAY:-http://127.0.0.1:4804}\",\"shots\":\"$S/shots/sun\",\"axe\":\"$S/npm/node_modules/axe-core/axe.min.js\",\"parts\":[$parts],\"pages\":$pages,\"languages\":[\"\",\"zh\",\"hi\",\"es\",\"ar\",\"fr\",\"bn\",\"pt\",\"id\",\"ur\",\"ru\"]}" | python3 -c "
import json,sys
d=json.load(sys.stdin)
print('$*:',len(d['steps']),'steps ok'); print('\n'.join(d['problems'][:${MOST:-30}]) or 'no problems'); 
if '${SHOW:-}': print(json.dumps(d['data'])[:4000])"
