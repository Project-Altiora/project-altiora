S=/tmp/claude-0/s/060437587266/scratchpad; cd /home/user/project-altiora
export ALTIORA_AXE=$S/npm/node_modules/axe-core/axe.min.js PATH=$S/venv/bin:$PATH
for k in ${1:-seats moves cards}; do
  [ -f $S/runs/$k.pid ] && kill $(cat $S/runs/$k.pid) 2>/dev/null
  rm -f $S/runs/$k.json
  nohup python3 -W ignore $S/tools/seats-site.py $k 9000 > $S/runs/$k.out 2>&1 &
  echo $! > $S/runs/$k.pid
done
for i in $(seq 40); do sleep 1; n=0; for k in ${1:-seats moves cards}; do [ -f $S/runs/$k.json ] || n=1; done; [ $n = 0 ] && break; done
for k in ${1:-seats moves cards}; do echo "$k $(tail -1 $S/runs/$k.out)"; done
