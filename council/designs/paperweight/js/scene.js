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

PW.roomF = PW.head + PW.common + PW.pixel + PW.room + PW.shadow + `
in vec2 uv; out vec4 o;
uniform sampler2D ground, caustic, mirror, land, waves; uniform vec4 field; uniform float wetlight, solid, gloss, lampon; uniform vec3 bounce;
vec3 lantern(vec3 p, vec3 n){
  vec3 oc = core - C, v = p - core; float D = length(v); vec3 d = v/D; float b = dot(oc,d); vec3 q = unspin(oc + d*(-b + sqrt(max(b*b - dot(oc,oc) + 1., 0.)))); vec2 u = chart(q);
  float sea = 1. - smoothstep(.470, .530, textureLod(land, u, 0.).r);
  float a = textureLod(waves, u*4.3, 1.).z, c = textureLod(waves, u.yx*5.9 + .31, 1.).z, web = sq(sq(1. - min(abs(a-c)*3.2, 1.)))*smoothstep(5.,1.5,D);
  return corec*seac*(sea*(.62 + .60*web) + .035)*max(-dot(n,d),0.)/(D*D+1.1)*(1.+.055*D*D);
}
vec3 stone(vec3 p, vec3 v, float t, vec2 px){
  float lod = clamp(abs(t - cam.y)*.16, 0., 2.5);
  vec3 g = texture(ground, p.xz*.46, lod*.6).xyz, g2 = texture(ground, p.zx*1.63 + .31, lod).xyz;
  vec2 b = (g.xy - .5)*.05 + (g2.xy - .5)*.06;
  vec3 n = normalize(vec3(-b.x, 1., -b.y)), alb = tablec*(.90 + .20*g.z)*(.95 + .10*g2.z);
  float sh = shaded < 1. ? ballShade(p) : 1.; if(shaded > 0.) sh = mix(sh, shadow(p, px, .002), shaded);
  float hol = hollow(p);
  vec3 e = bulb(p, n)*sh + amb*mix(1., hol, .95) + bounce*(1.-hol)*smoothstep(1.25,.7,1.-hol);
  vec2 w = (p.xz - field.xy)/field.zw*.5 + .5;
  if(wetlight > 0. && w.x > 0. && w.x < 1. && w.y > 0. && w.y < 1.) e += lampc*texture(caustic, w).rgb*wetlight*(.88 + .24*g2.z);
  if(corec.x > 0.) e += lantern(p, vec3(0.,1.,0.))*step(.36,length(p.xz));
  vec3 col = alb*e;
  vec3 r = reflect(v, normalize(vec3(-b.x*.45, 1., -b.y*.45))); float F = (.025 + .82*schlick(dot(-v,n)))*gloss;
  vec3 wl = wallLite(vec3(p.x, clamp(r.y/max(-r.z,.05)*(p.z+room.y), 0., 9.), -room.y));
  vec3 oc = p - C; float bb = max(-dot(oc, r), 0.), near = length(oc + r*bb);
  if(near < 1.75 && p.z > -3.){
    float k = clamp(log2(1. + bb*.045*place.z/grain.x), 0., 4.); vec2 s = b*vec2(.05,.16)*min(bb,2.); float a = hash(px)*6.2832; vec2 j = vec2(cos(a),sin(a))*exp2(k)*.55*3./size; j *= vec2(1.,1.5);
    vec2 c = px/size + s; vec4 m = .25*(textureLod(mirror, c+j, k) + textureLod(mirror, c-j, k) + textureLod(mirror, c+vec2(-j.y,j.x), k) + textureLod(mirror, c+vec2(j.y,-j.x), k));
    wl = wl*(1.-m.a) + m.rgb;
  }
  col = mix(col, wl, F);
  vec3 l = lamp - p; float d2 = dot(l,l); l /= sqrt(d2); vec3 h = normalize(l - v);
  if(l.y > 0.) col += lampc/d2*sh*ggx(max(dot(n,h),0.), .16)*(.03+.8*schlick(dot(h,l)))*.12*gloss;
  return col;
}
void main(){
  vec2 px = gl_FragCoord.xy; vec3 K = eye, d = normalize(look(px));
  vec3 oc = K - C; float hb = dot(oc,d); if(solid > .5 && hb*hb - dot(oc,oc) + .80 > 0. && (solid < 1.5 || px.y < place.y - place.w*(cam.x-CY)/cam.y)){ o = vec4(0.,0.,0.,1.); return; }
  float edge = place.y - place.w*cam.x/(cam.y+room.x), f = place.z*.008;
  float t = d.y < -1e-4 ? -K.y/d.y : 1e4; vec3 p = K + d*t, col = vec3(0.);
  if(px.y < edge + f){ if(p.z < -room.x + .02 || t > 9e3){ t = (cam.y + room.x - .02)/-d.z; p = K + d*t; p.y = 0.; } col = stone(p, d, t, px); }
  float up = smoothstep(edge - f, edge + f, px.y); vec3 toL = lamp - K; float along = dot(toL, d), off = length(toL - d*along);
  if(up > 0.){
    vec3 w = K + d*((-room.y - K.z)/d.z); vec3 wc = wallLite(w); if(corec.x > 0.) wc += (lantern(w, vec3(0.,0.,1.)) - ember(w, vec3(0.,0.,1.))*seac*.5)*wallc;
    vec3 gg = textureLod(ground, w.xy*.11, 0.).xyz; float graze = 1. + (dot(gg.xy - .5, normalize(lamp.xy - w.xy + 1e-3)))*.16*min(wash,1.); col = mix(col, wc*(.96 + .08*gg.z)*graze, up);
  }
  float lip = exp(-sq((px.y - edge + f*.4)/f)); vec3 lp = vec3((px.x - place.x)/place.w*(cam.y+room.x), 0., -room.x);
  col += lip*(bulb(lp, normalize(vec3(0.,.8,.6)))*.35 + ambw*.05);
  float dk = (1. - smoothstep(lampr*.94, lampr*1.06, off))*lampon*(lamp.z < -room.x ? up : 1.);
  vec3 hue = lampc/max(lampc.x,1e-4); col += hue*lampon*(lamp.z < -room.x ? up : 1.)*(.16*exp(-max(off/lampr-1.,0.)*1.5) + .05*exp(-max(off/lampr-1.,0.)*.42));
  col = mix(col, mix(hue*7., hue*hue*2.6, smoothstep(.55,1.,off/lampr)), dk);
  o = done(col, 1.);
}`;

