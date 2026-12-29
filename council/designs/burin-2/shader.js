const HEAD = (n) => `#version 300 es
#define MOVE ${n}
precision highp float;
precision highp sampler2D;
`;
const VERTEX = `
in vec2 p;
uniform vec2 size, breath, lens, zero;
uniform vec4 sun, glass, sky;
uniform float face;
out float phase;
out vec2 slope, pos;
out vec3 bend;
out vec2 air;
vec4 spline(float t){ float s=1.-t; return vec4(s*s*s, 4.+3.*t*t*(t-2.), 4.+3.*s*s*(s-2.), t*t*t)/6.; }
vec4 slant(float t){ float s=1.-t; return vec4(-.5*s*s, 1.5*t*t-2.*t, -1.5*t*t+t+.5, .5*t*t); }
mat2x3 field(sampler2D m, vec2 q, vec3 box){
  ivec2 n=textureSize(m,0);
  vec2 u=clamp((q-box.xy)/box.z-.5, vec2(0.), vec2(n-1)), i=floor(u);
  vec4 x=spline(u.x-i.x), y=spline(u.y-i.y), dx=slant(u.x-i.x), dy=slant(u.y-i.y);
  mat2x3 s=mat2x3(0.);
  for(int r=0;r<4;r++) for(int c=0;c<4;c++){
    vec2 a=texelFetch(m, clamp(ivec2(i)+ivec2(c-1,r-1), ivec2(0), n-1), 0).rg;
    vec3 w=vec3(x[c]*y[r], dx[c]*y[r], x[c]*dy[r]);
    s[0]+=a.x*w; s[1]+=a.y*w;
  }
  s[0].yz/=box.z; s[1].yz/=box.z;
  return s;
}
float stone(vec2 q, vec4 s){ vec2 d=q-s.xy; float r=s.z*s.z, l=dot(d,d); return -d.y*r/max(l,r)*s.w*(1.-.8*smoothstep(1.4,3.4,sqrt(l)/s.z)); }
#if MOVE<2
uniform sampler2D personField, personInk;
uniform vec4 person, sea, water;
uniform float dry, reach;
out vec3 skin;
out vec2 body;
out vec4 tide;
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
vec2 dress(vec2 w){ return ((w-person.xy)/person.z+vec2(40.,60.))/1080.; }
#endif
#if MOVE==0
uniform sampler2D waveField, waveMap;
uniform vec4 wave;
uniform float waveOn;
out vec2 surf;
#endif
#if MOVE==1||MOVE==2
uniform sampler2D mountField, mountMap;
uniform vec4 mountTurn;
uniform vec2 mountShift;
uniform float mountOn, mountScale, cliff;
out vec2 rock;
#endif
#if MOVE==1
uniform vec4 lensA, lensB, hemline[48], ridge[48];
out float edge;
#endif
#if MOVE==2
uniform vec4 globe;
uniform vec2 drift;
float stream(vec2 q){ vec2 d=q-globe.xy; float r=globe.z*globe.z; return d.y*(1.-r/max(dot(d,d),r))*drift.x+drift.y; }
#endif
#if MOVE<2
vec3 before(vec2 w){
  vec3 r=vec3(w.y,0.,1.);
  skin=r;
  if(person.w>0.){ mat2x3 f=field(personField,(w-person.xy)/person.z,vec3(-290.,-190.,6.)); vec3 k=person.w*vec3(person.z,1.,1.); r+=k*f[0]; skin+=k*f[1]; }
#if MOVE==0
  if(waveOn>0.){ vec3 f=field(waveField,(w-wave.xy)/wave.zw,vec3(-360.,-360.,8.))[0]; r+=waveOn*vec3(wave.w*f.x,wave.w/wave.z*f.y,f.z); }
#endif
  vec2 o=ocean(w);
  r+=vec3(o.x,(ocean(w+vec2(1.5,0.)).x-o.x)/1.5,(ocean(w+vec2(0.,1.5)).x-o.x)/1.5);
  float t=max(w.y-sea.x,0.)/sea.y, x=abs(w.x-sun.x)/reach, d=.34+water.w*t;
  tide=vec4(smoothstep(.36,.64,water.x+water.y*o.y+water.z*t), 1.-smoothstep(0.,d,x), sky.w-x/(d*1.45+.12), t);
  return r;
}
#endif
#if MOVE==1||MOVE==2
vec3 after(vec2 w){
  vec3 r=vec3(w.y,0.,1.);
#if MOVE==2
  if(globe.w>0.){ float a=stream(w); r=mix(r,vec3(a,(stream(w+vec2(1.,0.))-a),(stream(w+vec2(0.,1.))-a)),globe.w); }
#endif
  if(mountOn>0.){ mat2 m=mat2(mountTurn); vec2 q=m*w+mountShift; mat2x3 g=field(mountField,q,vec3(-440.,-420.,8.)); vec3 f=mix(g[0],g[1],max(cliff,1.-smoothstep(-70.,30.,q.y))); r+=mountOn*mountScale*vec3(f.x,transpose(m)*f.yz); }
  return r;
}
#endif
float stones(vec2 q){
  float s=stone(q,sun);
#if MOVE<2
  s*=1.-dry*smoothstep(-26.,20.,q.y-sea.x);
#endif
  return s;
}
void main(){
  pos=vec2(face<0.?1.-p.x:p.x,p.y)*size;
  if(glass.w>0.) pos=glass.xy+(pos-lens)/glass.w;
  phase=0.; slope=vec2(0.);
  float near=1.;
#if MOVE==0
  vec3 a=before(pos);
  phase=a.x-zero.x; slope=a.yz;
  body=dress(pos); surf=(pos-wave.xy)/wave.zw/vec2(1500.,1000.);
#elif MOVE==1
  near=lensA.w*lensA.z+lensB.w*lensB.z;
  float u=clamp(pos.x/size.x,0.,1.)*190., t=fract(u);
  int i=int(u), j=i+1;
  vec2 y0=vec2(hemline[i>>2][i&3],ridge[i>>2][i&3]), y1=vec2(hemline[j>>2][j&3],ridge[j>>2][j&3]), y=mix(y0,y1,t), dy=(y1-y0)*190./size.x;
  float e=mix(y.x,y.y,lensB.w), de=mix(dy.x,dy.y,lensB.w);
  edge=(pos.y-e)/sqrt(1.+de*de);
  vec2 qa=pos+vec2(0.,y.x-e), qb=pos+vec2(0.,y.y-e);
  body=dress(qa*lensA.z+lensA.xy);
  rock=mat2(mountTurn)*(qb*lensB.z+lensB.xy)+mountShift;
  if(lensA.w>0.){ vec3 a=before(qa*lensA.z+lensA.xy); a.y+=a.z*(dy.x-de); phase+=lensA.w*(a.x-zero.x); slope+=lensA.w*lensA.z*a.yz; skin.yz*=lensA.z; }
  if(lensB.w>0.){ vec3 b=after(qb*lensB.z+lensB.xy); b.y+=b.z*(dy.y-de); phase+=lensB.w*(b.x-zero.y); slope+=lensB.w*lensB.z*b.yz; }
#else
  vec3 b=after(pos);
  phase=b.x-zero.y; slope=b.yz;
  rock=mat2(mountTurn)*pos+mountShift;
#endif
  float s=stones(pos);
  if(breath.x>0.){
    vec3 o=vec3(5.8,2.1,0.)/size.y;
    float r=dot(pos,o.xy)-breath.y;
    phase+=near*breath.x*sin(r);
    slope+=near*breath.x*cos(r)*o.xy;
  }
  bend=near*vec3(s, stones(pos+vec2(1.,0.))-s, stones(pos+vec2(0.,1.))-s);
  air=vec2(sky.z*(1.-length((pos-sun.xy)/sky.xy)), 1.6-1.9*length((pos-sun.xy)/(sun.z*vec2(2.6,1.7))));
  gl_Position=vec4(p.x*2.-1., 1.-p.y*2., 0., 1.);
}`;
const FRAGMENT = `
in float phase;
in vec2 slope, pos;
in vec3 bend;
in vec2 air;
out vec4 color;
uniform vec2 size;
uniform sampler2D quiet, grain;
uniform vec4 sun, glass, talk;
uniform float face, bar, fine, gap, thin;
uniform vec3 paper, white, ink, warm;
float G, P, id, off, f, r;
vec2 dc;
void rule(float ph, vec2 g, float m){
  G=max(length(g),1e-5);
  float q=log2(G), n=floor(q), k=m;
  f=0.;
  if(m<4.){ k*=exp2(n); f=smoothstep(.15,.85,q-n); }
  P=gap*k; id=floor(ph/P+.5); off=ph-id*P;
  dc=g*(off/(G*G));
  r=fract(sin(id*k*78.233)*43758.5453);
}
float gone(float x, float front){ return clamp((front-x)*11./size.x+(fract(r*7.31)-.5)*1.7,0.,1.); }
float rag(float ramp){ return clamp((ramp-.12-.58*r)*3.4,0.,1.); }
float comb(float a, float amp){ return clamp((a+amp*(fract(r*3.17)-.5)-.5)*30.+.5,0.,1.); }
#if MOVE<2
float still(bool cloth){
  bool head=pos.y<bar;
  if(cloth&&!head) return 0.;
  float h=float(textureSize(quiet,0).y), y=head?min(pos.y/size.y,bar/size.y-.5/h):max(pos.y/size.y,bar/size.y+.5/h);
  vec4 z=texture(quiet,vec2(face<0.?1.-pos.x/size.x:pos.x/size.x,y));
  return head?(cloth?z.r:max(z.r,z.g*max(talk.r,max(talk.g,talk.b)))):dot(z.rgb,talk.rgb);
}
#endif
float cover(float T){
  float e=.91/fine, a=abs(off)/G, p=P/G, h=.5*T*p, s=mod(id,2.)>.5?-f:f, w0=h*(1.+s), w1=h*(1.-s);
  return min(max(min(clamp((w0-a)*e+.5,0.,1.),2.*w0*e)+min(clamp((w1-p+a)*e+.5,0.,1.),2.*w1*e),(T-.93)*18.),1.);
}
#if MOVE==1||MOVE==2
in vec2 rock;
uniform sampler2D mountMap;
uniform vec4 mountTurn;
uniform vec2 rough;
uniform float mountOn, cliff, crisp;
uniform vec2 folk;
uniform vec4 cloud;
uniform sampler2D climber, cloudMap;
vec2 puff(){ return cloud.w>0.&&pos.y>cloud.y?texture(cloudMap,(pos-cloud.xy)/(cloud.z*vec2(1680.,460.))).rg:vec2(0.); }
vec3 stand(vec3 col){
  vec2 b=((rock-vec2(872.,10.))*folk.y+vec2(24.,60.))/vec2(84.,76.);
  if(mountOn<=0.||min(b.x,b.y)<=0.||max(b.x,b.y)>=1.) return col;
  vec3 t=texture(climber,b).rgb, e=(t-.5)*4.*folk.x+.5;
  vec4 a=clamp(vec4(e,(e.z+1.4/fine)*step(.02,t.z)),0.,1.)*mountOn;
  return mix(mix(mix(mix(col,paper,a.w),white,a.z),ink,a.x),warm,a.y);
}
float flank(float x){ float d=x-1060.; return 120.+d*(d>0.?.5+d*.0036:1.1)+26.*sin(x*.031)+12.*sin(x*.083+1.)+5.*sin(x*.21); }
vec4 stone(vec2 u){
  vec4 m=texture(mountMap,min(u/vec2(1420.,737.),.999));
  m.g*=mountOn*step(0.,min(u.x,u.y))*step(u.x,1420.);
  if(cliff>0.) m.g*=mix(1.,smoothstep(0.,16.,u.y-flank(u.x)),cliff);
  return m;
}
void after(float z, vec4 v, inout float T, inout float C, inout float W, inout float hide){
  vec4 m=stone(rock-mat2(mountTurn)*dc*z);
  T=smoothstep(rough.x,rough.y,m.r/max(m.g,.2)); C=m.b*1.3;
  W=1.-smoothstep(.10,.16,v.r); hide=clamp((v.g-.5)*crisp+.5,0.,1.);
}
#endif
#if MOVE<2
in vec3 skin;
in vec2 body;
in vec4 tide;
uniform sampler2D personMap, personInk;
uniform vec4 person, sea;
uniform vec4 pen;
uniform float sweep, weave;
void water(float x, inout float T, inout float C, inout float W){
  float n=texture(grain,vec2(x*.00062/(tide.w+.10)*(900./size.y),r*7.)).r;
  float hit=clamp((tide.y*.78+(n-.5)*1.7*min(tide.y*2.9,1.)-.48)*12.+.5,0.,1.);
  T=max(tide.x,2.6-tide.w*22.)*(1.-hit); C=tide.z; W=hit;
}
#endif
#if MOVE==0
in vec2 surf;
uniform sampler2D waveMap;
uniform vec4 wave;
uniform float waveInk, dawn;
void main(){
  if(glass.w>0.&&distance(pos,glass.xy)*glass.w>glass.z+2.) discard;
  float T=0., C=0., W=0., hide=0., rim=0., wide=0.;
  vec4 v=vec4(0.);
  if(waveInk>0.) v=texture(waveMap,surf)*step(0.,min(surf.x,surf.y))*waveInk;
  float land=step(.3,v.g), many=land>.5?1.:pos.y>sea.x?2.:4.;
  if(land>.5) rule(phase,slope,1.); else rule(phase+bend.x,slope+bend.yz,many);
  vec3 d=vec3(.5,0.,0.);
  float be=0.;
  if(person.w>0.){ d=texture(personInk,body).rgb; be=gone(pos.x,sweep); }
  bool on=d.b>.25&&be>.5;
  if(on){
    if(d.b>.75){ rule(skin.x,skin.yz,weave*.5); C=1.; } else rule(phase,slope,weave);
    vec2 m=textureLod(personMap,body-dc*pen.y,pen.w).rg;
    T=d.b>.75?m.y:m.x; hide=1.;
    T*=min(1.,be*4.-2.);
  } else {
    vec2 c=pos-dc;
    if(pos.y>sea.x) water(c.x,T,C,W);
    else { wide=thin*rag(air.x); C=air.y; }
    if(land>.5&&be<1.){
      vec2 u=surf-dc/(wave.zw*vec2(1500.,1000.));
      vec4 m=texture(waveMap,u)*step(0.,min(u.x,u.y));
      float was=min(1.,2.-be*4.);
      m*=waveInk;
      T=mix(T,m.r/max(m.g,.2),smoothstep(.2,.6,m.g))*was; wide=0.;
      C=mix(C,m.b*1.4,m.g);
      float g=smoothstep(.4,.6,v.g);
      W=mix(W,smoothstep(.35,.6,v.a),g)*was; hide=g*was;
      rim=smoothstep(.10,.28,v.g)*(1.-smoothstep(.52,.72,v.g))*smoothstep(.04,.2,v.a);
    }
    float halo=be>.5?clamp(1.-d.b*5.,0.,1.):1.;
    float calm=1.-rag(still(false));
    T*=halo*calm; wide*=halo*calm; W*=calm;
  }
  if(dawn<9e5){ float g=gone(pos.x,dawn); T*=g; wide*=g; }
  C=on?C:comb(C,.42);
  float cov=max(cover(T),min(clamp((wide*.5-abs(off)/G)/fine+.5,0.,1.),wide/fine));
  vec3 col=mix(mix(paper,white,W),mix(ink,warm,C),cov);
  float disc=clamp(.5-(length(pos-sun.xy)-sun.z)/fine,0.,1.)*(1.-hide)*clamp(.5-(pos.y-sea.x)/fine,0.,1.);
  col=mix(col,white,disc);
  col=mix(col,ink,rim);
  if(be>.5){
    vec3 s=clamp((vec3(d.r*16.-12.,4.-d.r*16.,d.g*12.-9.+pen.z))*pen.x+.5,0.,1.);
    col=mix(mix(mix(col,paper,s.y),ink,s.x),warm,s.z);
  }
  float seen=1.;
  if(glass.w>0.){ float e=length(pos-glass.xy)*glass.w-glass.z, px=fine*glass.w; seen=clamp(.5-e/px,0.,1.); col=mix(col,ink,clamp((1.3-abs(e+1.6))/px+.5,0.,1.)); }
  color=vec4(col*seen,seen);
}
#elif MOVE==1
in float edge;
uniform vec4 lensA, lensB, thread;
uniform vec3 deep;
uniform float thaw;
void main(){
  if(glass.w>0.&&distance(pos,glass.xy)*glass.w>glass.z+2.) discard;
  float T=0., C=0., W=0., hide=0., wide=0.;
  vec3 d=vec3(.5,0.,0.);
  if(lensA.w>0.) d=texture(personInk,body).rgb;
  bool skinny=d.b>.75&&lensB.w<=0.;
  float turn=lensA.w<=0.?1.:0., calm=1., y=pos.y*lensA.z+lensA.y;
  vec4 v=vec4(0.);
  if(lensB.w>0.) v=stone(rock);
  bool on=d.b>.25, high=v.g>.5;
  if(skinny) rule(skin.x,skin.yz,weave*.5); else if(on) rule(phase,slope,weave); else rule(phase+bend.x,slope+bend.yz,turn>.5?(high?1.:4.):lensB.w>0.?1.:y>sea.x?2.:4.);
  if(lensA.w>0.&&lensB.w>0.) turn=gone(pos.x,sweep);
  on=on&&turn<.5;
  if(turn>.5){
    if(high) after(lensB.z,v,T,C,W,hide);
    else { wide=thin*rag(air.x); C=air.y; hide=clamp((v.g-.5)*crisp+.5,0.,1.); W=hide*(1.-smoothstep(.10,.16,v.r)); }
  } else if(on){
    vec2 m=textureLod(personMap,body-dc*pen.y,pen.w).rg;
    T=skinny?m.y:m.x; C=skinny?1.:0.; hide=1.;
  } else {
    if(y>sea.x) water((pos.x-dc.x)*lensA.z+lensA.x,T,C,W);
    else { wide=lensB.w>0.?0.:thin*rag(air.x); C=air.y; }
    float halo=clamp(1.-d.b*5.,0.,1.);
    T*=halo; wide*=halo;
  }
  if(deep.x>0.){
    float g=turn>.5?1.-gone(pos.x,thaw):1.;
    T=turn>.5?(high?max(T,g*1.6-.3):0.):mix(T,(on?1.:0.)*smoothstep(deep.y,deep.z,T),deep.x);
    if(turn>.5) C*=1.-deep.x;
  }
  calm=1.-rag(still(on)); T*=calm; wide*=calm; W*=high&&turn>.5?1.:calm;
  C=on?C:comb(C,.42);
  float cov=max(cover(T),min(clamp((wide*.5-abs(off)/G)/fine+.5,0.,1.),wide/fine));
  vec3 col=mix(mix(paper,white,W),mix(ink,warm,C),cov);
  float disc=clamp(.5-(length(pos-sun.xy)-sun.z)/fine,0.,1.)*(1.-hide);
  if(turn<.5) disc*=clamp(.5-(pos.y*lensA.z+lensA.y-sea.x)/lensA.z/fine,0.,1.);
  col=mix(col,white,disc);
  if(turn<.5){
    vec3 s=clamp((vec3(d.r*16.-12.,4.-d.r*16.,d.g*12.-9.+pen.z))*pen.x+.5,0.,1.);
    col=mix(mix(mix(col,paper,s.y),ink,s.x),warm,lensB.w>0.?0.:s.z);
  }
  if(lensB.w>0.){ float w=thread.z*clamp((pos.x-thread.x)/thread.w,0.,1.)*clamp((thread.y-pos.x)/thread.w,0.,1.); col=mix(col,warm,min(clamp((w-abs(edge))/fine+.5,0.,1.),2.*w/fine)); }
  if(turn>.5) col=stand(col);
  vec2 n=puff();
  col=mix(mix(col,white,n.g),ink,n.r);
  float seen=1.;
  if(glass.w>0.){ float e=length(pos-glass.xy)*glass.w-glass.z, px=fine*glass.w; seen=clamp(.5-e/px,0.,1.); col=mix(col,ink,clamp((1.3-abs(e+1.6))/px+.5,0.,1.)); }
  color=vec4(col*seen,seen);
}
#else
uniform sampler2D earthMap;
uniform vec4 ball;
uniform vec2 axis, spin, night;
uniform vec3 day;
uniform float streams, blank, corona, every;
void main(){
  if(glass.w>0.&&distance(pos,glass.xy)*glass.w>glass.z+2.) discard;
  vec2 v=(pos-ball.xy)/ball.z;
  float rr=dot(v,v), T=0., C=0., W=0., B=0., hide=0., dark=0.;
  bool on=ball.w>0.&&rr<1.;
  vec4 z=vec4(0.);
  bool head=pos.y<bar;
  if(!on||head){
    float h=float(textureSize(quiet,0).y);
    z=texture(quiet,vec2(face<0.?1.-pos.x/size.x:pos.x/size.x,head?min(pos.y/size.y,bar/size.y-.5/h):max(pos.y/size.y,bar/size.y+.5/h)));
  }
  float still=head?max(z.r,z.g*talk.b):z.b*talk.b, rest=(head?z.b:z.a)*talk.a;
  if(on){
    vec2 q=vec2(dot(v,axis),dot(v,vec2(-axis.y,axis.x)));
    float z=sqrt(max(1.-rr,1e-5)), s=max(1.-q.x*q.x,1e-5);
    rule(asin(clamp(q.y/sqrt(s),-1.,1.))*ball.w,(q.x*q.y/s*axis+vec2(-axis.y,axis.x))/z*ball.w/ball.z,1.);
    vec2 e=(pos-dc-ball.xy)/ball.z;
    float l=dot(e,e);
    if(l>1.) e/=sqrt(l)*1.0001;
    z=sqrt(max(1.-dot(e,e),0.));
    vec2 m=vec2(dot(e,spin),dot(e,vec2(-spin.y,spin.x)));
    vec4 t=texture(earthMap,m*vec2(face,1.)/2.04+.5);
    t.rg*=1.-smoothstep(.88,.93,m.y);
    float L=smoothstep(-.6,.6,(t.r-.5)*40.), D=dot(vec3(e,z),day), lit=smoothstep(-.10,.50,D);
    T=smoothstep(.17,.93,mix(mix(.965-.09*t.g,.80-.36*t.g,L),mix(.60-.42*t.g,.13,L),lit));
    B=comb(1.-abs(D-.15)/.13,.95);
    T=mix(T,T*.72,B);
    T=mix(T,1.-smoothstep(-.1,.3,D),smoothstep(-2.6,-1.2,(sqrt(rr)-1.)*ball.z));
    hide=1.;
    if(head) T=mix(T,blank,rag(still));
  } else {
    vec4 k=mountOn>0.?stone(rock):vec4(0.);
    bool high=k.g>.5;
    if(high) rule(phase,slope,1.); else rule(phase+bend.x,slope+bend.yz,1.);
    float hush=max(rag(still),rag(rest));
    if(high){ after(1.,k,T,C,W,hide); T*=1.-rag(still); }
    else {
      hide=clamp((k.g-.5)*crisp+.5,0.,1.); W=hide*(1.-smoothstep(.10,.16,k.r));
      dark=clamp((night.x-pos.y)*night.y+(r-.5)*1.6,0.,1.);
      T=mix(dark,blank,hush);
      C=1.-(length(pos-sun.xy)-sun.z)/corona;
    }
    C=comb(C,.42);
  }
  float cov=cover(T);
  if(!on&&hide<.5){
    float Q=gap*every, u=(phase+bend.x)/Q, n=floor(u+.5), a=abs(u-n)*Q/G;
    r=fract(sin(n*78.233)*43758.5453);
    float w=(1.-rag(max(still,rest)))*mix(thin*rag(air.x),streams*rag(1.65-length(v*vec2(.62,.80))*.78)*(ball.w>0.?smoothstep(5.,13.,(sqrt(rr)-1.)*ball.z):1.),step(.5,dark)), l=min(clamp((w*.5-a)/fine+.5,0.,1.),w/fine);
    cov=dark<.5?max(cov,l):cov*(1.-l);
  }
  vec3 col=mix(mix(mix(paper,white,W),warm,B),mix(ink,warm,C),cov);
  float disc=clamp(.5-(length(pos-sun.xy)-sun.z)/fine,0.,1.);
  col=mix(col,white,disc*(1.-hide));
  if(!on) col=stand(col);
  vec2 n=puff();
  col=mix(mix(col,white,n.g),ink,n.r);
  if(ball.w>0.){
    float e=(sqrt(rr)-1.)*ball.z, lit=smoothstep(-.25,.45,dot(normalize(v),day.xy));
    float line=clamp((.45+.9*lit-abs(e))/fine+.5,0.,1.);
    col=mix(col,mix(paper,white,lit),line*(.35+.65*lit));
  }
  float seen=1.;
  if(glass.w>0.){ float e=length(pos-glass.xy)*glass.w-glass.z, px=fine*glass.w; seen=clamp(.5-e/px,0.,1.); col=mix(col,mix(ink,paper,blank),clamp((1.3-abs(e+1.6))/px+.5,0.,1.)); }
  color=vec4(col*seen,seen);
}
#endif`;
const MERGE = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 c;
uniform sampler2D r, g, b, a;
void main(){ c=vec4(texture(r,uv).r,texture(g,uv).r,texture(b,uv).r,texture(a,uv).r); }`;
