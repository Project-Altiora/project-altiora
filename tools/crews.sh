S=/tmp/claude-0/s/060437587266/scratchpad
cd /home/user/project-altiora && python3 build.py | tail -1
P="$S/venv/bin/python -W ignore $S/tools/peopled.py /home/user/project-altiora"
which=${1:-now today full}
for w in $which; do
  case $w in
    now) $P $S/crew-now --people 13 --faces 13 --listings 2 --spread now 2>&1 | tail -1; bash $S/tools/up.sh crew-now 4807;;
    today) $P $S/crew-today --people 13 --faces 3 --listings 2 --spread today 2>&1 | tail -1; bash $S/tools/up.sh crew-today 4808;;
    full) $P $S/crew-full --people 40 --faces 40 --listings 2 --spread full 2>&1 | tail -1; bash $S/tools/up.sh crew-full 4809;;
  esac
done