PW.glassF = PW.head + PW.common + PW.pixel + PW.room + PW.water + `
in vec2 uv; out vec4 o;
uniform sampler2D waves, cloud; uniform float calm, skin, sun, choppy, cloudy;
vec4 outside(vec3 q, vec3 d){
  float b = dot(lamp - q, d); vec3 c = q + d*b - lamp; float r = length(c);
  vec3 col = around(q, d);
  if(b > 0.) col = mix(lampc*sun, col, smoothstep(lampr*.93, lampr*1.07, r));
  return vec4(col, b > 0. ? r : 9.);
}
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
const vec4 SEED[5] = vec4[5](vec4(-.42,.46,.30,.018), vec4(.30,.62,.22,.012), vec4(.52,.30,-.28,.020), vec4(-.12,.70,-.30,.014), vec4(-.58,.22,-.10,.010));
vec3 seeds(vec3 P, vec3 r, float len, vec3 col){
  for(int i=0;i<5;i++){
    vec3 s = C + spin(SEED[i].xyz); float a = SEED[i].w, b = dot(s-P, r); vec3 c = P + r*b - s; float k = length(c)/a;
    if(b > 0. && b < len && k < 1.){ float e = smoothstep(.55,.98,k)*smoothstep(1.,.96,k); col = mix(col, col*.3, e*.8); col += lampc*.08*smoothstep(.25,.0,length(c.xy/a + vec2(0.,.55))); }
  }
  return col;
}
vec3 glass(vec3 K, vec3 d, float t0, vec2 px){
  vec3 P = K + d*t0, n = P - C; float c0 = -dot(d,n), F = fres(c0, 1., ior);
  vec3 refl = around(P, reflect(d,n)), r = refract(d, n, 1./ior), col;
  float len = -2.*dot(r,n), rim = smoothstep(.10,.55,c0), top = CY + level; vec3 po = unspin(P - C);
  float y0 = P.y - top - (textureLod(waves, po.xz*.42, 1.).z-.5)*.05*calm*rim;
  if(y0 > 0.){
    float ts = r.y < -1e-3 ? (P.y - top)/-r.y : 1e3;
    if(ts < 8.){ vec3 S0 = P + r*ts; float hh = (textureLod(waves, unspin(S0-C).xz*.42, 1.).z-.5)*.05*calm*rim; ts = (P.y - top - hh)/-r.y; }
    vec3 rimc = mix(body(.05,P)*1.3, ambw*.34*wallc + lampc*.012, smoothstep(-.02,.42,y0));
    if(ts < len){
      vec3 S = P + r*max(ts,0.); float graze = max(-r.y, .03), lod = clamp(log2(512.*.42*(1.4/place.z*grain.x)/sqrt(graze))-.35, 0., 5.);
      vec3 g = swell(unspin(S-C).xz, lod); vec2 gw = vec2(g.x*turn.x + g.y*turn.y, -g.x*turn.y + g.y*turn.x);
      vec3 w = normalize(vec3(-gw.x, choppy, -gw.y)), rr = reflect(r, w); float el = abs(rr.y) + .004; rr = normalize(vec3(rr.x, el, rr.z));
      float cw = max(-dot(r,w), 0.), Fw = .025 + .975*pow(1.-cw, 5.);
      vec3 E = S + rr*through(S, rr), m = E - C, ex = refract(rr, -m, ior); if(dot(ex,ex) < .5) ex = rr;
      col = mix(body(.05 + max(0.,-g.z)*.25, S)*(1.+1.6*max(g.z,0.)), dawn(E, normalize(ex), el, lod*.035), Fw);
      col += exp(-sq(ts/.030))*(lampc*.010 + ambw*.20);
    } else {
      vec3 Q = P + r*len, m = Q - C, e = refract(r, -m, ior); float F1 = fres(dot(r,m), ior, 1.);
      vec4 sky = dot(e,e) < .5 ? vec4(around(Q, reflect(r,-m))*.6, 9.) : outside(Q, e);
      col = sky.rgb*(1.-F1) + ambw*.1*F1;
      vec3 qo = unspin(m); float el = clamp((Q.y - top)/.86, .004, .996); vec2 cu = vec2(atan(qo.z,qo.x)/6.2831853, el*.5);
      float cd = textureLod(cloud, cu, 0.).r*cloudy, cl = textureLod(cloud, cu + vec2(0.,.5), 0.).r;
      vec3 veil = ambw*.42 + lampc*(cl*(.045 + .26*exp(-sky.a*1.15)) + .010);
      col = mix(col, veil, cd*.86);
      col = seeds(P, r, len, col);
    }
    col = mix(rimc, col, smoothstep(.06,.40,c0));
  } else {
    float ts = r.y > 1e-3 ? (top - P.y)/r.y : 1e3, wet = min(ts, len); vec3 Q = P + r*wet;
    if(ts < len){ vec3 g = swell(unspin(Q-C).xz, 1.); vec3 w = normalize(vec3(g.x, -1.7, g.y)); r = reflect(r, w); r.y = min(r.y, -.01); r = normalize(r); float te = through(Q, r); Q += r*te; wet += te; }
    vec3 m = Q - C, e = refract(r, -m, ior); if(dot(e,e) < .5) e = r; float lb = dot(lamp - Q, e), lr = lb > 0. ? length(Q + e*lb - lamp) : 9.;
    vec3 back = mix(tableLite(vec3(m.x*3., 0., -5.)), wallLite(vec3(m.x*3., 1.4, -room.y)), smoothstep(-.42, .42, e.y));
    vec3 lamplit = lampc*(mix(5., .0, smoothstep(lampr*.7, lampr*1.25, lr)) + .15*exp(-lr*3.2) + .012*exp(-lr*.9))*exp(-abso*wet*.42);
    float sinkd = mix(.05, 1.12, exp(y0*1.9)); back *= sinkd; lamplit *= mix(sinkd, 1., .5);
    float ang = atan(P.x - lamp.x*.2, .35 - y0), shaft = textureLod(waves, vec2(ang*.42, .21), 2.).z;
    col = back*exp(-abso*wet) + lamplit + body(-y0, P + r*wet*.4)*(1.-exp(-wet*1.9))*(1. + (shaft-.5)*2.4*exp(y0*.9)*smoothstep(0.,-.12,y0))*mix(.38,1.08,sinkd);
    col += exp(-sq(y0/.012))*(lampc*.016 + ambw*.30);
  }
  return mix(col, refl, F*skin);
}
void main(){
  vec2 px = gl_FragCoord.xy*grain; vec3 K = eye, d = normalize(look(px)), oc = K - C;
  float b = dot(oc,d), h = b*b - dot(oc,oc) + 1., cov = clamp(h*place.z/grain.x*.5 + .5, 0., 1.);
  if(cov <= 0.) discard;
  float t0 = -b - sqrt(max(h, 0.)); if(K.y*flip > 0. && K.y > 0. && K.y + d.y*t0 < 0.) discard;
  o = done(glass(K, d, t0, px), cov*smoothstep(0.,.25,skin));
}`;

