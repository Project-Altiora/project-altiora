PW.photonV = `#version 300 es
precision highp float;
in vec2 p; out vec2 q; out vec3 tint; out float ok;
uniform vec3 lamp; uniform float ior; uniform vec4 field; uniform float level; uniform sampler2D waves; uniform vec2 turn; uniform vec3 abso;
const float CY = .933; const vec3 C = vec3(0., CY, 0.);
vec3 unspin(vec3 v){ return vec3(turn.x*v.x - turn.y*v.z, v.y, turn.y*v.x + turn.x*v.z); }
void main(){
  q = p*1.01; ok = 1.; tint = vec3(1.);
  vec3 ax = C - lamp; float D = length(ax); ax /= D;
  vec3 u = normalize(cross(vec3(0.,1.,0.), ax)), v = cross(ax, u);
  float s = 1./D, t = sqrt(max(1.-s*s,0.))/s;
  vec3 d = normalize(ax*t + u*q.x + v*q.y), oc = lamp - C;
  float b = dot(oc,d), c = dot(oc,oc)-1., h = b*b-c;
  if(h <= 0.){ ok = 0.; h = 0.; }
  vec3 P = lamp + d*(-b - sqrt(h)), n = P - C, r = refract(d, n, 1./ior);
  float len = -2.*dot(r,n); vec3 Q = P + r*len, m = Q - C;
  float y0 = P.y - CY - level, y1 = Q.y - CY - level, wet = 0.;
  if(y0 < 0. && y1 < 0.) wet = len;
  else if(y0*y1 < 0.){
    float k = abs(y0)/(abs(y0)+abs(y1)); wet = len*(y0 < 0. ? k : 1.-k);
    vec3 S = mix(P,Q,k); vec2 g = textureLod(waves, unspin(S).xz*.5, 3.).xy - .5;
    r = normalize(r + vec3(g.x,0.,g.y)*.045);
    vec3 sc = S - C; float bb = dot(sc,r); Q = S + r*(-bb + sqrt(max(0., bb*bb - dot(sc,sc) + 1.))); m = Q - C;
  }
  vec3 e = refract(r, -m, ior);
  if(dot(e,e) < .5){ ok = 0.; e = vec3(0.,-1.,0.); }
  tint = (1.-.04-.96*pow(1.+dot(d,n),5.))*(1.-.04-.96*pow(1.-max(dot(e,m),0.),5.))*exp(-abso*wet);
  if(e.y > -.004){ ok = 0.; e.y = -.004; }
  vec3 T = Q - e*(Q.y/e.y);
  gl_Position = vec4(clamp((T.xz - field.xy)/field.zw, -6., 6.), 0., 1.);
}`;

PW.photonF = `#version 300 es
precision highp float;
in vec2 q; in vec3 tint; in float ok; out vec4 o; uniform vec3 lamp, mask; uniform vec4 field; uniform vec2 px;
void main(){
  if(ok < .999 || dot(q,q) > 1.) discard;
  vec2 dx = dFdx(q), dy = dFdy(q); float J = abs(dx.x*dy.y - dx.y*dy.x), D = length(vec3(0.,.933,0.)-lamp), s = 1./D, t = sqrt(1.-s*s)/s;
  float om = t/pow(t*t + dot(q,q), 1.5), a = (2.*field.z/px.x)*(2.*field.w/px.y);
  o = vec4(mask*tint*min(J*om/a, 4.), 1.);
}`;

