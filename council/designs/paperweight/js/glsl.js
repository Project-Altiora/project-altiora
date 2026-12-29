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
uniform vec2 size;
uniform vec4 place;
uniform vec2 cam;
uniform vec3 lamp;
uniform vec3 lampc;
uniform float lampr;
uniform vec3 amb, ambw;
uniform vec2 room;
uniform float expo;
uniform vec2 turn;
uniform float night;
uniform vec3 seac;
uniform float soft;
vec3 spin(vec3 v){ return vec3(turn.x*v.x + turn.y*v.z, v.y, -turn.y*v.x + turn.x*v.z); }
vec3 unspin(vec3 v){ return vec3(turn.x*v.x - turn.y*v.z, v.y, turn.y*v.x + turn.x*v.z); }
vec2 disc(vec3 w){ float s = length(w.xz); float t = atan(s, w.y)/TMAX; return .5 + .5*t*(s > 1e-5 ? w.xz/s : vec2(1.,0.)); }
vec3 bulb(vec3 p, vec3 n){ vec3 l = lamp - p; float d2 = dot(l,l) + soft; return lampc * max(dot(n,l),0.) / (d2*sqrt(d2)); }
float sq(float a){ return a*a; }
float schlick(float c){ float a = 1.-clamp(c,0.,1.), b = a*a; return b*b*a; }
vec3 tone(vec3 c){
  c *= expo;
  float l = dot(c, vec3(.2126,.7152,.0722));
  vec3 a = c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);
  float m = l*(2.51*l+.03)/(l*(2.43*l+.59)+.14);
  vec3 b = c * (m/max(l,1e-5));
  c = mix(min(b, vec3(1.)), a, .70);
  return pow(clamp(c,0.,1.), vec3(1./2.2));
}
float hash(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
vec3 dither(vec3 c, vec2 px){ return c + (hash(px) + hash(px.yx + 17.) - 1.)/255.; }
float vig(vec2 px){ vec2 q = (px - place.xy)/max(size.x,size.y); return 1. - .55*dot(q,q); }
`;

PW.look = `
vec3 look(vec2 px){ return vec3((px - place.xy)/place.w, -1.); }
`;

PW.project = `
vec4 project(vec3 p){
  vec3 v = p - vec3(0., cam);
  float d = -v.z;
  vec2 c = (2.*place.xy/size - 1.)*d + 2.*place.w/size*v.xy;
  return vec4(c, (d*42. - 160.)/38., d);
}
`;

PW.quad = `#version 300 es
in vec2 p; out vec2 uv; uniform float deep; void main(){ uv = p*.5+.5; gl_Position = vec4(p, deep, 1.); }`;

PW.room = `
uniform float hard;
float ballShade(vec3 p){
  vec3 a = lamp - p, b = C - p; float la = length(a), lb = length(b);
  if(la < lb*.75) return 1.;
  float ang = acos(clamp(dot(a,b)/(la*lb),-1.,1.)), rb = asin(min(1./lb,1.)), rl = lampr*hard/la;
  return smoothstep(rb-rl, rb+rl, ang);
}
float hollow(vec3 p){ vec3 b = C - p; float d = dot(b,b); return 1. - .86*b.y/(d*sqrt(d)); }
vec3 tableLite(vec3 p){ return (bulb(p, vec3(0.,1.,0.))*ballShade(p)*(1.-night) + amb*mix(1.,hollow(p),.9))*vec3(.80,.785,.765); }
vec3 wallLite(vec3 p){ float k = clamp(p.y/7.,0.,1.); return (bulb(p, vec3(0.,0.,1.))*(1.-night) + ambw*mix(1.12,.52,k))*vec3(.78,.775,.77); }
vec3 around(vec3 q, vec3 d){
  if(d.y < -.012){ vec3 p = q - d*(q.y/d.y); if(p.z > -room.x && dot(p,p) < 900.) return tableLite(p); }
  if(d.z < -.02){ vec3 p = q + d*((-room.y - q.z)/d.z); if(p.y < 16.) return wallLite(p); }
  vec3 back = ambw*mix(.10,.30,smoothstep(-.1,.7,d.y));
  float win = smoothstep(0.,.05, .20 - abs(d.x/max(d.z,.05)+1.15))*smoothstep(0.,.05,.62 - abs(d.y/max(d.z,.05)-1.0))*step(.05,d.z);
  return back + ambw*win*3.2;
}
`;