PW.radius = {
  A: PW.fold + `uniform float grow, skin; uniform float ior;
float radius(vec3 w, float c, float t){ return reefR(w); }
vec3 bend(vec3 p, float n){
  vec3 K = eye - C; float L = length(K); vec3 V = K/L; float z = dot(p,V); vec3 side = p - V*z; float rho = length(side);
  if(rho < 1e-5 || n < 1.001) return p;
  float h = clamp(rho*n/(1. + max(z,-.9)*(n-1.)), 0., .98);
  for(int i=0;i<6;i++){
    float ca = sqrt(1.-h*h), cb = sqrt(1.-h*h/(n*n)), b = asin(h/L) - asin(h) + asin(h/n), db = 1./L - 1./ca + 1./(n*cb);
    h = clamp(h - (rho*cos(b) + z*sin(b) - h/n)/((-rho*sin(b) + z*cos(b))*db - 1./n), 0., .9985);
  }
  return V*z + side/rho*(L - z)*tan(asin(h/L));
}`,
  B: PW.fold + `uniform sampler2D rock; uniform float rise;
float risen(float t){ return smoothstep(0., 1., rise*1.4 - .4*clamp(t,0.,1.)); }
float radius(vec3 w, float c, float t){ float a = reefR(w); if(c > .5) return a; return mix(a, textureLod(rock, disc(w), 0.).r, risen(t)); }`,
  C: `uniform sampler2D rock, land; uniform float sink, flood, emerge;
float radius(vec3 w, float c, float t){
  float r = c > .5 ? 1. : mix(textureLod(rock, disc(w), 0.).r, .93, sink), y = smoothstep(-.02, .02, flood - w.y);
  float s = textureLod(land, chart(w), 0.).r; return mix(r, max(r, 1. - .010*(1.-smoothstep(emerge-.07, emerge+.07, s))), y);
}`,
};
PW.matterV = (k, depth) => PW.head + (depth ? '#define DEPTH\n' : '') + PW.common + PW.project + PW.radius[k] + `
in vec2 p; layout(location=1) in vec2 s; out vec3 w, q; out vec2 e;
#ifdef DEPTH
uniform mat4 sunm;
#endif
void main(){
  w = vec3(sin(p.x)*cos(p.y), cos(p.x), sin(p.x)*sin(p.y)); e = vec2(p.x - s.y, s.x);
  q = spin(w*radius(w, s.x, p.x/s.y)) + C;
${k === 'A' ? '  q *= grow;\n' : ''}  q.y = max(q.y, 0.); vec3 a = q;
${k === 'A' ? '  if(skin > 0.) a = C + bend(q - C, mix(1., ior, skin));\n' : ''}
#ifdef DEPTH
  gl_Position = sunm*vec4(q, 1.);
#else
  gl_Position = project(a);
#endif
}`;
PW.depthF = PW.head + `out vec4 o; void main(){ o = vec4(1.); }`;

