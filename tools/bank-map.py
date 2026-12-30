import sys, numpy as np
sys.argv, args = sys.argv[:1], sys.argv[1:]
exec(open('/tmp/claude-0/s/060437587266/scratchpad/tools/bank-pattern.py').read())
from PIL import ImageDraw
for arg in args:
    name,size=arg.split(':'); W,H=map(int,size.split('x'))
    im=Image.open(f'{S}bank/{name}-{W}.png').convert('RGB'); a=lin(np.asarray(im).astype(np.float32)/255); Y=a@np.array([.2126,.7152,.0722],np.float32)
    m=risky(Y); d=ImageDraw.Draw(im,'RGBA')
    for i,row in enumerate(m):
        for j,v in enumerate(row):
            if v: d.rectangle([j*46+23,i*46+23,j*46+69,i*46+69],fill=(255,0,0,70))
    im.save(f'{S}bank/{name}-{W}-map.jpg',quality=80)
