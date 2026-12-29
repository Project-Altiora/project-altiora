S=/tmp/claude-0/s/060437587266/scratchpad
for f in $S/runs/$1*/log.txt; do echo "$(basename $(dirname $f)): $(grep -c ' ok$' $f) ok; $(grep -h 'FAIL:\|ERROR:\|^exit' $f | tr '\n' ' ' | cut -c1-260)"; done; uptime | sed 's/.*load/load/'
