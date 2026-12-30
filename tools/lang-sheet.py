import sys
from PIL import Image
S='/tmp/claude-0/s/060437587266/scratchpad/five/l/'
out,w,scale,cols,*langs=sys.argv[1:]; scale=float(scale); cols=int(cols)
first=Image.open(S+f'{langs[0]}-{w}-0.jpg'); W,H=[round(v*scale) for v in first.size]
rows=[]
o=Image.new('RGB',(cols*4*(W+6),(len(langs)+cols-1)//cols*(H+8)),'#444')
for n,l in enumerate(langs):
    for x in range(4): o.paste(Image.open(S+f'{l}-{w}-{x}.jpg').resize((W,H)),((n%cols*4+x)*(W+6),n//cols*(H+8)))
o.save(out,quality=90)
