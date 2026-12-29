import sys, os
import numpy as np
from PIL import Image, ImageFilter
O='/tmp/claude-0/s/060437587266/scratchpad/clouds/'
def field(rng,w,h,power,lo=1.0,hi=1e9,sx=1.0,sy=1.0):
    fx=np.fft.fftfreq(w)*w*sx; fy=np.fft.fftfreq(h)*h*sy*(w/h)
    X,Y=np.meshgrid(fx,fy); f=np.hypot(X,Y); f[0,0]=1
    a=f**(-power); a[(f<lo)|(f>hi)]=0
    n=np.fft.ifft2(np.fft.fft2(rng.standard_normal((h,w)))*a).real
    return n/n.std()
def smooth(v,a,b):
    t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
def sample(a,x,y):
    h,w=a.shape; x=np.mod(x,w); y=np.clip(y,0,h-1.001)
    x0=np.floor(x).astype(int)%w; y0=np.floor(y).astype(int); fx=x-np.floor(x); fy=y-y0; x1=(x0+1)%w; y1=np.minimum(y0+1,h-1)
    return (a[y0,x0]*(1-fx)+a[y0,x1]*fx)*(1-fy)+(a[y1,x0]*(1-fx)+a[y1,x1]*fx)*fy
def blur(a,r):
    h,w=a.shape; fx=np.fft.fftfreq(w); fy=np.fft.fftfreq(h*2)
    X,Y=np.meshgrid(fx,fy); k=np.exp(-2*(np.pi*r)**2*(X*X+Y*Y))
    b=np.vstack([a,a[::-1]])
    return np.fft.ifft2(np.fft.fft2(b)*k).real[:h]
def make(seed,w=1024,h=512,name='bank',puff=1.0):
    rng=np.random.default_rng(seed)
    Y,X=np.mgrid[0:h,0:w].astype(float)
    big=field(rng,w,h,2.1,1,sx=1,sy=.75)
    billow=1-np.abs(field(rng,w,h,1.75,3,sx=1.0,sy=.9))/2.2
    fine=1-np.abs(field(rng,w,h,1.55,9))/2.2
    wx=field(rng,w,h,2.4,2)*9; wy=field(rng,w,h,2.4,2)*7
    d=.55*big+.95*billow*puff+.42*fine
    d=sample(d,X+wx,Y+wy)
    y=(Y/h-.5)*2
    env=1.15-np.abs(y)**1.7*2.7
    dens=d*.62+env*1.45-.95
    a=smooth(dens,-.15,.75)
    depth=np.zeros_like(a); 
    steps=16
    for i in range(1,steps+1):
        depth+=sample(a*np.clip(dens+.3,0,2),X-i*1.1,Y-i*2.6)
    light=np.exp(-depth/steps*1.35)
    edge=np.clip(dens-sample(dens,X-3,Y-7),-1,1)
    s=np.clip(.16+light*1.02+edge*.22,0,1)
    s=s**.9
    alpha=np.clip(a*1.02,0,1)
    core=np.exp(-(y/.2)**4)
    alpha=np.maximum(alpha,core*.98)
    fade=1-smooth(np.abs(y),.80,1.0)
    alpha=blur(alpha*fade,1.1); s=blur(s,1.0)
    stops=[(0,(206,168,176)),(.35,(232,199,196)),(.62,(249,228,217)),(.85,(255,246,238)),(1,(255,254,250))]
    rgb=np.zeros((h,w,3))
    for c in range(3): rgb[...,c]=np.interp(s,[p for p,_ in stops],[q[c] for _,q in stops])
    im=Image.fromarray(np.dstack([rgb,alpha*255]).round().astype('uint8'),'RGBA'); im.save(O+name+'.png')
    return im
if __name__=='__main__':
    ims=[make(s,name=f'b{s}') for s in map(int,sys.argv[1:] or ['3','11'])]
    for i,im in zip(sys.argv[1:] or ['3','11'],ims):
        for q in (30,40):
            im.resize((896,448),Image.LANCZOS).save(O+f'b{i}-{q}.avif',quality=q); print(i,'avif',q,os.path.getsize(O+f'b{i}-{q}.avif'))
    W=Image.new('RGB',(1440,810*len(ims)),(250,242,231))
    for k,im in enumerate(ims):
        if k%2: W.paste((24,18,48),(0,810*k,1440,810*(k+1)))
        b=im.resize((1620,810),Image.LANCZOS).crop((0,0,1440,810)); W.paste(b,(0,810*k),b)
    W.resize((1080,int(607.5*len(ims)))).save(O+'look.png')