PW.coralF = PW.head + PW.common + PW.pixel + PW.room + PW.water + PW.fold + PW.reef + `
in vec3 w, q; in vec2 e; out vec4 o; uniform float skin;
void main(){
  vec2 px = gl_FragCoord.xy*grain; vec3 d = normalize(look(px)), W = normalize(w), V = normalize(eye - q), l = lamp - q; float d2 = dot(l,l); l /= sqrt(d2);
  Reef R = reef(W, unspin(l)); vec3 col = flesh(R, W, q, skin > 0. ? -d : V, l, lampc/(d2+soft), 1.-.92*skin); float a = 1.;
  if(skin > 0.){
    vec3 oc = eye - C; float b = dot(oc,d), h = b*b - dot(oc,oc) + 1.; vec3 P = eye + d*(-b - sqrt(max(h,0.))), n = P - C; float c0 = max(-dot(d,n),0.), y0 = P.y - CY - level;
    vec3 r = refract(d, n, 1./ior); float wet = max(dot(q - P, r), 0.)*skin;
    col = col*exp(-abso*wet*.40) + body(-y0, P + r*wet*.4)*(1.-exp(-wet*1.5));
    col = mix(col, around(P, reflect(d,n)), fres(c0, 1., ior)*skin);
    a = smoothstep(.006, -.006, y0)*mix(1., smoothstep(-.02,.03,h), skin);
    if(a <= 0.) discard;
  }
  o = done(col, a);
}`;

