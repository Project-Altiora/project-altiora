import sys, numpy as np
from PIL import Image
S='/tmp/claude-0/s/060437587266/scratchpad/'
PPD=46; N=92
lin=lambda v: np.where(v<=.04045, v/12.92, ((v+.055)/1.055)**2.4)
win=np.outer(np.hanning(N),np.hanning(N))
fy,fx=np.meshgrid(np.fft.fftfreq(N)*PPD,np.fft.rfftfreq(N)*PPD,indexing='ij'); r=np.hypot(fx,fy); band=(r>=1.2)&(r<=9)
def risky(Y):
    H,W=Y.shape; out=[]
    for y in range(0,H-N+1,N//2):
        row=[]
        for x in range(0,W-N+1,N//2):
            t=Y[y:y+N,x:x+N]; m=t.mean(); F=np.abs(np.fft.rfft2((t-m)*win))**2
            if F[band].sum()<=0: row.append(0); continue
            k=np.argmax(np.where(band,F,0)); a,b=fy.flat[k],fx.flat[k]
            near=((np.hypot(fx-b,fy-a)<1.1)|(np.hypot(fx+b,fy+a)<1.1))&band
            share=F[near].sum()/F[r>.6].sum(); amp=2*np.sqrt(F.flat[k])/win.sum()
            row.append(1 if amp/max(m,1e-4)>.1 and amp*600>20 and share>.25 else 0)
        out.append(row)
    return np.array(out)
for arg in sys.argv[1:]:
    name,size=arg.split(':'); W,H=map(int,size.split('x'))
    im=Image.open(f'{S}bank/{name}-{W}.png').convert('RGB'); a=lin(np.asarray(im).astype(np.float32)/255); Y=a@np.array([.2126,.7152,.0722],np.float32)
    m=risky(Y); rows=m.mean(1); n=max(1,(H-N)//(N//2)+1); s=[rows[i:i+n].sum()/n for i in range(0,max(1,len(rows)-n+1))]
    print(f'{name} {size}: over the whole sheet {100*m.mean():.0f}%, worst window {100*max(s):.0f}%  windows {" ".join(str(round(100*v)) for v in s)}')
