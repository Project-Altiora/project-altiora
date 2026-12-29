#!/usr/bin/env bash
S=/tmp/claude-0/s/060437587266/scratchpad
parts=$(printf '"%s",' "$@"); parts="[${parts%,}]"
mkdir -p $S/shots/pagertest
cd ${ROOT:-/home/user/project-altiora}/tests
node pager_browser.js "{\"base\":\"${BASE:-http://127.0.0.1:4804}\",\"parts\":$parts,\"axe\":\"$S/npm/node_modules/axe-core/axe.min.js\",\"shots\":\"$S/shots/pagertest\",\"languages\":[\"zh\",\"hi\",\"es\",\"ar\",\"fr\",\"bn\",\"pt\",\"id\",\"ur\",\"ru\"],\"listings\":{\"scholarship\":\"gates-cambridge-scholarship\",\"volunteering\":\"un-volunteers-online-volunteering\",\"competition\":\"international-astronomy-astrophysics-competition-2027\"}}" | python3 -c '
import json,sys
o=json.load(sys.stdin)
for s in o["steps"]: print("ok  ",s)
for p in o["problems"]: print("BAD ",p[:900])
print(len(o["steps"]),"steps",len(o["axe"]),"axe",len(o["problems"]),"problems")'