PW.rockChunk = `
uniform sampler2D rockn, ground, waves; uniform float snow;
float foot(vec3 P){ return 1. - smoothstep(.56, .92, P.y); }
vec4 rockMap(vec3 P){ return texture(rockn, P.xz/2.04 + .5, 2.6*foot(P)); }
vec3 rockNormal(vec4 m, vec3 P){
  vec2 g = m.xy*2.-1., side = vec2(P.x*.95 + P.z*.31, P.y); float low = foot(P);
  vec3 n = vec3(g.x, sqrt(max(1.-dot(g,g),.02)), g.y); vec2 a = texture(ground, P.xz*2.1).xy - .5, b = texture(ground, side*1.9 + .4).xy - .5;
  return normalize(n + vec3(a.x + b.x*.95, b.y*(1.+low), a.y + b.x*.31)*(.42 + .75*low));
}
vec3 rockShade(vec3 P, vec4 m, vec3 n0, vec3 q, vec3 l, vec3 E, float sh, float k){
  float gr = texture(ground, P.xz*1.35 + P.y*.7).z, gv = texture(ground, vec2(P.x*.95 + P.z*.31, P.y)*2.6 + .2).z, st = P.y + .16*P.x + .06*P.z, low = foot(P);
  float band = texture(waves, vec2(st*1.15, .37 + P.x*.02)).z; vec3 bed = texture(waves, vec2(st*(4.7 - 1.9*low), .11 + P.z*.04)).xyz; float fine = bed.z; n0 = normalize(n0 + vec3(0., (bed.x-.5)*(1.2 + 5.*low), 0.)); vec3 n = spin(n0);
  vec3 a = mix(vec3(.150,.132,.120), vec3(.42,.375,.325), clamp(band*1.15 - .12 + (fine-.5)*.7, 0., 1.)); a = mix(a, vec3(.55,.40,.22), smoothstep(.055,.02,abs(st-.80))*.55); a *= (.55 + .50*gr + .28*gv)*mix(.45,1.,smoothstep(.15,.85,m.b))*mix(.72,1.,smoothstep(.6,1.05,P.y));
  float w = smoothstep(.0,.13, n0.y + (gr-.5)*.46 + (P.y-1.0)*1.05 + m.a*.22 + (m.b-.6)*.20 - mix(1.75,.66,snow))*smoothstep(.0,.03,snow);
  a = mix(a, vec3(.90,.925,.955), w);
  vec3 nn = normalize(mix(n, spin(normalize(n0 + vec3(0.,.55,0.))), w*.6)); float nl = max(dot(nn,l),0.);
  return a*(E*nl*sh + skylight(q,nn)*mix(.25,1.15,m.b)*mix(vec3(1.),vec3(.92,1.,1.14),w) + E*w*.05*smoothstep(-.3,.3,dot(n,l))*sh);
}
vec3 fossil(vec3 W, float lab, float s, vec3 q, vec3 n, vec3 V, vec3 l, vec3 E, float sh, float wet){
  float gr = texture(ground, W.xy*1.1 + W.z*.4).z; vec3 a = mix(vec3(.034,.033,.036), mix(vec3(.12,.098,.080), vec3(.285,.245,.200), s), lab)*(.72+.56*gr);
  float F = .055 + .85*schlick(dot(n,V)); vec3 h = normalize(l+V), r = reflect(-V,n);
  return a*(E*max(dot(n,l),0.)*sh + skylight(q,n)) + wet*(around(q,r)*F*mix(1.,.45,smoothstep(.2,-.7,W.y)) + E*sh*max(dot(n,l),0.)*ggx(max(dot(n,h),0.),.062)*.024);
}
`;

