S=/tmp/claude-0/s/060437587266/scratchpad
cd /home/user/project-altiora && python3 build.py | tail -1 && $S/venv/bin/python -W ignore $S/tools/peopled.py /home/user/project-altiora $S/people-new --people ${1:-13} --faces ${2:-3} --listings ${3:-39} 2>&1 | tail -1 && bash $S/tools/up.sh people-new 4806
