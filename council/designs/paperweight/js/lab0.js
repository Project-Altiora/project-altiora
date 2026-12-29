const kit = createGL(document.querySelector('.picture')), gl = kit.gl;
const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv; out vec4 o;
`;
const ROOM = `
uniform vec2 size; uniform vec3 place; uniform vec4 cam; uniform vec3 lamp; uniform vec3 lampc; uniform float lampr; uniform vec3 ambt, ambw; uniform vec4 geo;
const float CY = .933;
const vec3 C = vec3(0., CY, 0.);
vec3 eye(){ return vec3(0., cam.x, cam.y); }
vec3 look(vec2 px){
  float d2 = cam.y*cam.y + (cam.x-CY)*(cam.x-CY);
  float f = place.z * sqrt(d2 - 1.);
  vec2 p0 = vec2(place.x, place.y + f*(cam.x-CY)/cam.y);
  return vec3((px - p0)/f, -1.);
}
vec3 bulb(vec3 p, vec3 n){ vec3 l = lamp - p; float d2 = dot(l,l); return lampc * max(dot(n,l),0.) / (d2*sqrt(d2) + .02); }
`;
const WAVES = HEAD + `
void main(){
  vec2 g = vec2(0.); float h = 0.;
  float s = 1.;
  for(int i=0;i<64;i++){
    float k = float(i);
    float a = fract(sin(k*12.9898+4.1)*43758.5453)*6.2831853;
    float b = fract(sin(k*78.233+1.7)*24634.6345);
    float m = floor(mix(2., 34., pow((k+.5)/64., 1.35)));
    float dir = (b-.5)*2.6;
    vec2 q = floor(vec2(sin(dir), cos(dir))*m + .5);
    if(q==vec2(0.)) q = vec2(0.,1.);
    float w = length(q);
    float amp = pow(w, -1.55);
    float ph = dot(q, uv)*6.2831853 + a;
    float c = cos(ph), sn = sin(ph);
    h += amp*sn;
    g += amp*c*q;
  }
  o = vec4(g*.5/9. + .5, h*.18+.5, 1.);
}`;
const wavesT = kit.target(512, 512, { wrap: gl.REPEAT });
const wavesP = kit.program(WAVES);
kit.set(wavesP, {}); kit.fill(wavesT);
gl.bindTexture(gl.TEXTURE_2D, wavesT.texture); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

const PHOTON_V = `#version 300 es
in vec2 p; out vec2 q; out vec3 tint; out float ok;
uniform vec3 lamp; uniform float ior; uniform vec4 field; uniform float level; uniform sampler2D waves; uniform float turn;
const float CY = .933; const vec3 C = vec3(0., CY, 0.);
void main(){
  q = p*1.02;
  vec3 ax = C - lamp; float D = length(ax); ax /= D;
  vec3 u = normalize(cross(vec3(0.,1.,0.), ax)), v = cross(ax, u);
  float s = 1./D, t = sqrt(max(1.-s*s,0.))/s;
  vec3 d = normalize(ax*t + u*q.x + v*q.y);
  ok = 1.; tint = vec3(1.);
  vec3 oc = lamp - C; float b = dot(oc,d), c = dot(oc,oc)-1., h = b*b-c;
  if(h <= 0.){ ok = 0.; h = 0.; }
  vec3 P = lamp + d*(-b - sqrt(h)), n = P - C;
  float f0 = .04 + .96*pow(1. + dot(d,n), 5.);
  vec3 r = refract(d, n, 1./ior);
  float len = -2.*dot(r,n);
  vec3 Q = P + r*len, m = Q - C;
  float wet = 0.;
  { float y0 = P.y - CY - level, y1 = Q.y - CY - level; float a = clamp(-y0/(abs(y0)+abs(y1)+1e-5)*sign(y0+1e-9)*sign(y0+1e-9), 0., 1.);
    if(y0 < 0. && y1 < 0.) wet = len; else if(y0*y1 < 0.) wet = len*abs(min(y0,y1))/(abs(y0)+abs(y1)); 
    if(y0*y1 < 0.){ vec3 S = mix(P,Q,abs(y0)/(abs(y0)+abs(y1))); vec2 g = (textureLod(waves, S.xz*.42, 2.).xy-.5)*.5; r = normalize(r + vec3(g.x,0.,g.y)*.10); len = -(dot(S-C,r)) + sqrt(max(0.,dot(S-C,r)*dot(S-C,r) - dot(S-C,S-C) + 1.)); Q = S + r*len; m = Q - C; }
  }
  vec3 e = refract(r, -m, ior);
  if(dot(e,e) < .5) { ok = 0.; e = vec3(0.,-1.,0.); }
  float f1 = .04 + .96*pow(1. - max(dot(e,m),0.), 5.);
  tint = (1.-f0)*(1.-f1)*exp(-vec3(1.9,.62,.42)*wet*.9);
  if(e.y > -.01){ ok = 0.; e.y = -.01; }
  vec3 T = Q + e*(Q.y/-e.y);
  vec2 w = (T.xz - field.xy)/field.zw;
  w = clamp(w, -8., 8.);
  gl_Position = vec4(w, 0., 1.);
}`;
const PHOTON_F = `#version 300 es
precision highp float;
in vec2 q; in vec3 tint; in float ok; out vec4 o; uniform vec3 lamp, mask; uniform vec4 field; uniform vec2 px; 
void main(){
  if(ok < .999 || dot(q,q) > 1.) discard;
  vec2 dx = dFdx(q), dy = dFdy(q);
  float J = abs(dx.x*dy.y - dx.y*dy.x);
  vec3 C = vec3(0.,.933,0.); float D = length(C-lamp), s = 1./D, t = sqrt(1.-s*s)/s;
  float om = t/pow(t*t + dot(q,q), 1.5);
  float a = (2.*field.z/px.x)*(2.*field.w/px.y);
  o = vec4(mask*tint*min(J*om/a, 6.), 1.);
}`;
const photonP = kit.program(PHOTON_F, PHOTON_V);
const G = 180, gv = new Float32Array((G + 1) * (G + 1) * 2), gi = new Uint32Array(G * G * 6);
for (let j = 0, k = 0; j <= G; j++) for (let i = 0; i <= G; i++) { gv[k++] = i / G * 2 - 1; gv[k++] = j / G * 2 - 1; }
for (let j = 0, k = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1; gi.set([a, b, c, b, d, c], k); k += 6; }
const grid = gl.createVertexArray();
gl.bindVertexArray(grid);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, gv, gl.STATIC_DRAW);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, gi, gl.STATIC_DRAW);
gl.bindVertexArray(null);
const caus = kit.target(1024, 1024, { half: true });
const FIELD = [0, 2.2, 4.4, 4.4];

const MAIN = HEAD + ROOM + `
uniform sampler2D waves, caustic; uniform vec4 field; uniform float level, ior, expo;
float sphereShade(vec3 p, vec3 l){
  vec3 a = l - p, b = C - p; float la = length(a), lb = length(b);
  float ca = dot(a,b)/(la*lb); float ang = acos(clamp(ca,-1.,1.)); float rb = asin(min(1./lb,1.)), rl = lampr/la;
  if(la < lb*.6) return 1.;
  return smoothstep(rb - rl, rb + rl, ang);
}
vec3 table(vec3 p, bool fine){
  vec3 n = vec3(0.,1.,0.);
  vec3 e = bulb(p, n) * sphereShade(p, lamp);
  if(fine){ vec2 w = (p.xz - field.xy)/field.zw*.5+.5; if(w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.) e += lampc * texture(caustic, w).rgb; }
  vec3 b = C - p; float lb2 = dot(b,b); float ao = 1. - .75*pow(b.y/sqrt(lb2),1.)/lb2;
  e += ambt * mix(ao, 1., .1);
  return e * vec3(.80,.79,.77);
}
vec3 wall(vec3 p){
  vec3 e = bulb(p, vec3(0.,0.,1.));
  float k = clamp(p.y/7.,0.,1.);
  e += mix(ambw*1.15, ambw*.55, k);
  return e*vec3(.78,.77,.76);
}
vec3 room(vec3 q, vec3 d, bool fine){
  float eps = 1e-4;
  vec3 col;
  float lb = dot(lamp - q, d); vec3 lc = q + d*lb - lamp; 
  if(lb > 0. && dot(lc,lc) < lampr*lampr) return lampc*14.;
  if(d.y < -eps){ float t = -q.y/d.y; vec3 p = q + d*t; if(p.z > -geo.x && p.z < 14. && abs(p.x) < 40.) return table(p, fine); }
  if(d.z < -eps){ float t = (-geo.y - q.z)/d.z; vec3 p = q + d*t; return wall(p); }
  float w = smoothstep(.0,.6,d.y)*.5;
  vec3 front = mix(ambw*.10, ambw*.35, w);
  float win = smoothstep(-.62,-.60,d.x/max(d.z,.01))*smoothstep(-.18,-.20,d.x/max(d.z,.01))*smoothstep(.05,.07,d.y/max(d.z,.01))*smoothstep(.95,.93,d.y/max(d.z,.01));
  return front + ambw*win*5.;
}
float fres(float c, float n1, float n2){ float s = n1/n2*sqrt(max(0.,1.-c*c)); if(s>=1.) return 1.; float ct = sqrt(1.-s*s); float a = (n1*c-n2*ct)/(n1*c+n2*ct), b = (n1*ct-n2*c)/(n1*ct+n2*c); return .5*(a*a+b*b); }
vec2 slope(vec2 p, float lod){ return (textureLod(waves, p*.42, lod).xy + textureLod(waves, p.yx*vec2(-.93,.93)+.37, lod+1.1).xy*.6 - .8)*.62; }
vec3 deep(float len, float depth){ return vec3(.004,.030,.040) + vec3(.02,.16,.17)*exp(-depth*3.2)*1.; }
vec3 glass(vec3 K, vec3 d, float t0){
  vec3 P = K + d*t0, n = P - C;
  float c0 = -dot(d,n), F = fres(c0, 1., ior);
  vec3 refl = room(P, reflect(d,n), false);
  vec3 r = refract(d, n, 1./ior);
  float len = -2.*dot(r,n);
  float y0 = P.y - CY - level;
  vec3 col; 
  vec3 abso = vec3(1.9,.55,.38);
  if(y0 > 0.){
    float ts = r.y < 0. ? -y0/r.y : 1e3;
    if(ts < len){
      vec3 S = P + r*ts;
      vec2 g = slope(S.xz, .6 + ts*.8);
      vec3 w = normalize(vec3(-g.x,1.,-g.y));
      vec3 rr = reflect(r, w); if(rr.y < .01) rr.y = .01; rr = normalize(rr);
      float cw = max(-dot(r,w), 0.);
      float Fw = mix(.03, 1., pow(1.-cw, 4.));
      vec3 sc = S - C; float bb = dot(sc,rr); float te = -bb + sqrt(max(0.,bb*bb - dot(sc,sc) + 1.));
      vec3 E = S + rr*te, m = E - C;
      vec3 ex = refract(rr, -m, ior);
      vec3 sky = dot(ex,ex) < .5 ? room(E, reflect(rr,-m), false)*.5 : room(E, ex, false);
      vec3 toL = normalize(lamp - S);
      float gl = pow(max(dot(normalize(rr), normalize(vec3(-toL.x, -toL.y*0.+.10, toL.z))),0.), 260.);
      col = mix(deep(0.,.0), sky, Fw);
    } else {
      vec3 Q = P + r*len, m = Q - C;
      vec3 e = refract(r, -m, ior);
      float F1 = fres(dot(r,m), ior, 1.);
      col = dot(e,e) < .5 ? room(Q, reflect(r,-m), false)*.6 : mix(room(Q, e, true), ambw*.2, F1);
    }
  } else {
    float ts = r.y > 0. ? -y0/r.y : 1e3;
    float wet = min(ts, len);
    vec3 Q = P + r*wet;
    if(ts < len){
      vec2 g = slope(Q.xz, .6 + ts*.8);
      vec3 w = normalize(vec3(g.x,-1.,g.y));
      vec3 rr = reflect(r, w); vec3 sc = Q - C; float bb = dot(sc,rr); float te = -bb + sqrt(max(0.,bb*bb - dot(sc,sc) + 1.));
      Q += rr*te; wet += te; r = rr;
    }
    vec3 m = Q - C;
    vec3 e = refract(r, -m, ior*.94);
    vec3 back = dot(e,e) < .5 ? room(Q, reflect(r,-m), false)*.4 : room(Q, e, false);
    float depth = -(P.y-CY-level);
    col = back*exp(-abso*wet*1.25) + deep(wet, depth)*(1.-exp(-wet*1.6));
  }
  return mix(col, refl, F);
}
vec3 tone(vec3 c){ c *= expo; c = c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.), vec3(1./2.2)); }
void main(){
  vec2 px = gl_FragCoord.xy; vec3 K = eye(), d = normalize(look(px));
  vec3 oc = K - C; float b = dot(oc,d), c = dot(oc,oc) - 1., h = b*b - c;
  vec3 col = room(K, d, true);
  float edge = (1. - (dot(oc,oc) - b*b)) * place.z * .5;
  if(h > 0.){ vec3 g = glass(K, d, -b - sqrt(h)); col = mix(col, g, clamp(edge+.5,0.,1.)); }
  o = vec4(tone(col), 1.);
}`;
const mainP = kit.program(MAIN);
const q = new URLSearchParams(location.search), num = (k, d) => q.has(k) ? q.get(k).split(',').map(Number) : d;
createStage({ draw(s) {
  const size = kit.size(s), w = size[0], h = size[1], wide = s.width / s.height > 1;
  const R = wide ? h * .292 : w * .385, cx = w * .5, cy = wide ? h * (1 - .56) : h * (1 - .715);
  const lamp = num('lamp', [0, .38, -3]), I = num('I', [9])[0], lampr = num('r', [.13])[0];
  const lc = num('lc', [1, .62, .34]).map((v) => v * I);
  const v = { size, place: [cx, cy, R], cam: [num('H', [2.28])[0], num('d', [9])[0], 0, 0], lamp, lampc: lc, lampr, ambt: num('ambt', [.10, .125, .17]), ambw: num('ambw', [.13, .15, .19]), geo: num('geo', [9, 12, 0, 0]), field: FIELD, level: num('level', [-.08])[0], waves: wavesT, turn: 0 };
  gl.bindVertexArray(grid);
  gl.bindFramebuffer(gl.FRAMEBUFFER, caus.frame); gl.viewport(0, 0, 1024, 1024); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  [[1.505, [1, 0, 0]], [1.52, [0, 1, 0]], [1.54, [0, 0, 1]]].forEach(([ior, mask]) => { kit.set(photonP, { ...v, ior, mask, px: [1024, 1024] }); gl.drawElements(gl.TRIANGLES, gi.length, gl.UNSIGNED_INT, 0); });
  gl.disable(gl.BLEND); gl.bindVertexArray(null);
  kit.set(mainP, { ...v, caustic: caus, ior: 1.52, expo: num('expo', [1])[0] });
  kit.fill();
} });
window.__ready = true;
