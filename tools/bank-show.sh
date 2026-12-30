cd /tmp/claude-0/s/060437587266/scratchpad; n=$1; SRC=bank/$n.js node tools/bank-try.js $n 1440x900 390x844 1920x1080 2560x1440 768x1024; venv/bin/python tools/bank-pattern.py $n:1440x900 $n:390x844 $n:1920x1080 $n:2560x1440 $n:768x1024
venv/bin/python - $n <<'PY'
import sys
from PIL import Image
n=sys.argv[1]; S='/tmp/claude-0/s/060437587266/scratchpad/'
a=Image.open(S+f'bank/{n}-1440.png').convert('RGB'); b=Image.open(S+f'bank/{n}-390.png').convert('RGB')
h=1100; a2=a.resize((int(a.width*h/a.height),h)); b2=b.resize((int(b.width*h/b.height),h))
o=Image.new('RGB',(a2.width+b2.width+10,h),'#444'); o.paste(a2,(0,0)); o.paste(b2,(a2.width+10,0)); o.save(S+f'cmp/bank-{n}.jpg',quality=88)
PY
