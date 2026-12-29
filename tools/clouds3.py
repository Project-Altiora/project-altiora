import sys, os, time
import numpy as np
from PIL import Image
O='/tmp/claude-0/s/060437587266/scratchpad/clouds/'
def noise(rng,shape,p,lo=1.0,stretch=(1,1,1)):
    nz,ny,nx=shape
    fx=np.fft.rfftfreq(nx)*nx*stretch[2]; fy=np.fft.fftfreq(ny)*nx*stretch[1]; fz=np.fft.fftfreq(nz)*nx*stretch[0]
    Z,Y,X=np.meshgrid(fz,fy,fx,indexing='ij',sparse=True)
    f=np.sqrt(X*X+Y*Y+Z*Z); f[0,0,0]=1
    a=f**(-p); a[f<lo]=0
    s=np.fft.rfftn(rng.standard_normal(shape).astype('float32'))
    n=np.fft.irfftn(s*a,s=shape,axes=(0,1,2)).astype('float32')
    return n/n.std()
def smooth(v,a,b):
    t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
def make(seed,name,nx=720,ny=400,nz=112,thick=.84,thr=-.2,puff=1.0,k=.12,view=.15):
    t=time.time(); rng=np.random.default_rng(seed); sh=(nz,ny,nx)
    big=noise(rng,sh,2.9,2,(1,1.1,.8)); mid=noise(rng,sh,2.35,6); fine=noise(rng,sh,2.1,18)
    y=np.linspace(-1,1,ny,dtype='float32')[None,:,None]; z=np.linspace(-1,1,nz,dtype='float32')[:,None,None]
    env=1-(np.abs(y)/thick)**2.2*np.where(y<0,1.0,1.25)-1.5*np.abs(z)**2.4
    n=.8*big+puff*(1-np.abs(mid)*1.15)*.95+.2*(1-np.abs(fine)*1.1)
    d=smooth(env*1.35+n*.62,thr+.55,thr+1.35).astype('float32')
    del big,mid,fine,n
    sun=np.zeros_like(d); acc=np.zeros((nz,nx),'float32')
    for j in range(ny):
        acc=acc*.67+np.roll(acc,1,axis=1)*.33
        acc=acc*.67+np.vstack([np.zeros((1,nx),'float32'),acc[:-1]])*.33
        acc=acc+d[:,j,:]
        sun[:,j,:]=acc
    light=(np.exp(-sun*k)+.8*np.exp(-sun*k*.25)+.35*np.exp(-sun*k*.06))/2.15*(1-.55*np.exp(-d*3.2))/.98
    T=np.ones((ny,nx),'float32'); L=np.zeros((ny,nx),'float32'); A=np.zeros((ny,nx),'float32')
    for i in range(nz):
        a=1-np.exp(-d[i]*view)
        L+=T*a*light[i]; A+=T*a; T*=1-a
    s=np.where(A>1e-4,L/np.maximum(A,1e-4),1)
    np.savez_compressed(O+name+'.npz',s=s.astype('float32'),a=A.astype('float32'))
    print(name,'light',np.percentile(s[A>.5],[2,25,50,75,98]).round(2),'alpha',np.percentile(A,[10,50,90]).round(2),round(time.time()-t,1),'s')
    return s,A
STOPS=[(0,(214,176,184)),(.2,(231,198,197)),(.42,(246,220,209)),(.66,(255,239,228)),(.86,(255,250,244)),(1,(255,255,253))]
def paint(s,A,lo=None,hi=None):
    v=np.clip((s-(np.percentile(s[A>.5],3) if lo is None else lo))/((np.percentile(s[A>.5],97) if hi is None else hi)-(np.percentile(s[A>.5],3) if lo is None else lo)),0,1)
    rgb=np.dstack([np.interp(v,[p for p,_ in STOPS],[q[c] for _,q in STOPS]) for c in range(3)])
    return Image.fromarray(np.dstack([rgb,np.clip(A,0,1)*255]).round().astype('uint8'),'RGBA')
if __name__=='__main__':
    ims=[]
    for seed in sys.argv[1:]:
        s,A=make(int(seed),'v'+seed); im=paint(s,A); im.save(O+f'v{seed}.png'); ims.append(im)
        for q in (30,40):
            im.save(O+f'v{seed}-{q}.avif',quality=q); print('avif',q,os.path.getsize(O+f'v{seed}-{q}.avif'))
    W=Image.new('RGB',(1440,800*len(ims)),(250,242,231))
    for i,im in enumerate(ims):
        if i%2: W.paste((24,18,48),(0,800*i,1440,800*(i+1)))
        b=im.resize((1440,800),Image.LANCZOS); W.paste(b,(0,800*i),b)
    W.resize((1080,600*len(ims))).save(O+'look.png')