PW.stoneF = PW.head + PW.common + PW.pixel + PW.room + PW.shadow + PW.fold + PW.reef + PW.rockChunk + `
in vec3 w, q; in vec2 e; out vec4 o; uniform float stone, rise, crack, polish; 
void main(){
  vec2 px = gl_FragCoord.xy*grain; vec3 W = normalize(w), V = normalize(eye - q), l = lamp - q; float d2 = dot(l,l); l /= sqrt(d2); vec3 E = lampc/(d2+soft), P = unspin(q - C);
  float t = clamp(1. + e.x/max(acos(clamp(W.y,-1.,1.)) - e.x, .1), 0., 1.), k = e.y > .5 ? 0. : smoothstep(0., 1., rise*1.4 - .4*t);
  float sh = shaded > 0. ? mix(1., shadow(q + spin(W)*.012, px, .0010), shaded) : 1.;
  float s = smoothstep(0., 1., stone*1.7 - .7*(.5 - .5*W.y) - .0); vec3 col = vec3(0.);
  if(k < 1.){
    Reef R = reef(W, unspin(l)); vec3 n = spin(R.n);
    if(s < 1.) col = flesh(R, W, q, V, l, E*sh, 1.);
    if(s > 0.) col = mix(col, fossil(W, mix(smoothstep(.1,.75,R.v), R.lab, polish), R.s, q, n, V, l, E, sh*mix(R.sh,1.,polish), .25 + .75*polish), s);
  }
  if(k > 0.){
    float nz = texture(ground, W.xz*.50 + .13).z*.62 + texture(ground, W.zx*1.7).z*.38, br = k*1.45 - nz*1.15 - .08, open = smoothstep(-.012,.030,br);
    if(open > 0.){ vec4 m = rockMap(P); vec3 n0 = rockNormal(m, P); col = mix(col, rockShade(P, m, n0, q, l, E, sh, k), open); }
    col *= 1. - .80*exp(-sq(br/.045))*(1.-smoothstep(.75,1.,k));
  }
  float face = smoothstep(.02,.2,e.y)*smoothstep(.98,.8,e.y);
  if(face > 0.){ vec3 n = normalize(cross(dFdx(q), dFdy(q))); if(dot(n,V) < 0.) n = -n; vec3 a = vec3(.44,.39,.33)*(.6+.8*texture(ground, vec2(atan(W.z,W.x)*2.4, P.y*2.)).z); col = mix(col, a*(E*max(dot(n,l),0.)*sh + skylight(q,n)*.8), face); }
  col *= 1. - .88*crack*(1.-smoothstep(0.,.3,rise))*exp(-sq(e.x/.0075));
  o = done(col, 1.);
}`;

