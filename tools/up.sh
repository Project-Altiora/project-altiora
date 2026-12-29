#!/usr/bin/env bash
S=/tmp/claude-0/s/060437587266/scratchpad
site=$1; port=$2
[ -f $S/serve-$port.pid ] && kill $(cat $S/serve-$port.pid) 2>/dev/null
sleep .4
(nohup $S/serve.sh $S/$site $port /home/user/project-altiora > $S/serve-$port.log 2>&1 & echo $! > $S/serve-$port.pid)
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do sleep .5; c=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:$port/); [ "$c" = 200 ] && break; done
echo "$site on $port: $c"
