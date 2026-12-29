import sys, os
import numpy as np
from PIL import Image, ImageFilter
R='/home/user/project-altiora/src/media/home/film/'
O='/tmp/claude-0/s/060437587266/scratchpad/clouds/'
rng=np.random.default_rng(7)
def noise(w,h,power=2.2,lo=1.0,ax=1.0):
    fx=np.fft.fftfreq(w)*w; fy=np.fft.fftfreq(h)*h
    X,Y=np.meshgrid(fx,fy); f=np.hypot(X*ax,Y); f[0,0]=1
    a=f**(-power/2); a[f<lo]=0
    n=np.fft.ifft2(np.fft.fft2(rng.standard_normal((h,w)))*a).real
    n=(n-n.min())/(n.max()-n.min()); return n
def smooth(v,a,b):
    t=np.clip((v-a)/(b-a),0,1); return t*t*(3-2*t)
def blur(a,r): return np.asarray(Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).filter(ImageFilter.GaussianBlur(r)),float)/255
def make(w=1200,h=560,name='bank'):
    deck=Image.open(R+'deck.webp').convert('RGB')
    d=deck.crop((0,120,1920,411)).resize((w,int(291*w/1920*1.35)),Image.LANCZOS)
    L=np.asarray(d.convert('L'),float)/255
    hi=L.shape[0]
    top=np.flipud(L)
    A=np.zeros((h,w)); 
    y0=(h-hi)//2
    base=noise(w,h,2.6)
    up=np.asarray(Image.fromarray((L*255).astype('uint8')).resize((w,h),Image.LANCZOS),float)/255
    up=(up-up.min())/(up.max()-up.min())
    y=np.linspace(-1,1,h)[:,None]
    ragged=(noise(w,h,3.0,1.0,1.4)-.5)*1.1+(noise(w,h,2.0,6.0)-.5)*.5
    env=1-smooth(np.abs(y)+ragged*.55,.30,.92)
    body=.55*up+.45*base
    alpha=np.clip(env*(0.35+1.25*smooth(body,.18,.62)),0,1)
    core=np.exp(-(y/.16)**2)
    alpha=np.maximum(alpha,core*.96)
    alpha=blur(alpha,2.2)
    shade=smooth(.62*up+.38*blur(base,3),.22,.82)
    shade=np.clip(shade*.82+.18*(1-(y+1)/2),0,1)
    lo=np.array([226,190,188],float); mid=np.array([250,226,214],float); hiC=np.array([255,253,248],float)
    s=shade[...,None]
    rgb=np.where(s<.5,lo+(mid-lo)*s*2,mid+(hiC-mid)*(s*2-1))
    out=np.dstack([rgb,alpha*255]).astype('uint8')
    im=Image.fromarray(out,'RGBA'); im.save(O+name+'.png')
    return im
im=make()
for q in (30,40,50):
    im.resize((960,448),Image.LANCZOS).save(O+f'bank-{q}.avif',quality=q); print('avif',q,os.path.getsize(O+f'bank-{q}.avif'))
    im.resize((960,448),Image.LANCZOS).save(O+f'bank-{q}.webp',quality=q,alpha_quality=60,method=6); print('webp',q,os.path.getsize(O+f'bank-{q}.webp'))
W=Image.new('RGB',(1440,1300),(250,242,231)); 
b=im.resize((1928,810)).crop((200,0,1640,810)); W.paste(b,(0,0),b)
N=Image.new('RGB',(1440,480),(20,14,40)); c=im.resize((1142,533)); N.paste(c,(0,-20),c); W.paste(N,(0,820))
W.resize((1080,975)).save(O+'look.png')