PW.planetF = PW.head + PW.common + PW.pixel + PW.room + PW.shadow + PW.fold + PW.rockChunk + `
in vec3 w, q; in vec2 e; out vec4 o; uniform sampler2D land, septa; uniform float sink, flood, emerge, glow;
float shallow(vec3 p){ return .6 + .4*p.y; }
void main(){
  vec2 px = gl_FragCoord.xy*grain; vec3 W = normalize(w), V = normalize(eye - q), l = lamp - q; float d2 = dot(l,l); l /= sqrt(d2); vec3 E = lampc/(d2+soft), P = unspin(q - C), N = spin(W);
  float sh = shaded > 0. ? mix(1., shadow(q + N*.012, px, .0010), shaded) : 1., len = length(P);
  float y = flood - W.y*len, fl = smoothstep(-.006,.006,y)*(1.-smoothstep(1.004,1.012,len)); vec3 col = vec3(0.);
  if(fl < 1.){
    vec2 u = disc(W); float raw = step(e.y,.5);
    if(raw > .5){ vec4 m = rockMap(P); vec3 n0 = rockNormal(m, P); col = rockShade(P, m, n0, q, l, E, sh, 1.); }
    else col = fossil(W, smoothstep(.40,.60,texture(coral,u).b), texture(septa,u).r, q, N, V, l, E, sh, 1.);
  }
  if(fl > 0.){
    vec3 M = globe*W; vec2 u = disc(M); float ee = 1.3/1024., s = texture(land,u).r, ld = smoothstep(emerge-.022, emerge+.022, s);
    vec2 g = vec2(texture(land,u+vec2(ee,0.)).r - texture(land,u-vec2(ee,0.)).r, texture(land,u+vec2(0.,ee)).r - texture(land,u-vec2(0.,ee)).r)*smoothstep(.16,.0,abs(s-emerge));
    vec2 p = u*2.-1.; float rho = length(p), th = rho*TMAX; vec2 dr = p/max(rho,1e-5), pr = vec2(-dr.y,dr.x);
    vec3 et = vec3(dr.x*cos(th), -sin(th), dr.y*cos(th)), ep = vec3(pr.x,0.,pr.y), n = spin(normalize(M - (et*dot(g,dr) + ep*dot(g,pr))*1.15)*globe);
    vec3 d = -V; float b = -2.*dot(N,d); vec3 Q = q + d*b, wb = unspin((Q - C)), ink = vec3(.045,.235,.52), two = vec3(.014,.085,.180);
    vec3 thru = around(Q, d)*two;
    if(glow > 0.){
      float s2 = textureLod(land, chart(wb), 0.).r, l2 = smoothstep(.46,.54,s2); vec3 inn = normalize(Q-C);
      thru = mix(thru, corec*seac*vec3(.055,.050,.050)*.30, l2*glow);
      vec3 toC = core - eye; float al = dot(toC,d), off = length(toC - d*al); thru += corec*(mix(seac,vec3(1.),.45)*3.*smoothstep(.12,.6,glow)*(1.-smoothstep(.034,.046,off)) + ink*(.0022/(off*off+.012) + .012));
    }
    float c = max(dot(N,V),0.); vec3 sea = thru*mix(vec3(.05,.12,.3), vec3(1.), smoothstep(.0,.55,c)) + shallow(P)*vec3(.005,.026,.046)*(skylight(q,N) + E*max(dot(N,l),0.)*sh)*6.;
    vec4 rk = texture(ground, W.xy*1.3 + W.z*.6); vec3 ground_ = vec3(.17,.145,.125)*(.55+.9*rk.z)*(E*max(dot(n,l),0.)*sh + skylight(q,n) + corec*seac*.010*(1.-c));
    vec3 pl = mix(sea, ground_, ld); float F = .04 + .90*schlick(dot(n,V)); vec3 h = normalize(l+V);
    pl += around(q, reflect(-V,n))*F*mix(1.,.25,ld) + E*sh*max(dot(n,l),0.)*ggx(max(dot(n,h),0.),.07)*.05*(1.-ld*.8);
    pl += exp(-sq(y/.014))*(skylight(q,vec3(0.,1.,0.))*.45 + E*.25*sh)*(1.-glow);
    col = mix(col, pl, fl);
  }
  o = done(col, 1.);
}`;

