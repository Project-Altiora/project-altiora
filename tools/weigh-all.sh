#!/bin/bash
# weigh-all.sh [saves] : every inner page in English with the checks of the Team page
S=/tmp/claude-0/s/060437587266/scratchpad
bash $S/tools/weigh-some.sh "$(python3 - <<'PY'
import json, glob, tempfile, os
f=json.load(open('/home/user/project-altiora/.altiora-build.json'))['files']
L='zh hi es ar fr bn pt id ur ru'.split()
print(','.join('"/%s"'%x[:-10] for x in f if x.endswith('/index.html') and x.split('/')[0] not in L and x != 'climb/index.html')+',"/no-such-page/"')
PY
)" ${1:-false} true
