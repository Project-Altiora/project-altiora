const VERTEX = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 a;
uniform vec2 size;
uniform sampler2D fieldA, fieldB;
uniform vec4 person, mount, sun, sea, touch;
uniform float swellness;
out float phase;
out vec2 slope, pos;
out vec2 water;
vec4 spline(float t){ float s=1.-t; return vec4(s*s*s, 4.+3.*t*t*(t-2.), 4.+3.*s*s*(s-2.), t*t*t)/6.; }
float field(sampler2D m, vec2 q, vec3 box){
  ivec2 n=textureSize(m,0);
  vec2 u=clamp((q-box.xy)/box.z-.5, vec2(0.), vec2(n-1)), i=floor(u);
  vec4 x=spline(u.x-i.x), y=spline(u.y-i.y);
  float s=0.;
  for(int r=0;r<4;r++) for(int c=0;c<4;c++) s+=x[c]*y[r]*texelFetch(m, clamp(ivec2(i)+ivec2(c-1,r-1), ivec2(0), n-1), 0).r;
  return s;
}
vec2 wave(vec2 k, float a, vec2 w, float t, float shift){
  float lam=6.283*(t+.05)*(t+.05)*sea.y/k.y;
  float f=a*smoothstep(14.,46.,lam), o=dot(k,w)+shift;
  return f*vec2(cos(o)+.3*cos(2.*o), -sin(o)-.6*sin(2.*o));
}
vec2 ocean(vec2 p){
  float t=max(p.y-sea.x,0.)/sea.y;
  if(t<=0.||sea.w<=0.) return vec2(0.);
  vec2 w=vec2((p.x-size.x*.5)/sea.y,1.)/(t+.05);
  vec2 h=wave(vec2(.5,1.7),.46,w,t,sea.z+1.)+wave(vec2(-.9,2.9),.30,w,t,sea.z*1.3+2.1)+wave(vec2(1.6,4.3),.18,w,t,sea.z*1.7+.4)+wave(vec2(-2.4,6.7),.11,w,t,sea.z*2.1+4.)+wave(vec2(3.4,10.),.06,w,t,sea.z*2.6+1.7);
  return vec2(h.x*sea.y*t*.11*swellness, h.y)*sea.w;
}
float stone(vec2 p, vec4 s){
  vec2 d=p-s.xy; float r=max(dot(d,d), s.z*s.z);
  return -d.y*s.z*s.z/r*s.w;
}
float sheet(vec2 p){
  float y=p.y;
  if(person.w>0.) y+=person.w*person.z*field(fieldA,(p-person.xy)/person.z,vec3(-290.,-190.,6.));
  if(mount.w>0.) y+=mount.w*mount.z*field(fieldB,(p-mount.xy)/mount.z,vec3(-420.,-420.,8.));
  y+=ocean(p).x;
  y+=stone(p,sun)*(1.-smoothstep(-30.,30.,p.y-sea.x)*sea.w);
  if(touch.w>0.) y+=stone(p,touch);
  return y;
}
void main(){
  pos=a*size;
  float e=2.;
  phase=sheet(pos);
  slope=vec2(sheet(pos+vec2(e,0.))-sheet(pos-vec2(e,0.)), sheet(pos+vec2(0.,e))-sheet(pos-vec2(0.,e)))/(2.*e);
  water=ocean(pos);
  gl_Position=vec4(a.x*2.-1., 1.-a.y*2., 0., 1.);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
precision highp sampler2D;
in float phase;
in vec2 slope, pos;
in vec2 water;
out vec4 color;
uniform vec2 size;
uniform float fine, gap, night;
uniform sampler2D personTone, personSoft, mountTone, mountSoft, land, albedo, lights, grain;
uniform vec4 person, mount, sun, sea, touch, ball, room;
uniform vec2 axis;
uniform vec3 day, paper, ink, warm, glow;
float edge(vec2 p){ vec2 d=max(room.xy-p, p-room.zw); return length(max(d,0.))+min(max(d.x,d.y),0.); }
vec2 tone(vec2 p, float id){
  float r=length(p-sun.xy)-sun.z, T=0., A=0.;
  float far=smoothstep(0.,1.,r/(size.y*.62));
  T=mix(.03,.20,smoothstep(.02,.5,r/size.y))*(1.-smoothstep(.45,1.1,r/size.y));
  A=1.-smoothstep(.10,.34,r/size.y);
  if(sea.w>0. && p.y>sea.x){
    float t=(p.y-sea.x)/sea.y;
    float s=.30+.22*water.y+.16*t;
    float w=.10+.42*t, x=abs(p.x-sun.x)/size.y;
    float n=texture(grain, vec2(p.x*.0032/(t+.10), id*.0713)).r;
    float g=(1.-smoothstep(w*.25,w,x));
    s*=1.-smoothstep(.30,.50,g*.75+(n-.5)*.9)*step(.001,g);
    s+=.5*(1.-smoothstep(0.,.02,t));
    T=mix(T,clamp(s,.05,.92),sea.w); A=max(A*.6,g*.9);
  }
  if(person.w>0.){
    vec2 q=(p-person.xy)/person.z, u=(q+vec2(40.,60.))/1080.;
    if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){
      float m=texture(personSoft,u).r, k=texture(personTone,u).r;
      T=max(T*(1.-smoothstep(.02,.5,m)*person.w),k*person.w);
      A=mix(A,1.-smoothstep(.34,.5,k),smoothstep(.02,.5,m));
    }
  }
  if(mount.w>0.){
    vec2 q=(p-mount.xy)/mount.z, u=q/vec2(1420.,737.);
    if(all(greaterThan(u,vec2(0.)))&&all(lessThan(u,vec2(1.)))){
      vec3 m=texture(mountSoft,u).rgb; float k=texture(mountTone,u).r;
      T=max(T*(1.-smoothstep(.02,.5,m.g)*mount.w),k*mount.w);
      A=mix(A,smoothstep(.35,.6,m.r),smoothstep(.02,.5,m.g));
    }
  }
  T*=smoothstep(0.,90.,edge(p));
  return vec2(T,clamp(A,0.,1.));
}
void main(){
  float ph=phase; vec2 g=slope;
  vec2 v=(pos-ball.xy)/ball.z; float rr=dot(v,v);
  bool on=ball.w>0.&&rr<1.;
  if(on){
    vec2 q=vec2(dot(v,axis),dot(v,vec2(-axis.y,axis.x)));
    float z=sqrt(max(1.-rr,1e-5)), s=1.-q.x*q.x;
    ph=asin(clamp(q.y/sqrt(s),-1.,1.))*ball.z;
    vec2 d=vec2(q.x*q.y/s,1.)/z;
    g=d.x*axis+d.y*vec2(-axis.y,axis.x);
  }
  float G=length(g), q=log2(G)+.5, n=floor(q), f=smoothstep(.2,.9,q-n);
  float P=gap*exp2(n), u=mod(ph,2.*P), k=floor(u/P+.5), off=u-k*P;
  vec2 c=pos-g*off/(G*G);
  float id=floor(ph/P+.5);
  vec2 t=tone(c,id);
  t.x=mix(t.x,1.,night);
  if(on){
    vec2 e=(c-ball.xy)/ball.z; float l=dot(e,e); if(l>1.) e/=sqrt(l)*1.0001;
    float z=sqrt(max(1.-dot(e,e),0.));
    vec2 m=e/2.04+.5;
    float s=(texture(land,m).r-.5)*40., al=texture(albedo,m).r, li=texture(lights,m).r;
    float L=smoothstep(-.6,.6,s);
    float D=dot(vec3(e.x,e.y,z),day);
    float dayl=smoothstep(-.12,.55,D);
    float nt=mix(.955-.10*al,.80-.34*al,L), dt=mix(.62-.4*al,.16,L);
    float x=mix(nt,dt,dayl);
    x=mix(x,.0,smoothstep(.2,.6,li)*(1.-dayl));
    t.x=mix(t.x,x,ball.w);
    t.y=max(smoothstep(.2,.5,li)*(1.-dayl),smoothstep(-.10,.10,D)*(1.-smoothstep(.12,.42,D)));
  }
  float h=G*fine*1.15;
  vec3 w=vec3(1.+f,1.-f,1.+f)*P*t.x, at=u-vec3(0.,P,2.*P)+w*.5;
  vec3 o=clamp(at+h*.5,vec3(0.),w)-clamp(at-h*.5,vec3(0.),w);
  float cov=min((o.x+o.y+o.z)/h,1.);
  vec3 bright=paper, dark=mix(ink,warm,t.y*(1.-night));
  bright=mix(bright,glow,t.y*night);
  float disc=(1.-smoothstep(-.7*fine,.7*fine,length(pos-sun.xy)-sun.z))*(1.-smoothstep(-.7*fine,.7*fine,pos.y-sea.x)*sea.w);
  if(on) disc=0.;
  vec3 col=mix(bright,dark,cov);
  col=mix(col,glow,disc*(1.-(person.w>0.?texture(personSoft,((pos-person.xy)/person.z+vec2(40.,60.))/1080.).r:0.)));
  color=vec4(col,1.);
}`;
