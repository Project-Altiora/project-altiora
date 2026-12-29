const VERTEX = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 p;
uniform vec2 size, zero, mountShift, drift, breath, lens;
uniform sampler2D personField, waveField, mountField, personMap, waveMap, mountMap;
uniform vec4 person, wave, mountTurn, lensA, lensB, sun, sea, glass, globe;
uniform float waveOn, mountOn, mountScale, dry, face, cliff, silk;
out float phase, swell;
out vec2 slope, pos;
vec4 spline(float t){ float s=1.-t; return vec4(s*s*s, 4.+3.*t*t*(t-2.), 4.+3.*s*s*(s-2.), t*t*t)/6.; }
vec4 slant(float t){ float s=1.-t; return vec4(-.5*s*s, 1.5*t*t-2.*t, -1.5*t*t+t+.5, .5*t*t); }
vec3 field(sampler2D m, vec2 q, vec3 box, float soft){
  ivec2 n=textureSize(m,0);
  vec2 u=clamp((q-box.xy)/box.z-.5, vec2(0.), vec2(n-1)), i=floor(u);
  vec4 x=spline(u.x-i.x), y=spline(u.y-i.y), dx=slant(u.x-i.x), dy=slant(u.y-i.y);
  vec3 s=vec3(0.);
  for(int r=0;r<4;r++) for(int c=0;c<4;c++){
    vec2 a=texelFetch(m, clamp(ivec2(i)+ivec2(c-1,r-1), ivec2(0), n-1), 0).rg;
    float v=mix(a.x,a.y,soft);
    s+=v*vec3(x[c]*y[r], dx[c]*y[r], x[c]*dy[r]);
  }
  return vec3(s.x, s.yz/box.z);
}
vec2 wavelet(vec2 k, float a, vec2 w, float t, float shift){
  float lam=6.283*(t+.05)*(t+.05)*sea.y/k.y, f=min(a,.20*(t+.05)*(t+.05)/(max(t,.004)*k.y*max(sea.w,.02)))*smoothstep(14.,46.,lam), o=dot(k,w)+shift;
  return f*vec2(cos(o)+.3*cos(2.*o), -sin(o)-.6*sin(2.*o));
}
vec2 ocean(vec2 q){
  float t=max(q.y-sea.x,0.)/sea.y;
  if(t<=0.) return vec2(0.);
  vec2 w=vec2((q.x-size.x*.5)/sea.y,1.)/(t+.05);
  vec2 h=wavelet(vec2(.5,1.7),.50,w,t,sea.z+1.)+wavelet(vec2(-.9,2.9),.34,w,t,sea.z*1.3+2.1)+wavelet(vec2(1.6,4.3),.20,w,t,sea.z*1.7+.4)+wavelet(vec2(-2.4,6.7),.12,w,t,sea.z*2.1+4.)+wavelet(vec2(3.4,10.),.07,w,t,sea.z*2.6+1.7);
  return vec2(h.x*sea.y*t*sea.w, h.y);
}
float stone(vec2 q, vec4 s){ vec2 d=q-s.xy; float r=s.z*s.z, l=dot(d,d); return -d.y*r/max(l,r)*s.w*(1.-.8*smoothstep(1.4,3.4,sqrt(l)/s.z)); }
float open(vec2 q){
  float m=0.;
  vec2 w=q*lensA.z+lensA.xy;
  if(lensA.w>0.&&person.w>0.) m+=person.w*lensA.w*textureLod(personMap,((w-person.xy)/person.z+vec2(40.,60.))/1080.,7.).g;
  if(lensA.w>0.&&waveOn>0.) m+=waveOn*lensA.w*textureLod(waveMap,(w-wave.xy)/wave.zw/vec2(1500.,1000.),7.).g;
  if(lensB.w>0.&&mountOn>0.) m+=mountOn*lensB.w*textureLod(mountMap,(mat2(mountTurn)*(q*lensB.z+lensB.xy)+mountShift)/vec2(1420.,737.),6.).g;
  return 1.-smoothstep(.0,.85,m);
}
float stones(vec2 q){ return stone(q,sun)*(1.-dry*smoothstep(-26.,20.,q.y-sea.x))*open(q); }
float stream(vec2 q){ vec2 d=q-globe.xy; float r=globe.z*globe.z; return d.y*(1.-r/max(dot(d,d),r))*drift.x+drift.y; }
vec3 before(vec2 w){
  vec3 r=vec3(w.y,0.,1.);
  if(person.w>0.){ vec3 f=field(personField,(w-person.xy)/person.z,vec3(-290.,-190.,6.),silk); r+=person.w*vec3(person.z*f.x,f.yz); }
  if(waveOn>0.){ vec3 f=field(waveField,(w-wave.xy)/wave.zw,vec3(-360.,-360.,8.),0.); r+=waveOn*vec3(wave.w*f.x,wave.w/wave.z*f.y,f.z); }
  vec2 o=ocean(w);
  swell=o.y;
  r+=vec3(o.x,(ocean(w+vec2(1.5,0.)).x-o.x)/1.5,(ocean(w+vec2(0.,1.5)).x-o.x)/1.5);
  return r;
}
vec3 after(vec2 w){
  vec3 r=vec3(w.y,0.,1.);
  if(globe.w>0.){ float a=stream(w); r=mix(r,vec3(a,(stream(w+vec2(1.,0.))-a),(stream(w+vec2(0.,1.))-a)),globe.w); }
  if(mountOn>0.){ mat2 m=mat2(mountTurn); vec2 q=m*w+mountShift; vec3 f=field(mountField,q,vec3(-440.,-420.,8.),max(cliff,1.-smoothstep(-70.,30.,q.y))); r+=mountOn*mountScale*vec3(f.x,transpose(m)*f.yz); }
  return r;
}
void main(){
  pos=vec2(face<0.?1.-p.x:p.x,p.y)*size;
  if(glass.w>0.) pos=glass.xy+(pos-lens)/glass.w;
  swell=0.;
  phase=0.; slope=vec2(0.);
  if(lensA.w>0.){ vec3 a=before(pos*lensA.z+lensA.xy); phase+=lensA.w*(a.x-zero.x); slope+=lensA.w*lensA.z*a.yz; }
  if(lensB.w>0.){ vec3 b=after(pos*lensB.z+lensB.xy); phase+=lensB.w*(b.x-zero.y); slope+=lensB.w*lensB.z*b.yz; }
  float near=lensA.w*lensA.z+lensB.w*lensB.z, s=stones(pos);
  if(breath.x>0.){
    vec3 o=vec3(5.8,2.1,0.)/size.y;
    float r=dot(pos,o.xy)-breath.y;
    phase+=near*breath.x*sin(r);
    slope+=near*breath.x*cos(r)*o.xy;
  }
  phase+=near*s;
  slope+=near*vec2(stones(pos+vec2(1.,0.))-s, stones(pos+vec2(0.,1.))-s);
  gl_Position=vec4(p.x*2.-1., 1.-p.y*2., 0., 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in float phase, swell;
in vec2 slope, pos;
out vec4 color;
uniform vec2 size, mountShift, axis, spin;
uniform vec2 sweep;
uniform float bank, waveInk, dawn, face, cloud, gust, deep, reach, bar, fine, gap, waveOn, mountOn, fall, streams, blank, cliff;
uniform sampler2D personMap, waveMap, mountMap, earthMap, grain, quiet;
uniform vec4 person, wave, mountTurn, lensA, lensB, sun, sea, glass, ball, skyA, skyB, talk, water;
uniform vec3 paper, white, ink, warm, day;
float comb(float a, float id, float amp){
  float h=fract(sin(id*12.9898)*43758.5453)-.5;
  return smoothstep(.485,.515,a+amp*((mod(id,2.)-.5)*.7+h*.5));
}
float flank(float x){ return 150.+(x-1090.)*.92+26.*sin(x*.031)+12.*sin(x*.083+1.)+5.*sin(x*.21); }
float gone(float x, float front, float id){ return smoothstep(0.,1.,(front-x+(fract(sin(id*41.7)*9173.7)-.5)*size.x*.34)/(size.x*.10)); }
float rag(float ramp, float id){ float j=.12+.58*fract(sin(id*78.233)*43758.5453); return smoothstep(j,j+.30,ramp); }
vec4 sky(vec2 q, vec4 s){
  float r=length(q-sun.xy)-sun.z;
  return vec4(mix(s.x,s.y,smoothstep(0.,s.w,r)),1.-r/s.z,0.,0.);
}
vec4 before(vec2 q, vec2 w, float id, inout vec2 top, inout float rim){
  vec4 a=sky(q,skyA);
  if(w.y<=sea.x&&cloud>0.){
    vec2 e=q/size.y;
    float n=texture(grain,vec2(e.x*.135+gust,e.y*1.15+.37)).r, s=smoothstep(.55,.72,n)*cloud*smoothstep(.02,.12,sea.x/size.y-e.y);
    a.x+=s*(.62-a.x);
    a.y=max(a.y,1.25-abs(n-.575)/.05-(1.-cloud));
  }
  if(w.y>sea.x){
    float t=(w.y-sea.x)/sea.y, x=abs(w.x-sun.x)/reach;
    float s=water.x+water.y*swell+water.z*t, d=.34+water.w*t;
    float n=texture(grain,vec2(w.x*.00062/(t+.10)*(900./size.y),id*.0713)).r;
    float g=1.-smoothstep(0.,d,x), hit=smoothstep(.46,.54,g*.78+(n-.5)*1.7*smoothstep(0.,.35,g)+.02);
    s=clamp(s,.07,.94);
    s=mix(s,1.,.7*(1.-smoothstep(0.,.018,t)));
    a=vec4(s*(1.-hit),1.22-x/(d*1.45+.12),0.,0.);
    top.y=max(top.y,hit);
  }
  float be=person.w>=1.?1.:gone(q.x,sweep.x,id), was=waveInk*(1.-be);
  if(was>0.){
    vec2 k=vec2(1500.,1000.), u=(w-wave.xy)/wave.zw/k, v=(pos*lensA.z+lensA.xy-wave.xy)/wave.zw/k;
    if(u.x>0.&&u.y>0.){
      vec4 m=texture(waveMap,u);
      a.x=a.x*(1.-m.g*was)+m.r*was;
      a.y=mix(a.y,m.b*1.4,m.g*was);
    }
    if(v.x>0.&&v.y>0.){ vec4 m=texture(waveMap,v); float r=smoothstep(.10,.28,m.g)*(1.-smoothstep(.52,.72,m.g))*smoothstep(.04,.2,m.a)*was; top=mix(top,vec2(1.,smoothstep(.35,.6,m.a)),smoothstep(.4,.6,m.g*was)); rim=max(rim,r); }
  }
  if(be>0.){
    vec2 o=vec2(40.,60.), u=((w-person.xy)/person.z+o)/1080., v=((pos*lensA.z+lensA.xy-person.xy)/person.z+o)/1080.;
    if(all(greaterThan(u,vec2(0.)))&&u.x<1.){
      vec4 m=texture(personMap,u);
      a.x=a.x*(1.-m.g*be)+m.r*be;
      a.y=mix(a.y,m.b*1.15*(1.-smoothstep(.54,.66,m.r)),max(m.g,smoothstep(.02,.1,m.r))*be);
    }
    if(all(greaterThan(v,vec2(0.)))&&v.x<1.){ float g=smoothstep(.45,.55,texture(personMap,v).g*be); top=mix(top,vec2(1.,0.),g); }
  }
  return a;
}
vec4 after(vec2 q, vec2 w, inout vec2 top){
  vec4 a=sky(q,skyB);
  if(bank>0.){
    vec2 e=q/size.y;
    float n=texture(grain,vec2(e.x*.105+.52+gust,e.y*1.02+.11)).r;
    float s=smoothstep(.565,.585,n)*bank;
    top=vec2(0.,s);
    a.x=mix(a.x,.05+.26*smoothstep(.60,.72,n),s);
    a.y=mix(a.y,min(a.y,.15),s);
  }
  a.x=mix(a.x,1.,fall);
  if(mountOn>0.){
    vec2 k=vec2(1420.,737.), u=mat2(mountTurn)*w+mountShift, v=mat2(mountTurn)*(pos*lensB.z+lensB.xy)+mountShift;
    if(u.x>0.&&u.y>0.&&u.x<1420.&&u.y<742.){
      vec4 m=texture(mountMap,min(u/k,.999));
      m.g*=mix(1.,smoothstep(0.,16.,u.y-flank(u.x)),cliff);
      a.x=mix(a.x,m.r/max(m.g,.2),smoothstep(.1,.8,m.g)*mountOn);
      a.y=mix(a.y,m.b*1.3,m.g);
    }
    if(v.x>0.&&v.y>0.&&v.x<1420.&&v.y<742.){ vec4 m=texture(mountMap,min(v/k,.999)); m.g*=mix(1.,smoothstep(0.,16.,v.y-flank(v.x)),cliff); top=mix(top,vec2(1.,1.-smoothstep(.10,.16,m.r)),smoothstep(.4,.6,m.g*mountOn)); }
  }
  return a;
}
void main(){
  if(glass.w>0.&&distance(pos,glass.xy)*glass.w>glass.z+2.) discard;
  float ph=phase;
  vec2 g=slope, v=(pos-ball.xy)/ball.z;
  float rr=dot(v,v);
  bool on=ball.w>0.&&rr<1.;
  if(on){
    vec2 q=vec2(dot(v,axis),dot(v,vec2(-axis.y,axis.x)));
    float z=sqrt(max(1.-rr,1e-5)), s=max(1.-q.x*q.x,1e-5);
    ph=asin(clamp(q.y/sqrt(s),-1.,1.))*ball.w;
    g=(q.x*q.y/s*axis+vec2(-axis.y,axis.x))/z*ball.w/ball.z;
  }
  float G=max(length(g),1e-5), q=log2(G), n=floor(q), f=smoothstep(.15,.85,q-n);
  float P=gap*exp2(n), u=mod(ph,2.*P), k=floor(u/P+.5), off=u-k*P, id=floor(ph/P+.5);
  vec2 c=pos-g*off/(G*G), top=vec2(0.);
  float T=0., C=0., W=0., B=0., rim=0.;
  id+=step(.5,mod(-n,2.))*.5;
  if(on){
    vec2 e=(c-ball.xy)/ball.z;
    float l=dot(e,e);
    if(l>1.) e/=sqrt(l)*1.0001;
    float z=sqrt(max(1.-dot(e,e),0.));
    vec2 m=vec2(dot(e,spin),dot(e,vec2(-spin.y,spin.x)));
    vec4 t=texture(earthMap,m*vec2(face,1.)/2.04+.5);
    t.rg*=1.-smoothstep(.88,.93,m.y);
    float L=smoothstep(-.6,.6,(t.r-.5)*40.), D=dot(vec3(e,z),day), lit=smoothstep(-.10,.50,D);
    float dark=mix(.965-.09*t.g,.80-.36*t.g,L), light=mix(.60-.42*t.g,.13,L);
    T=mix(dark,light,lit);
    B=comb(1.-abs(D-.15)/.13,id,.95);
    T=mix(T,T*.72,B);
    T=mix(T,1.-smoothstep(-.1,.3,D),smoothstep(-2.6,-1.2,(sqrt(rr)-1.)*ball.z));
    top.x=1.;
  } else {
    vec4 a=vec4(0.), b=vec4(0.);
    vec2 h=vec2(0.), j=vec2(0.);
    float turn=lensA.w<=0.?1.:gone(c.x,sweep.y,id);
    if(turn<1.) a=before(c,c*lensA.z+lensA.xy,id,h,rim);
    if(turn>0.) b=after(c,c*lensB.z+lensB.xy,j);
    T=mix(a.x,b.x,turn);
    T=mix(T,.10+.78*smoothstep(.24,.92,T),deep);
    C=comb(mix(a.y,b.y,turn),id,.42);
    if(deep>0.){ float y=step(abs(id),1.2)*step(abs(pos.x-size.x*.5),size.x*(1.1*deep*deep-.13*abs(id)-.05)); C=max(C,y); T=max(T,y*min(.62,deep)); }
    top=mix(h,j,turn);
  }
  bool head=pos.y<bar;
  vec2 y=vec2(face<0.?1.-pos.x/size.x:pos.x/size.x,pos.y/size.y);
  float row=.5/float(textureSize(quiet,0).y);
  y.y=head?min(y.y,bar/size.y-row):max(y.y,bar/size.y+row);
  vec4 z=texture(quiet,y);
  float still=head?max(z.r,z.g*max(talk.r,max(talk.g,talk.b))):dot(z.rgb,talk.rgb), rest=(head?z.b:z.a)*talk.a, hush=rag(still,id), dusk=rag(rest,id);
  if(dawn<9e5) T*=gone(c.x,dawn,id);
  if(!on||head) T=mix(T,blank,hush);
  if(!on) T=mix(T,1.,dusk);
  W=on?0.:top.y*(1.-max(hush,dusk));
  float h=G*fine*1.1;
  vec3 w=vec3(1.+f,1.-f,1.+f)*P*T, at=u-vec3(0.,P,2.*P)+w*.5;
  vec3 o=clamp(at+h*.5,vec3(0.),w)-clamp(at-h*.5,vec3(0.),w);
  float cov=min((o.x+o.y+o.z)/h,1.);
  if(streams>0.&&!on){
    float Q=gap*4., no=floor(ph/Q+.5), s=abs(ph/Q-no)*Q/G;
    float edge=streams*(1.-rag(max(still,rest),no+.37))*(ball.w>0.?smoothstep(5.,13.,(sqrt(rr)-1.)*ball.z):1.);
    cov*=1.-clamp((edge*.5-s)/fine+.5,0.,1.)*min(edge*1.4,1.);
  }
  vec3 bright=mix(mix(paper,white,W),warm,B), dark=mix(ink,warm,C);
  vec3 col=mix(bright,dark,cov);
  float d=length(pos-sun.xy)-sun.z, disc=clamp(.5-d/fine,0.,1.);
  if(disc>0.){
    float hide=top.x;
    if(lensA.w>0.) disc*=1.-lensA.w*clamp((pos.y*lensA.z+lensA.y-sea.x)/lensA.z/fine+.5,0.,1.);
    col=mix(col,white,disc*(1.-hide));
  }
  col=mix(col,ink,rim);
  if(ball.w>0.){
    float r=(sqrt(rr)-1.)*ball.z, lit=smoothstep(-.25,.45,dot(normalize(v),day.xy));
    float line=clamp((.45+.9*lit-abs(r))/fine+.5,0.,1.);
    col=mix(col,mix(paper,white,lit),line*(.35+.65*lit));
  }
  float seen=1.;
  if(glass.w>0.){
    float e=length(pos-glass.xy)*glass.w-glass.z, px=fine*glass.w;
    seen=clamp(.5-e/px,0.,1.);
    col=mix(col,mix(ink,paper,blank),clamp((1.3-abs(e+1.6))/px+.5,0.,1.));
  }
  color=vec4(col,seen);
}`;
const MERGE = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 c;
uniform sampler2D r, g, b, a;
void main(){ c=vec4(texture(r,uv).r,texture(g,uv).r,texture(b,uv).r,texture(a,uv).r); }`;