PW.roomF = PW.head + PW.common + PW.look + PW.room + `
in vec2 uv; out vec4 o;
uniform sampler2D ground, caustic; uniform vec4 field; uniform float wetlight; uniform vec4 disk; uniform vec3 diskc; uniform vec4 ballc;
vec3 stone(vec3 p, vec3 v, float t){
  float lod = clamp(abs(t - cam.y)*.16, 0., 2.5);
  vec3 g = texture(ground, p.xz*.46, lod*.6).xyz; vec3 g2 = texture(ground, p.zx*1.63 + .31, lod).xyz;
  vec2 b = (g.xy - .5)*.055 + (g2.xy - .5)*.075;
  vec3 n = normalize(vec3(-b.x, 1., -b.y));
  vec3 alb = vec3(.80,.785,.765)*(.93 + .14*g.z)*(.95+.10*g2.z);
  vec3 e = bulb(p, n)*ballShade(p) + amb*mix(1., hollow(p), .94);
  vec2 w = (p.xz - field.xy)/field.zw*.5 + .5;
  if(wetlight > 0. && w.x > 0. && w.x < 1. && w.y > 0. && w.y < 1.) e += lampc*texture(caustic, w).rgb*wetlight*(.9+.2*g2.z);
  vec3 col = alb*e;
  vec3 r = reflect(v, normalize(vec3(-b.x*.5,1.,-b.y*.5))); float F = .025 + .55*schlick(dot(-v,n));
  vec3 oc = p - C; float bb = -dot(oc, r); vec3 near = oc + r*max(bb,0.); float dist = length(near), rough = .10 + .22*max(bb,0.);
  float hit = smoothstep(1.+rough, 1.-rough, dist);
  vec3 q = p + r*30.; vec3 wl = wallLite(vec3(p.x, clamp(r.y/-r.z*(p.z+room.y),.0,9.), -room.y));
  col = mix(col, mix(wl, ballc.rgb, hit), F*ballc.a);
  return col;
}
void main(){
  vec2 px = gl_FragCoord.xy; vec3 K = vec3(0., cam), d = normalize(look(px));
  float edge = place.y - place.w*cam.x/(cam.y+room.x), f = place.z*.012;
  float t = d.y < -1e-4 ? -K.y/d.y : 1e4; vec3 p = K + d*t;
  vec3 col;
  if(px.y < edge + f){ if(p.z < -room.x + .02 || t > 9e3){ t = (cam.y + room.x - .02)/-d.z; p = K + d*t; p.y = 0.; } col = stone(p, d, t); }
  float up = smoothstep(edge - f, edge + f, px.y);
  if(up > 0.){ vec3 w = K + d*((-room.y - K.z)/d.z); vec3 wc = wallLite(w); float gg = textureLod(ground, w.xy*.045, 1.).z; wc *= .97 + .06*gg; col = mix(col, wc, up); }
  float lip = exp(-sq((px.y - edge + f*.2)/(f*.8)));
  vec3 lp = vec3((px.x - place.x)/place.w*(cam.y+room.x), 0., -room.x);
  col += lip*bulb(lp, normalize(vec3(0.,.8,.6)))*.55;
  float dr = length(px - disk.xy); col = mix(col, diskc, disk.w*(1.-smoothstep(disk.z-1.1, disk.z+.4, dr)));
  o = vec4(dither(tone(col*vig(px)), px), 1.);
}`;

