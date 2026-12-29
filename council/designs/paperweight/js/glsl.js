const PW = {};

PW.head = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
`;

PW.common = `
const float PI = 3.14159265;
const float CY = .933;
const vec3 C = vec3(0., CY, 0.);
const float TMAX = 2.8274334;
uniform vec2 size, cam, room, turn;
uniform vec4 place;
uniform vec3 eye, lamp, lampc, amb, ambw, tablec, wallc, core, corec, seac;
uniform float lampr, soft, expo, flip, wash, pull, hard;
vec3 spin(vec3 v){ return vec3(turn.x*v.x + turn.y*v.z, v.y, -turn.y*v.x + turn.x*v.z); }
vec3 unspin(vec3 v){ return vec3(turn.x*v.x - turn.y*v.z, v.y, turn.y*v.x + turn.x*v.z); }
vec2 disc(vec3 w){ float s = length(w.xz); float t = atan(s, w.y)/TMAX; return .5 + .5*t*(s > 1e-5 ? w.xz/s : vec2(1.,0.)); }
uniform mat3 globe;
vec2 chart(vec3 w){ return disc(globe*w); }
float sq(float a){ return a*a; }
float schlick(float c){ float a = 1.-clamp(c,0.,1.), b = a*a; return b*b*a; }
vec3 bulb(vec3 p, vec3 n){ vec3 l = lamp - p; float d2 = dot(l,l) + soft; return lampc*max(dot(n,l),0.)/(d2*sqrt(d2)); }
vec3 ember(vec3 p, vec3 n){ vec3 l = core - p; float d2 = dot(l,l); return corec*max(dot(n,l),0.)/sqrt(d2)/(d2+1.1)*(1.+.055*d2); }
float hash(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
float ggx(float nh, float a){ float a2 = a*a, k = nh*nh*(a2-1.)+1.; return a2/(PI*k*k); }
`;

PW.pixel = `
uniform vec2 grain;
vec3 look(vec2 px){ return vec3((px - place.xy)/place.w*vec2(1.,flip), -1.); }
vec3 tone(vec3 c){
  c = max(c,0.)*expo;
  float l = dot(c, vec3(.2126,.7152,.0722));
  vec3 a = c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  float m = l*(2.51*l+.03)/(l*(2.43*l+.59)+.14);
  vec3 b = c*(m/max(l,1e-5));
  c = mix(min(b, vec3(1.)), a, .70);
  return pow(clamp(c,0.,1.), vec3(1./2.2));
}
vec4 done(vec3 c, float a){
  vec2 px = gl_FragCoord.xy*grain;
  if(flip < 0.) return vec4(max(c,0.)*a, a);
  vec2 q = (px - size*vec2(.5,.45))/max(size.x,size.y);
  c = tone(c*(1. - .5*dot(q,q))) + (hash(px) + hash(px.yx + 17.) - 1.)/255.;
  return vec4(c*a, a);
}
`;

PW.project = `
vec4 project(vec3 p){
  vec3 v = vec3(p.x, p.y*flip - cam.x, p.z - cam.y);
  float d = -v.z;
  vec2 c = (2.*place.xy/size - 1.)*d + 2.*place.w/size*v.xy;
  return vec4(c, (d*42. - 160.)/38., d);
}
`;

PW.quad = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p, .9999, 1.); }`;

PW.room = `
float ballShade(vec3 p){
  vec3 a = lamp - p, b = C - p; float la = length(a), lb = length(b);
  if(la < lb*.7) return 1.;
  float ang = acos(clamp(dot(a,b)/(la*lb),-1.,1.)), rb = asin(min(.985/lb,1.)), rl = lampr*hard/la;
  return smoothstep(rb-rl, rb+rl, ang);
}
float hollow(vec3 p){ vec3 b = C - p; float d = dot(b,b); return 1. - .90*max(b.y,0.)/(d*sqrt(d)); }
vec3 tableLite(vec3 p){ return (bulb(p, vec3(0.,1.,0.))*ballShade(p) + ember(p, vec3(0.,1.,0.))*seac*.5 + amb*mix(1.,hollow(p),.9))*tablec; }
vec3 wallLight(vec3 p){ vec3 l = vec3(lamp.xy, mix(lamp.z, -room.y, pull)) - p; float d2 = dot(l,l) + soft; return lampc*max(l.z,0.)/(d2*sqrt(d2))*wash; }
vec3 wallLite(vec3 p){ float k = clamp(p.y/7.,0.,1.); return (wallLight(p) + ember(p, vec3(0.,0.,1.))*seac*.5 + ambw*mix(1.10,.66,k))*wallc; }
vec3 around(vec3 q, vec3 d){
  float low = smoothstep(.015, -.045, d.y), far = smoothstep(-.02, -.30, d.z);
  vec3 col = ambw*wallc*mix(.42, .70, smoothstep(-.1,.8,d.y));
  if(far > 0. && low < 1.) col = mix(col, wallLite(q + d*((-room.y - q.z)/min(d.z,-.05))), far);
  if(low > 0.){ vec3 p = q - d*(q.y/min(d.y,-.02)); col = mix(col, tableLite(p), low); }
  return col;
}
vec3 skylight(vec3 q, vec3 n){
  vec3 low = (amb + lampc*.45*max(lamp.y,0.)/pow(dot(lamp,lamp)+1.,1.5))*tablec*mix(.25,1.,smoothstep(.0,1.3,q.y));
  return mix(low, mix(ambw,amb,.35), n.y*.5+.5) + ember(vec3(0.), vec3(0.,1.,0.))*seac*.06*(.7-.3*n.y);
}
`;

PW.shadow = `
uniform sampler2DShadow shade; uniform mat4 sunm; uniform float shaded;
const vec2 KN[8] = vec2[8](vec2(-.7071,.7071),vec2(-.0,-.875),vec2(.5303,.5303),vec2(-.625,-.0),vec2(.3536,-.3536),vec2(-.0,.375),vec2(-.1768,-.1768),vec2(.125,.0));
float shadow(vec3 p, vec2 px, float bias){
  vec4 h = sunm*vec4(p,1.); vec3 s = h.xyz/h.w*.5+.5;
  if(h.w <= 0. || any(lessThan(s.xy, vec2(.004))) || any(greaterThan(s.xy, vec2(.996)))) return 1.;
  float db = length(C - lamp), dr = length(p - lamp), rad = clamp(lampr*max(dr-db,0.)/max(db,.1)/dr*1.6 + .0016, .0016, .06);
  float a = hash(px)*6.2832; mat2 m = mat2(cos(a),sin(a),-sin(a),cos(a));
  float t = 0.; for(int i=0;i<8;i++) t += texture(shade, vec3(s.xy + m*KN[i]*rad, s.z - bias));
  return t*.125;
}
`;

PW.water = `
uniform vec3 abso, deepa, deepb; uniform float level, deepk, ior;
vec3 body(float depth, vec3 at){
  vec2 k = at.xz - lamp.xz/max(length(lamp.xz),.2)*.42; depth = max(depth,0.);
  return mix(deepb, deepa, exp(-depth*3.1))*(.45 + 1.25*exp(-dot(k,k)*1.1 - depth*2.))*deepk;
}
float fres(float c, float a, float b){ float s = a/b*sqrt(max(0.,1.-c*c)); if(s >= 1.) return 1.; float k = sqrt(1.-s*s), u = (a*c-b*k)/(a*c+b*k), v = (a*k-b*c)/(a*k+b*c); return .5*(u*u+v*v); }
`;

PW.fold = `
uniform sampler2D coral; uniform vec3 mixc; uniform float amp, even; uniform vec4 poke;
float fold(float h){ return smoothstep(.05,.8,h); }
float dent(vec3 w){ vec3 d = w - poke.xyz; return poke.w*exp(-dot(d,d)*11.); }
float reefR(vec3 w){ float v = fold(dot(textureLod(coral, disc(w), even).rgb, mixc)), z = dent(w); return 1. - .085*amp*(1.-v)*(1.-.62*z) - .090*z; }
`;

PW.reef = `
uniform sampler2D septa; uniform float detail;
struct Reef { float v, sh, s, lab; vec3 n; };
Reef reef(vec3 W, vec3 l){
  Reef R; vec2 u = disc(W); float e = 1.2/640., e2 = 1./1024.; vec3 c = texture(coral,u).rgb;
  float h = dot(c,mixc), s = texture(septa,u).r; R.v = fold(h); R.lab = smoothstep(.40,.60,c.b); R.s = mix(.5, s, detail); R.n = W; R.sh = 1.;
  if(amp < .004) return R;
  float hx = dot(texture(coral,u+vec2(e,0.)).rgb - texture(coral,u-vec2(e,0.)).rgb, mixc), hy = dot(texture(coral,u+vec2(0.,e)).rgb - texture(coral,u-vec2(0.,e)).rgb, mixc);
  float t = clamp((h-.05)/.75,0.,1.), z = dent(W), soft_ = 1. - .62*z; vec2 g = vec2(hx,hy)/(2.*e)*8.*t*(1.-t)*.085*amp*soft_;
  if(detail > 0.) g += vec2(texture(septa,u+vec2(e2,0.)).r - s, texture(septa,u+vec2(0.,e2)).r - s)/e2*.0021*detail*amp*(.45+.55*R.v)*(1.-.7*z);
  vec2 p = u*2.-1.; float rho = length(p), th = rho*TMAX; vec2 dr = p/max(rho,1e-5), pr = vec2(-dr.y,dr.x); float j = th/max(sin(th),.02);
  vec3 et = vec3(dr.x*cos(th), -sin(th), dr.y*cos(th)), ep = vec3(pr.x,0.,pr.y);
  R.n = normalize(W - (et*dot(g,dr) + ep*dot(g,pr)*j)*.5/TMAX - 1.98*z*(W - poke.xyz));
  vec2 way = (dr*dot(l,et) + pr*dot(l,ep)*j)*.5/TMAX; float up = max(dot(l,W),0.), hi = R.v*.085, o = 0.;
  for(int i=1;i<5;i++){ float k = .021*float(i)*(1.+.22*float(i)); float v = fold(dot(textureLod(coral,u+way*k,0.).rgb,mixc))*.085; o = max(o, (v - hi - k*up)/(.020+k*.22)); }
  R.sh = 1. - clamp(o*amp*soft_,0.,1.);
  return R;
}
vec3 flesh(Reef R, vec3 W, vec3 q, vec3 V, vec3 l, vec3 E, float life){
  vec3 n = spin(R.n), w = spin(W); float nl = dot(n,l), gl = dot(w,l), v = R.v;
  vec3 wrap = vec3(.52,.20,.13), dif = clamp((nl+wrap)/(1.+wrap),0.,1.); dif *= sqrt(dif)*mix(vec3(1.), vec3(R.sh), vec3(.62,.92,1.))*smoothstep(-.42,.20,gl);
  vec3 alb = mix(vec3(.012,.150,.165), vec3(.56,.17,.135), smoothstep(.03,.36,v)); alb = mix(alb, vec3(.97,.60,.46), smoothstep(.36,.98,v)); alb *= .82 + .36*R.s; alb = mix(alb, vec3(1.,.74,.62)*(.72+.28*v), .55*dent(W));
  float ao = mix(.30,1.,v);
  vec3 col = alb*(E*dif*1.15 + skylight(q,n)*ao*ao*.86);
  float thin = smoothstep(-.80,.05,gl)*(1.-smoothstep(.05,.75,gl));
  col += E*vec3(1.,.25,.10)*thin*v*v*(.36+.24*R.s)*.80;
  col += vec3(.01,.22,.23)*sq(1.-v)*(.022*E*smoothstep(-.6,.6,gl) + skylight(q,w)*.50)*(.6+.8*R.s);
  vec3 h = normalize(l+V); float F = .035+.965*schlick(dot(n,V));
  col += E*max(nl,0.)*R.sh*ggx(max(dot(n,h),0.),.17)*.085*life;
  return col + around(q, reflect(-V,n))*F*mix(.12,.75,v)*(1.-.4*smoothstep(.3,-.6,w.y))*life;
}
`;
