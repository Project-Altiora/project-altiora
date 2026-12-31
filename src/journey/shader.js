const HEAD = (n) => `#version 300 es
#define MOVE ${n % 4}
#define NIGHT ${n > 3 ? 1 : 0}
precision highp float;
precision highp sampler2D;
`;
const VERTEX = `
in vec2 p;
uniform vec2 size, breath, lens, zero;
uniform vec4 push, sun, glass, sky;
uniform vec2 high;
uniform float face;
out vec3 wire, wind;
out vec4 here;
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
float stone(vec2 q, vec4 s){ vec2 d=q-s.xy; float r=s.z*s.z, l=dot(d,d); return -d.y*r/max(l,r*.7)*s.w*(1.-.8*smoothstep(1.4,3.4,sqrt(l)/s.z)); }
#if MOVE<3
out vec4 maps;
#endif
#if MOVE<2
uniform sampler2D personField;
uniform vec4 person, sea, water;
uniform float dry, reach;
out vec3 skin;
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
uniform sampler2D waveField;
uniform vec4 wave;
uniform float waveOn;
#endif
#if NIGHT
uniform vec2 ember;
out float glow;
#endif
#if MOVE==1||MOVE==2
uniform sampler2D mountField;
uniform vec4 mountTurn;
uniform vec2 mountShift, folk;
uniform float mountOn, mountScale, cliff;
out vec2 perch;
#endif
#if MOVE==1
uniform vec4 lensA, lensB, thread, hemline[48], ridge[48];
out vec2 edge;
#endif
#if MOVE>1
uniform vec4 globe;
uniform vec2 drift;
float stream(vec2 q){ vec2 d=q-globe.xy; float r=globe.z*globe.z; return d.y*(1.-r/max(dot(d,d),r))*drift.x+drift.y; }
#endif
#if MOVE==0
vec2 trail(vec2 q){
  const float END=1494.;
  if(q.x<END||waveOn<=0.) return q;
  vec3 box=vec3(-360.,-360.,8.);
  float k=q.y+field(waveField,q,box)[0].x, y=q.y;
  for(int i=0;i<3;i++) y=k-field(waveField,vec2(END,y),box)[0].x;
  return vec2(END,y-22.*(1.-exp((END-q.x)/110.)));
}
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
#else
vec3 around(vec2 w){ float a=stream(w); return vec3(a,stream(w+vec2(1.,0.))-a,stream(w+vec2(0.,1.))-a); }
#endif
#if MOVE==1||MOVE==2
vec3 after(vec2 w){
  vec3 r=vec3(w.y,0.,1.);
#if MOVE==2
  if(globe.w>0.) r=mix(r,around(w),globe.w);
#endif
  if(mountOn>0.){ mat2 m=mat2(mountTurn); vec2 q=m*w+mountShift; mat2x3 g=field(mountField,q,vec3(-440.,-420.,8.)); vec3 f=mix(g[0],g[1],max(cliff,1.-smoothstep(-70.,30.,q.y))); r+=mountOn*mountScale*vec3(f.x,transpose(m)*f.yz); }
  return r;
}
void climb(vec2 rock){ maps.zw=rock/vec2(1420.,737.); perch=((rock-vec2(872.,10.))*folk.y+vec2(24.,60.))/vec2(84.,76.); }
#endif
float stones(vec2 q){
  float s=stone(q,push);
#if MOVE<2
  s*=1.-dry*smoothstep(-60.,18.,q.y-sea.x);
#endif
  return s;
}
void main(){
  vec2 at=p, pos=vec2(face<0.?1.-p.x:p.x,p.y)*size;
  if(glass.w>0.){
    vec2 q=p*2.-1.;
    q*=sqrt(1.-.5*q.yx*q.yx)*glass.z;
    pos=glass.xy+q/glass.w;
    at=(lens+q)/size;
    if(face<0.) at.x=1.-at.x;
  }
  wire=vec3(0.);
  float near=1.;
#if MOVE<3
  maps=vec4(0.);
#endif
#if MOVE==0
  wire=before(pos)-vec3(zero.x,0.,0.);
  maps=vec4(dress(pos),trail((pos-wave.xy)/wave.zw)/vec2(1500.,1000.));
#elif MOVE==1
  near=lensA.w*lensA.z+lensB.w*lensB.z;
  float u=clamp(pos.x/size.x,0.,1.)*190., t=fract(u);
  int i=int(u), j=i+1;
  vec2 y0=vec2(hemline[i>>2][i&3],ridge[i>>2][i&3]), y1=vec2(hemline[j>>2][j&3],ridge[j>>2][j&3]), y=mix(y0,y1,t), dy=(y1-y0)*190./size.x;
  float e=mix(y.x,y.y,lensB.w), de=mix(dy.x,dy.y,lensB.w);
  edge=vec2((pos.y-e)/sqrt(1.+de*de), 2.*thread.z*clamp((pos.x-thread.x)/thread.w,0.,1.)*clamp((thread.y-pos.x)/thread.w,0.,1.));
  vec2 qa=pos+vec2(0.,y.x-e), qb=pos+vec2(0.,y.y-e);
  climb(mat2(mountTurn)*(qb*lensB.z+lensB.xy)+mountShift);
  maps.xy=dress(qa*lensA.z+lensA.xy);
  skin=vec3(0.,0.,1.); tide=vec4(0.);
  if(lensA.w>0.){ vec3 a=before(qa*lensA.z+lensA.xy); a.y+=a.z*(dy.x-de); wire+=lensA.w*vec3(a.x-zero.x,lensA.z*a.yz); skin.yz*=lensA.z; }
  if(lensB.w>0.){ vec3 b=after(qb*lensB.z+lensB.xy); b.y+=b.z*(dy.y-de); wire+=lensB.w*vec3(b.x-zero.y,lensB.z*b.yz); }
#elif MOVE==2
  wire=after(pos)-vec3(zero.y,0.,0.);
  climb(mat2(mountTurn)*pos+mountShift);
#else
  wire=around(pos)-vec3(zero.y,0.,0.);
#endif
  if(breath.x>0.){
    vec3 o=vec3(5.8,2.1,0.)/size.y;
    float r=dot(pos,o.xy)-breath.y;
    wire+=near*breath.x*vec3(sin(r),cos(r)*o.xy);
  }
  float s=stones(pos);
  wind=wire+near*vec3(s,stones(pos+vec2(1.,0.))-s,stones(pos+vec2(0.,1.))-s);
  here=vec4(pos,face<0.?1.-pos.x/size.x:pos.x/size.x,pos.y/size.y);
  air=vec2(sky.z*(1.-length((pos-high)/sky.xy)), 1.6-1.9*length((pos-high)/(sun.z*vec2(2.6,1.7))));
#if NIGHT
  glow=3.4*max(0.,1.-abs(pos.x-ember.x)*ember.y);
#endif
  gl_Position=vec4(at.x*2.-1., 1.-at.y*2., 0., 1.);
}`;
const FRAGMENT = `
in vec3 wire, wind;
in vec4 here;
in vec2 air;
out vec4 color;
uniform sampler2D quiet;
uniform vec4 sun;
uniform vec3 paper;
uniform mat3 tint;
uniform vec2 talk;
uniform float keen, gap, thin;
float inv, P, id, off, f, r;
vec2 dc;
float ramp(float x, float a, float k){ return clamp((x-a)*k,0.,1.); }
float hash(float n){ return fract(sin(n*78.233)*43758.5453); }
void lay(vec3 l, float k){ P=gap*k; id=floor(l.x/P+.5); off=l.x-id*P; dc=l.yz*(off*inv*inv); r=hash(id*k); }
void plain(vec3 l, float k){ inv=inversesqrt(max(dot(l.yz,l.yz),1e-9)); f=0.; lay(l,k); }
void octave(vec3 l, float k){ inv=inversesqrt(max(dot(l.yz,l.yz),1e-9)); float q=-log2(inv), n=floor(q); f=ramp(q-n,.19,1.6); lay(l,k*exp2(n)); }
float rag(float x){ return clamp(x*3.4-.408-1.972*r,0.,1.); }
float comb(float a, float amp){ return clamp((a+amp*(fract(r*3.17)-.5))*30.-14.5,0.,1.); }
float line(float w, float a){ w*=keen; return min(clamp(w*.5-a*keen+.5,0.,1.),w); }
float cover(float T){
  float p=.5*P*inv, a=abs(off)*inv, h=T*p, o=h*(fract(id*.5)>.25?-f:f), w=h+o;
  if(T>.5){ w=max(p-h,0.); a=abs(a-p-o); }
  w*=.91*keen;
  float c=min(clamp(w-a*.91*keen+.5,0.,1.),2.*w);
  return T>.5?1.-c:c;
}
#if MOVE<3
in vec4 maps;
vec3 s;
#else
vec4 s;
#endif
#if MOVE<2
in vec3 skin;
in vec4 tide;
uniform sampler2D personMap, personInk, grain;
uniform vec4 pen;
uniform vec2 swell;
uniform vec2 sweep;
uniform float weave, shore;
float T, C, W;
float gone(vec2 front){ return clamp((front.x-here.x)*front.y+hash(floor(wire.x/gap+.5))*1.7-.85,0.,1.); }
void water(){
  float n=texture(grain,vec2(((here.x-dc.x)*swell.x+swell.y)/(tide.w+.10),r*7.)).r;
  W=clamp((tide.y*.78+(n-.5)*min(tide.y*4.93,1.7))*12.-5.26,0.,1.);
  T=min(max(tide.x,2.6-tide.w*22.),1.)*(1.-W);
  C=tide.z;
}
void figure(float d){
  bool bare=d>.75;
  octave(bare?skin:wire,bare?weave*.5:weave);
  vec2 m=max(textureLod(personMap,maps.xy-dc*pen.y,pen.w).rg,textureLod(personMap,maps.xy,pen.w).rg);
  T=bare?m.y:m.x; C=bare?1.:0.;
}
void strokes(vec3 d, float hem){
  vec3 q=clamp(vec3(d.r*16.-12.,4.-d.r*16.,d.g*12.-9.+pen.z)*pen.x+.5,0.,1.);
  s-=s*(q.x+q.y); s.x+=q.x;
  q.z*=hem;
  s-=s*q.z; s.y+=q.z;
}
#endif
#if MOVE==1||MOVE==2
in vec2 perch;
uniform sampler2D mountMap, climber, cloudMap;
uniform vec4 carve, cloud;
uniform float crisp, crag;
uniform vec3 grit;
void foreground(bool summit){
  if(cloud.w>0.&&here.y>cloud.y){
    vec2 n=textureLod(cloudMap,(here.xy-cloud.xy)*cloud.zw,grit.z).rg;
    float t=max(n.r,n.g);
    s-=s*t; s+=vec3(n.r,0.,t-n.r);
  } else if(summit&&min(perch.x,perch.y)>0.&&max(perch.x,perch.y)<1.){
    vec3 t=textureLod(climber,perch,grit.y).rgb, e=clamp((t-.5)*grit.x+.5,0.,1.);
    float a=clamp((t.z-.5)*grit.x+.5+1.4*keen,0.,1.)*step(.02,t.z);
    e.x-=e.x*e.y;
    s-=s*a; s+=vec3(e.x,e.y,max(e.z-e.x-e.y,0.));
  }
}
#endif
#if MOVE>1
uniform sampler2D earthMap;
uniform vec4 ball;
uniform vec2 axis, spin, tile;
uniform vec3 day;
uniform vec4 crust;
uniform float streams, blank, corona, every, bite;
float earth(vec2 v, float rr, out float B){
  vec2 q=vec2(dot(v,axis),axis.x*v.y-axis.y*v.x);
  float z=inversesqrt(max(1.-rr,1e-5)), c=1./max(1.-q.x*q.x,1e-5);
  octave(vec3(asin(clamp(q.y*sqrt(c),-1.,1.))*ball.w,(q.x*q.y*c*axis+vec2(-axis.y,axis.x))*(z*crust.x)),1.);
  vec2 e=v-dc*ball.z;
  float l=dot(e,e);
  if(l>.9998){ e*=inversesqrt(l)*.9999; l=.9998; }
  vec2 m=vec2(dot(e,spin),spin.x*e.y-spin.y*e.x);
  vec2 t=textureLod(earthMap,m*tile+.5,crust.z).rg*vec2(1.,crust.w)*ramp(-m.y,-.93,20.);
  float L=ramp(t.x,.485,33.), D=dot(vec3(e,sqrt(1.-l)),day), lit=ramp(D,-.06,1.92);
  float T=mix(mix(.965-.09*t.y,.80-.36*t.y,L),mix(.60-.42*t.y,.13,L),lit);
  T=ramp(T,.2375,1.6);
  B=comb(1.-abs(D-.15)*crust.y,.95);
  T-=T*B*bite;
  return mix(T,1.-ramp(D,-.1,2.5),ramp((sqrt(rr)-1.)/ball.z,-2.6,.7));
}
void limb(vec2 v, float rr, float e){
  float lit=ramp(dot(v,day.xy)*inversesqrt(rr),-.25,1.43), a=clamp((.45+.9*lit-abs(e))*keen+.5,0.,1.)*(.35+.65*lit);
  s-=s*a; s.z+=a*lit;
}
#endif
#if MOVE==0
uniform sampler2D waveMap;
uniform vec4 wake;
#if NIGHT
in float glow;
uniform vec3 deepInk;
uniform mat3 dusk;
uniform vec4 dawn;
#else
uniform float human;
#endif
void main(){
  vec3 z=texture(quiet,here.zw).rgb;
  vec4 v=vec4(0.);
  float calm=0., cov, hide=0., t=0., w=0.;
  if(wake.z>0.) v=textureLod(waveMap,maps.zw,wake.w)*wake.z;
#if NIGHT
  bool sky=here.y<shore, wave=v.g>.3;
#else
  vec3 d=vec3(.5,0.,0.);
  float be=0.;
  if(human>0.){ d=texture(personInk,maps.xy).rgb; be=gone(sweep); }
  bool on=d.b>.25&&be>.5, sky=here.y<shore, wave=v.g>.3&&be<.5;
  if(on){
    figure(d.b);
    cov=cover(T*min(1.,be*4.-2.));
    s=vec3(cov-cov*C,cov*C,0.);
    strokes(d,1.);
  } else {
#endif
    T=C=W=0.;
    if(wave) octave(wire,1.); else if(sky) plain(wind,4.); else octave(wind,2.);
    calm=1.-rag(max(dot(z.xy,talk),z.z));
    if(sky){ float far=length(here.xy-sun.xy)-sun.z; t=clamp(.5-far*keen,0.,1.); w=thin*rag(air.x)*clamp(far*.4-.4,0.,1.); C=air.y; } else water();
#if !NIGHT
    if(be>.5) calm*=clamp(1.-d.b*5.,0.,1.);
#endif
    if(wave){
      vec3 m=textureLod(waveMap,maps.zw-dc*wake.xy,wake.w).rgb;
      hide=ramp(v.g,.42,6.);
      T=mix(T,m.r,ramp(m.g,.25,3.3));
      C=mix(C,m.b*1.4,m.g);
      W=mix(W,ramp(v.a,.37,4.8),hide);
      float rim=ramp(v.g,.12,7.)*(1.-ramp(v.g,.54,6.))*ramp(v.a,.055,8.);
#if !NIGHT
      float was=min(1.,2.-be*4.);
      T*=was; W*=was; hide*=was; rim*=was;
#endif
      cov=cover(T*calm);
      C=comb(C,.42);
      s=vec3(cov-cov*C,cov*C,W*calm*(1.-cov));
      if(sky){ t*=1.-hide; s-=s*t; s.z+=t; }
      s-=s*rim; s.x+=rim;
    } else {
      w*=calm;
      C=comb(C,.42);
      if(sky){
        cov=line(w,abs(off)*inv);
        s=vec3(cov-cov*C,cov*C,0.);
        s-=s*t; s.z+=t;
      } else {
        cov=cover(T*calm);
        s=vec3(cov-cov*C,cov*C,W*calm*(1.-cov));
      }
    }
#if NIGHT
    vec3 k=wave?wire:wind;
    float n=floor(k.x/gap+.5), o=k.x-n*gap, q=line(wave?1.2-1.2*T:sky?w*.8:.95*rag(.42+.75*tide.y-.3*tide.x)*calm,abs(off)*inv), h=line(glow,abs(here.y-shore));
    vec2 e=here.xy-k.yz*(o*inv*inv*(1.-t))-dawn.xy;
    float day=clamp((dawn.z+(hash(n+.5)*.1-.05)*abs(e.x)-length(e))*dawn.w+.5,0.,1.);
    if(day>0.&&day<.25+abs(o)/gap*.7) s=vec3(0.,s.x+s.y,s.z);
    color=vec4(mix(deepInk+dusk*vec3(q-q*h,h,0.),paper+tint*s,day<1.?line((gap*inv+2.)*day,abs(o)*inv):1.),1.);
#else
    if(be>.5) strokes(d,1.);
  }
  color=vec4(paper+tint*s,1.);
#endif
}
#elif MOVE==1
in vec2 edge;
uniform vec3 melt;
uniform vec2 both, thaw;
void main(){
  vec3 d=vec3(.5,0.,0.), z=texture(quiet,here.zw).rgb;
  vec4 v=vec4(0.);
  float turn=0., t, cov;
  if(both.x>0.) d=texture(personInk,maps.xy).rgb;
  if(both.y>0.){ v=textureLod(mountMap,maps.zw,crag); turn=both.x>0.?gone(sweep):1.; }
  bool past=turn>.5;
  if(!past&&d.b>.25){
    figure(both.y>0.?min(d.b,.75):d.b);
    vec2 fold=C>.5?vec2(.33,5.):melt.yz;
    cov=cover(mix(T,ramp(T,fold.x,fold.y),melt.x)*(1.-rag(z.z)));
    s=vec3(cov-cov*C,cov*C,0.);
    strokes(d,both.y>0.?0.:1.);
  } else {
    float far=length(here.xy-sun.xy)-sun.z, hide=past?clamp((v.g-.5)*crisp+.5,0.,1.):0., calm;
    t=clamp(.5-far*keen,0.,1.)*(1.-hide);
    W=hide*(1.-ramp(v.r,.10,16.));
    if(past&&v.g>.5){
      octave(wire,1.);
      vec3 m=textureLod(mountMap,maps.zw-mat2(carve)*dc,crag).rgb;
      C=comb(m.b*1.3*(1.-melt.x),.42);
      cov=cover(max(ramp(m.r,.17,2.),1.3-1.6*gone(thaw))*(1.-rag(max(dot(z.xy,talk),z.z))));
      s=vec3(cov-cov*C,cov*C,W-W*cov);
      s-=s*t; s.z+=t;
    } else {
      bool sky=past||here.y<shore;
      if(sky) plain(wind,4.); else octave(wind,2.);
      calm=1.-rag(max(dot(z.xy,talk),z.z));
      if(!past) calm*=clamp(1.-d.b*5.,0.,1.);
      if(sky){
        C=comb(air.y,.42);
        cov=past||both.y<=0.?line(thin*rag(air.x)*calm*clamp(far*.4-.4,0.,1.),abs(off)*inv):0.;
      } else {
        water();
        calm*=1.-melt.x;
        C=comb(C,.42);
        cov=cover(T*calm);
        W*=calm;
        t=0.;
      }
      s=vec3(cov-cov*C,cov*C,W-W*cov);
      s-=s*t; s.z+=t;
      if(!past) strokes(d,both.y>0.?0.:1.);
    }
  }
  if(both.y>0.){ t=line(edge.y,abs(edge.x)); s-=s*t; s.y+=t; }
  foreground(past);
  color=vec4(paper+tint*s,1.);
}
#elif MOVE==2
uniform vec2 night;
uniform float mountOn, cliff;
void main(){
  vec3 z=texture(quiet,here.zw).rgb;
  vec2 v=(here.xy-ball.xy)*ball.z;
  float rr=dot(v,v), still=max(z.x*talk.x,z.z);
  if(ball.w>0.&&rr<1.){
    float B, T=earth(v,rr,B);
    T=mix(T,blank,rag(z.z));
    float cov=cover(T);
    s=vec3(cov,B-B*cov,0.);
    foreground(false);
  } else {
    vec4 k=vec4(0.);
    if(mountOn>0.){ k=textureLod(mountMap,maps.zw,crag); k.g*=mix(1.,k.a,cliff)*mountOn*step(dot(v,axis),0.); }
    float cov, C, hide=clamp((k.g-.5)*crisp+.5,0.,1.), W=hide*(1.-ramp(k.r,.10,16.)), far=length(here.xy-sun.xy)-sun.z;
    if(k.g>.5){
      octave(wire,1.);
      vec3 m=textureLod(mountMap,maps.zw-mat2(carve)*dc,crag).rgb;
      cov=cover(ramp(m.r,.17,2.)*(1.-rag(still)));
      C=comb(m.b*1.3,.42);
    } else {
      plain(wind,1.);
      float hush=max(still,z.y*talk.y), dark=clamp((night.x-here.y)*night.y+r*1.6-.8,0.,1.);
      bool black=dark>.5;
      cov=cover(mix(dark,blank,rag(hush)));
      C=comb(black?1.-far*corona-hush:air.y,.42);
      float u=wind.x/(gap*every), n=floor(u+.5);
      r=hash(n*4.);
      float w=black?streams*rag(1.65-length(v*vec2(.62,.80))*.78)*(ball.w>0.?ramp((sqrt(rr)-1.)/ball.z,5.,.125):1.):thin*rag(air.x)*clamp(far*.4-.4,0.,1.);
      w=line(w*(1.-rag(hush)),abs(u-n)*gap*every*inv);
      cov=black?cov-cov*w:max(cov,w);
    }
    s=vec3(cov-cov*C,cov*C,W-W*cov);
    float t=clamp(.5-far*keen,0.,1.)*(1.-hide);
    s-=s*t; s.z+=t;
    foreground(mountOn>.5);
  }
  float e=(sqrt(rr)-1.)/ball.z;
  if(ball.w>0.&&abs(e)<3.) limb(v,rr,e);
  color=vec4(paper+tint*s,1.);
}
#else
uniform vec4 slit;
void main(){
  vec2 v=(here.xy-ball.xy)*ball.z;
  float rr=dot(v,v), e=(sqrt(rr)-1.)/ball.z;
  if(rr<1.){
    float B, T=earth(v,rr,B), cov=cover(T);
    s=vec4(cov,B-B*cov,0.,0.)*(1.-slit.y*clamp(.5+e*keen,0.,1.));
    s.w=slit.y*clamp(.5+e*keen,0.,1.);
  } else {
    vec3 z=texture(quiet,here.zw).rgb;
    float hush=max(dot(z.xy,talk),z.z), far=length(here.xy-sun.xy)-sun.z;
    plain(wind,1.);
    float C=comb(1.-far*corona-hush,.42), u=wind.x/(gap*every), n=floor(u+.5), a=abs(u-n)*gap*every*inv;
    r=hash(n*4.);
    float w=line(streams*rag(1.65-length(v*vec2(.62,.80))*.78)*ramp(e,5.,.125)*(1.-rag(hush)),a);
    s=vec4(1.-C,C,0.,0.)*(1.-w);
    vec2 l=v/ball.z-wind.yz*((u-n)*gap*every*inv*inv);
    float wide=clamp((slit.x+(hash(n+.5)*.16-.08)*abs(l.x)-length(l))*slit.z+.5,0.,1.), o=wide<1.?line((gap*every*inv+2.)*wide,a):1.;
    s-=s*o; s.w+=o;
    float t=clamp(.5-far*keen,0.,1.);
    s-=s*t; s.z+=t;
    t=slit.y*clamp(.5-e*keen,0.,1.);
    s-=s*t; s.x+=t;
  }
  if(abs(e)<3.) limb(v,rr,e);
  color=vec4(paper*(1.-s.w)+tint*s.xyz,1.-s.w);
}
#endif`;
const MERGE = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 c;
uniform sampler2D r, g, b, a;
uniform float whole, cliff;
void main(){
  c=vec4(texture(r,uv).r,texture(g,uv).r,texture(b,uv).r,texture(a,uv).r);
  if(whole>0.) c.r/=max(c.g,.2);
  if(cliff>0.){ float x=uv.x*1420., d=x-1060.; c.a=smoothstep(0.,16.,uv.y*737.-120.-d*(d>0.?.5+d*.0036:1.1)-26.*sin(x*.031)-12.*sin(x*.083+1.)-5.*sin(x*.21)); }
}`;