PW.glassF = PW.head + PW.common + PW.look + PW.room + `
in vec2 uv; out vec4 o;
uniform sampler2D waves; uniform float level, ior, calm, clearing; uniform vec3 abso, deepa, deepb; uniform float sun, choppy;
vec3 outside(vec3 q, vec3 d){
  float b = dot(lamp - q, d); vec3 c = q + d*b - lamp; float r = length(c);
  vec3 col = around(q, d);
  if(b > 0.) col = mix(lampc*sun, col, smoothstep(lampr*.93, lampr*1.07, r));
  return col;
}
float fres(float c, float a, float b){ float s = a/b*sqrt(max(0.,1.-c*c)); if(s >= 1.) return 1.; float k = sqrt(1.-s*s), u = (a*c-b*k)/(a*c+b*k), v = (a*k-b*c)/(a*k+b*c); return .5*(u*u+v*v); }
vec3 swell(vec2 p, float lod){
  vec3 a = textureLod(waves, p*.42, lod).xyz - .5, b = textureLod(waves, p.yx*vec2(-1.07,1.07) + .37, lod + .6).xyz - .5;
  return vec3((a.xy + b.xy*.7)*1.1, a.z + b.z*.45)*calm;
}
vec3 dawn(vec3 E, vec3 e, float el, float blur){
  float z0 = E.z - lamp.z, x = E.x + clamp(e.x/max(-e.z,.12), -4., 4.)*z0 - lamp.x;
  vec3 sky = tableLite(vec3(lamp.x + x*1.5, 0., lamp.z - .35 + (el+.10)*6.5))*.8 + ambw*.30;
  float g = exp(-sq(x/(.13+blur*.6)) - sq((el-.05)/(.07+blur*.35)));
  return sky + lampc*sun*.6*g/(1.+blur*7.);
}
float through(vec3 q, vec3 r){ vec3 s = q - C; float b = dot(s,r); return -b + sqrt(max(0., b*b - dot(s,s) + 1.)); }
const vec4 SEED[6] = vec4[6](vec4(-.42,.46,.30,.020), vec4(.30,.62,.22,.013), vec4(.52,.30,-.28,.024), vec4(-.12,.70,-.30,.016), vec4(-.58,.22,-.10,.011), vec4(.10,.36,.62,.009));
vec3 seeds(vec3 P, vec3 r, float len, vec3 col){
  for(int i=0;i<6;i++){
    vec3 s = C + spin(SEED[i].xyz); float a = SEED[i].w, b = dot(s-P, r); vec3 c = P + r*b - s; float k = length(c)/a;
    if(b > 0. && b < len && k < 1.){ float e = smoothstep(.55,.98,k)*smoothstep(1.,.96,k); col = mix(col, col*.25, e*.85); vec3 h = c/a; col += lampc*.10*smoothstep(.25,.0,length(h.xy - vec2(.0,-.55))); }
  }
  return col;
}
vec3 body(float wet, float depth, vec3 at){
  float sun = exp(-dot(at.xz - C.xz - vec2(0.,-.4), at.xz - C.xz - vec2(0.,-.4))*1.1);
  return mix(deepb, deepa, exp(-depth*3.1)) * (.55 + 1.1*sun*exp(-depth*2.2));
}
vec3 glass(vec3 K, vec3 d, float t0){
  vec3 P = K + d*t0, n = P - C; float c0 = -dot(d,n), F = fres(c0, 1., ior);
  vec3 refl = around(P, reflect(d,n)), r = refract(d, n, 1./ior), col;
  float len = -2.*dot(r,n);
  float rim = smoothstep(.12,.55,c0); vec3 po = unspin(P - C); float top = CY + level, y0 = P.y - top - (textureLod(waves, po.xz*.42, 1.).z-.5)*.05*calm*rim;
  if(y0 > 0.){
    float ts = r.y < -1e-3 ? (P.y - top)/-r.y : 1e3;
    if(ts < 8.){ vec3 S0 = P + r*ts; float hh = (textureLod(waves, unspin(S0-C).xz*.42, 1.).z-.5)*.05*calm*rim; ts = (P.y - top - hh)/-r.y; }
    if(ts < len){
      vec3 S = P + r*max(ts,0.); float graze = max(-r.y, .03); float lod = clamp(log2(512.*.42*(1.4/place.z)/sqrt(graze))-.35, 0., 5.);
      vec3 g = swell(unspin(S-C).xz, lod); vec2 gw = vec2(g.x*turn.x + g.y*turn.y, -g.x*turn.y + g.y*turn.x);
      vec3 w = normalize(vec3(-gw.x, choppy, -gw.y));
      vec3 rr = reflect(r, w); float el = abs(rr.y) + .004; rr = normalize(vec3(rr.x, el, rr.z));
      float cw = max(-dot(r,w), 0.), Fw = .025 + .975*pow(1.-cw, 5.);
      vec3 E = S + rr*through(S, rr), m = E - C, ex = refract(rr, -m, ior);
      if(dot(ex,ex) < .5) ex = rr;
      vec3 sky = dawn(E, normalize(ex), el, lod*.035);
      col = mix(body(0., .05 + max(0.,-g.z)*.25, S)*(1.+1.6*max(g.z,0.)), sky, Fw);
    } else {
      vec3 Q = P + r*len, m = Q - C, e = refract(r, -m, ior);
      float F1 = fres(dot(r,m), ior, 1.);
      col = dot(e,e) < .5 ? around(Q, reflect(r,-m))*.6 : outside(Q, e)*(1.-F1) + ambw*.1*F1;
      col = seeds(P, r, len, col);
    }
  } else {
    float ts = r.y > 1e-3 ? (top - P.y)/r.y : 1e3, wet = min(ts, len); vec3 Q = P + r*wet;
    if(ts < len){ vec3 g = swell(unspin(Q-C).xz, 1.); vec3 w = normalize(vec3(g.x, -1.7, g.y)); r = reflect(r, w); r.y = min(r.y, -.01); r = normalize(r); float te = through(Q, r); Q += r*te; wet += te; }
    vec3 m = Q - C, e = refract(r, -m, ior);
    vec3 back = dot(e,e) < .5 ? around(Q, reflect(r,-m))*.4 : outside(Q, e);
    float depth = top - P.y; vec3 T = exp(-abso*wet);
    col = back*T + body(wet, depth, P + r*wet*.4)*(1.-exp(-wet*1.9));
    float men = exp(-sq(y0/.010)); col += men*(lampc*.018 + ambw*.25);
  }
  return mix(col, refl, F*clearing);
}
void main(){
  vec2 px = gl_FragCoord.xy; vec3 K = vec3(0., cam), d = normalize(look(px)), oc = K - C;
  float b = dot(oc,d), h = b*b - dot(oc,oc) + 1.;
  float cov = clamp(h*place.z*.5 + .5, 0., 1.);
  if(cov <= 0.) discard;
  float t0 = -b - sqrt(max(h, 0.));
  if(K.y + d.y*t0 < 0.) discard;
  o = vec4(dither(tone(glass(K, d, t0)*vig(px)), px)*cov, cov);
}`;