PW.cityV = PW.head + PW.common + PW.project + `
in vec2 p; layout(location=1) in vec3 c; out vec2 u; out vec3 tint; uniform float onball, lit, brow; uniform vec4 quiet;
void main(){
  float lon = c.x*2.*PI - PI, lat = c.y*PI - PI*.5, on = clamp((lit*1.3 - (1. - c.x) - .05*fract(c.x*977.+c.y*613.))/.22, 0., 1.);
  vec3 h = vec3(cos(lat)*cos(lon), sin(lat), -cos(lat)*sin(lon)), k = spin(h*globe);
  float r = (.0021 + .0128*c.z)*(.4+.6*on); vec3 a = normalize(cross(vec3(0.,1.,0.), k)), b = cross(k, a), hp = C + k*1.003 + (a*p.x + b*p.y)*r*1.5; u = p*1.5; tint = vec3(on);
  gl_Position = vec4(2.,2.,2.,1.); if(on <= 0.) return;
  if(onball > .5){ vec3 V = normalize(eye - hp); if(dot(V,k) > .03 && hp.y > .01) gl_Position = project(hp); return; }
  vec3 d = hp - core, dc = C + k*1.003 - core; float tf = d.y < -1e-4 ? -core.y/d.y : 1e5, tw = d.z < -1e-4 ? (-room.y - core.z)/d.z : 1e5, tfc = dc.y < -1e-4 ? -core.y/dc.y : 1e5, twc = dc.z < -1e-4 ? (-room.y - core.z)/dc.z : 1e5;
  bool fl = tfc < twc; float t = fl ? tf : tw; vec3 P = core + d*t, Pc = core + dc*min(tfc,twc);
  if(min(tfc,twc) > 1e4 || t > 1e4 || Pc.z > 8. || (fl && Pc.z < -room.x) || (!fl && Pc.y < 0.)) return;
  vec3 n = fl ? vec3(0.,1.,0.) : vec3(0.,0.,1.); tint = ember(Pc, n)*on; vec4 at = project(Pc); vec2 s = (at.xy/at.w*.5 + .5)*size, m = max(quiet.xy - s, s - quiet.zw); tint *= smoothstep(-.012, .030, max(m.x,m.y)/size.y)*smoothstep(0., .035, (size.y - s.y - brow)/size.y);
  P += n*.004; gl_Position = project(P);
}`;
PW.cityF = PW.head + PW.common + PW.pixel + `in vec2 u; in vec3 tint; out vec4 o; uniform float onball; uniform vec3 cityc;
void main(){ float r = length(u), a = onball > .5 ? 1.-smoothstep(.7,1.1,r) : 1.-smoothstep(.45,1.3,r); vec3 col = onball > .5 ? cityc*.80*tint : cityc*tint*1.15; vec3 c = flip < 0. ? col : tone(col); o = vec4(c*a, a*.0); }`;
