from PIL import Image, ImageChops
import numpy as np, sys
a=Image.open('land-a.png').convert('RGB'); b=Image.open('land-b.png').convert('RGB')
d=np.abs(np.asarray(a).astype(int)-np.asarray(b).astype(int)).max(2)
print(sys.argv[1], a.size, 'mean', round(float(d.mean()),3), 'over 24:', round(100*float((d>24).mean()),3),'%', 'max', d.max())
o=Image.new('RGB',(a.width*3+20,a.height)); o.paste(a,(0,0)); o.paste(b,(a.width+10,0)); o.paste(Image.fromarray(np.clip(d*2,0,255).astype('uint8')).convert('RGB'),(2*a.width+20,0)); o.save(sys.argv[2])
