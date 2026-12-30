cd /tmp/claude-0/s/060437587266/scratchpad; L=runs/after-team.txt; : > $L
run() { echo "== $*" >> $L; "$@" 2>&1 | grep -v aus5 | tail -${N:-4} | cut -c1-900 >> $L; }
export BASE=http://127.0.0.1:4807 PROG=/programmes/global-health-literacy/
ONLY=open,quick,link,home,swipe,drag,calm run node tools/person-use.js chromium 1440x900
BASE=http://127.0.0.1:4809 ONLY=programme run node tools/person-use.js chromium 1440x900
ONLY=open,quick,link,home,swipe,drag,calm run node tools/person-use.js chromium 390x844
BASE=http://127.0.0.1:4809 ONLY=programme run node tools/person-use.js chromium 390x844
ONLY=open,quick,link,home,swipe,drag,calm run node tools/person-use.js webkit 390x844
BASE=http://127.0.0.1:4809 ONLY=programme run node tools/person-use.js webkit 390x844
ONLY=open,quick,link,home,swipe,drag,calm run node tools/person-use.js firefox 1440x900
BASE=http://127.0.0.1:4809 ONLY=programme run node tools/person-use.js firefox 1440x900
ONLY=open,quick,link,home,swipe,drag,calm run node tools/person-use.js webkit 1440x900
BASE=http://127.0.0.1:4809 ONLY=programme run node tools/person-use.js webkit 1440x900
run node tools/crew-turn.js webkit 1440x900
run node tools/crew-turn.js firefox 1440x900
export BASE=http://127.0.0.1:4806
run node tools/turns.js chromium 1440x900 links,change,home,arrive
run node tools/turns.js chromium 390x844 links,change,home
run node tools/turns.js webkit 390x844 change,home,doors,arrive
run node tools/turns.js webkit 1440x900 change,home,doors,arrive
run node tools/turns.js firefox 1440x900 change,home,doors,arrive
unset BASE
run node tools/real-head.js chromium http://127.0.0.1:4806
run node tools/real-head.js webkit http://127.0.0.1:4806
run node tools/real-head.js firefox http://127.0.0.1:4806
echo finished >> $L
