const kit = createGL(document.querySelector('.picture'), { antialias: true, depth: true }), gl = kit.gl;
gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
gl.getExtension('OES_texture_float_linear');
const H = PW.head, COM = PW.common;
const mipmap = (t) => { gl.bindTexture(gl.TEXTURE_2D, t.texture); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; };
const data = async (url) => { const i = new Image(); i.src = url; await i.decode(); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); return kit.texture(i, { mip: false, flip: false }); };
const BLUR = H + `in vec2 uv; out vec4 o; uniform sampler2D src; uniform float mode; uniform float sig;
void main(){ vec2 s = vec2(textureSize(src,0)); vec4 a = vec4(0.); float w = 0.;
 for(int j=-3;j<=3;j++) for(int i=-3;i<=3;i++){ float k = exp(-float(i*i+j*j)/(2.*sig*sig)); vec4 c = texelFetch(src, ivec2(clamp(gl_FragCoord.xy*s/vec2(textureSize(src,0)) + vec2(i,j), vec2(0.), s-1.)), 0); if(mode > .5) c = vec4(.35 + 1.1*(c.r + c.g/255.), c.b, 0., 1.); a += c*k; w += k; }
 o = a/w; }`;
const NORM = H + COM + `in vec2 uv; out vec4 o; uniform sampler2D src;
void main(){ float e = 1./float(textureSize(src,0).x); vec2 p = uv*2.-1.; float rho = length(p); float th = rho*TMAX; vec2 dr = rho > 1e-5 ? p/rho : vec2(1.,0.);
 float r = textureLod(src,uv,0.).r; float gx = (textureLod(src,uv+vec2(e,0.),0.).r - textureLod(src,uv-vec2(e,0.),0.).r)/(4.*e), gy = (textureLod(src,uv+vec2(0.,e),0.).r - textureLod(src,uv-vec2(0.,e),0.).r)/(4.*e);
 float a = dot(vec2(gx,gy), dr)/TMAX, b = dot(vec2(gx,gy), vec2(-dr.y,dr.x)) * (th > 1e-4 ? th/(TMAX*sin(th)) : 1./TMAX);
 vec3 w = vec3(dr.x*sin(th), cos(th), dr.y*sin(th)), et = vec3(dr.x*cos(th), -sin(th), dr.y*cos(th)), ep = vec3(-dr.y, 0., dr.x);
 o = vec4(normalize(w*r - et*a - ep*b)*.5+.5, 1.); }`;
const WAVES = H + `in vec2 uv; out vec4 o;
void main(){ vec2 g = vec2(0.); float h = 0.;
  for(int i=0;i<64;i++){ float k = float(i); float a = fract(sin(k*12.9898+4.1)*43758.5453)*6.2831853, b = fract(sin(k*78.233+1.7)*24634.6345); float m = floor(mix(2., 34., pow((k+.5)/64., 1.35))); float dir = (b-.5)*2.6; vec2 q = floor(vec2(sin(dir), cos(dir))*m + .5); if(q==vec2(0.)) q = vec2(0.,1.); float w = length(q), amp = pow(w, -1.55), ph = dot(q, uv)*6.2831853 + a; h += amp*sin(ph); g += amp*cos(ph)*q; }
  o = vec4(g*.5/9. + .5, h*.18+.5, 1.); }`;
const NI = 260, NJ = 440, mv = new Float32Array((NI + 1) * (NJ + 1) * 2), mi = new Uint32Array(NI * NJ * 6), TB = Math.PI - Math.asin(.36);
for (let i = 0, k = 0; i <= NI; i++) for (let j = 0; j <= NJ; j++) { mv[k++] = TB * Math.pow(i / NI, 1.12); mv[k++] = j / NJ * Math.PI * 2; }
for (let i = 0, k = 0; i < NI; i++) for (let j = 0; j < NJ; j++) { const a = i * (NJ + 1) + j, b = a + 1, c = a + NJ + 1, d = c + 1; mi.set([a, b, c, b, d, c], k); k += 6; }
const vao = (v, idx) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null); return { a, n: idx.length }; };
const ball = vao(mv, mi);
const RADIUS = {
  coral: `uniform sampler2D coral; uniform vec3 mixc; float radius(vec3 w){ vec3 h = textureLod(coral, disc(w), 0.).rgb; float v = dot(h, mixc); v = smoothstep(.05,.8,v); return 1. - .085*(1.-v); }`,
  rock: `uniform sampler2D rock; float radius(vec3 w){ return textureLod(rock, disc(w), 0.).r; }`,
  planet: `uniform sampler2D land; float radius(vec3 w){ float s = textureLod(land, disc(w), 0.).r; return 1. - .012*(1.-smoothstep(.42,.58,s)); }`,
};
const VERT = (k) => H + COM + PW.project + RADIUS[k] + `
in vec2 p; out vec3 w; out vec3 q;
#ifdef DEPTH
uniform mat4 sun;
#endif
void main(){ w = vec3(sin(p.x)*cos(p.y), cos(p.x), sin(p.x)*sin(p.y)); float r = radius(w); q = spin(w*r) + C; q.y = max(q.y, 0.);
#ifdef DEPTH
 gl_Position = sun*vec4(q,1.);
#else
 gl_Position = project(q);
#endif
}`;
const DVERT = (k) => VERT(k).replace('precision highp float;', '#define DEPTH\nprecision highp float;');
const DFRAG = H + `out vec4 o; void main(){ o = vec4(1.); }`;
const SHADOW = `
uniform sampler2DShadow shade; uniform mat4 sun; uniform float useShade;
const vec2 KN[8] = vec2[8](vec2(-.7071,.7071),vec2(-.0,-.875),vec2(.5303,.5303),vec2(-.625,-.0),vec2(.3536,-.3536),vec2(-.0,.375),vec2(-.1768,-.1768),vec2(.125,.0));
float shadow(vec3 p, vec2 px, float bias){
  if(useShade < .5) return 1.;
  vec4 h = sun*vec4(p,1.); vec3 s = h.xyz/h.w*.5+.5;
  if(h.w <= 0. || any(lessThan(s.xy, vec2(.002))) || any(greaterThan(s.xy, vec2(.998)))) return 1.;
  float db = length(C - lamp), dr = length(p - lamp);
  float rad = clamp(lampr*max(dr-db, .0)/max(db,.1)/dr*1.6 + .0016, .0016, .06);
  float a = hash(px)*6.2832; mat2 m = mat2(cos(a),sin(a),-sin(a),cos(a));
  float t = 0.; for(int i=0;i<8;i++) t += texture(shade, vec3(s.xy + m*KN[i]*rad, s.z - bias));
  return t*.125;
}`;
const ROOMF = H + COM + PW.look + SHADOW + `
in vec2 uv; out vec4 o; uniform float night; uniform sampler2D land; uniform vec3 seac; uniform sampler2D waves;
float sphereShade(vec3 p){ vec3 a = lamp - p, b = C - p; float la = length(a), lb = length(b); if(la < lb*.6) return 1.; float ang = acos(clamp(dot(a,b)/(la*lb),-1.,1.)), rb = asin(min(1./lb,1.)), rl = lampr/la; return smoothstep(rb-rl, rb+rl, ang); }
float hollow(vec3 p){ vec3 b = C - p; float d = dot(b,b); return 1. - .80*max(b.y,0.)/sqrt(d)/d; }
vec3 lantern(vec3 p, vec3 n){
  vec3 oc = lamp - C, d = normalize(p - lamp); float b = dot(oc,d), c = dot(oc,oc) - 1.; float s = -b + sqrt(max(b*b - c, 0.));
  vec3 q = unspin(oc + d*s); float D = length(p - lamp);
  float sd = textureLod(land, disc(q), 0.).r; float sea = 1. - smoothstep(.5-.05, .5+.05, sd);
  float rip = texture(waves, q.xz*1.7 + q.y*.6).z*texture(waves, q.zy*1.3+.3).z*4.;
  return bulb(p,n)*seac*sea*(.55+.45*rip);
}
void main(){
  vec2 px = gl_FragCoord.xy; vec3 K = vec3(0., cam), d = normalize(look(px)); vec3 col;
  float t = d.y < 0. ? -K.y/d.y : 1e4; vec3 p = K + d*t;
  if(p.z > -room.x){
    vec3 n = vec3(0.,1.,0.); float sh = useShade > .5 ? shadow(p, px, .002) : sphereShade(p);
    vec3 e = mix(bulb(p,n)*sh, lantern(p,n), night) + amb*mix(1., hollow(p), .92);
    col = e*vec3(.80,.79,.77);
  } else {
    t = (-room.y - K.z)/d.z; p = K + d*t; vec3 n = vec3(0.,0.,1.); float k = clamp(p.y/8.,0.,1.);
    vec3 e = mix(bulb(p,n)*(useShade>.5?shadow(p,px,.002):1.), lantern(p,n), night) + ambw*mix(1.15,.5,k);
    col = e*vec3(.78,.77,.76);
  }
  vec3 lc = K + d*dot(lamp-K,d) - lamp; float lr = length(lc);
  float disk = 1. - smoothstep(lampr*.985, lampr*1.015, lr); if(night < .5) col = mix(col, lampc*16., disk);
  o = vec4(dither(tone(col), px), 1.);
}`;
const ENV = `
vec3 env(vec3 d){
  float up = smoothstep(-.25,.10,d.y);
  vec3 floorc = amb*.8*(.55+.45*smoothstep(-1.,-.1,d.y)) + lampc*.8*max(lamp.y,.15)/pow(dot(lamp,lamp)+1.,1.5)*.6;
  vec3 wallc = ambw*mix(1.1,.45,clamp(d.y,0.,1.)) * (d.z < 0. ? 1. : .55);
  float win = smoothstep(.10,.16,dot(d, normalize(vec3(-.75,.55,.60))) - .80);
  return mix(floorc, wallc, up) + ambw*win*2.2;
}
float ggx(float nh, float a){ float a2 = a*a, k = nh*nh*(a2-1.)+1.; return a2/(PI*k*k); }
float occlude(vec3 q, vec3 n){ return mix(.35, 1., smoothstep(-.9, .9, n.y + (q.y-.6)*.5)); }
`;
const CORALF = H + COM + SHADOW + ENV + RADIUS.coral + `
in vec3 w; in vec3 q; out vec4 o; uniform sampler2D fine;
float hgt(vec2 u){ return dot(texture(coral, u).rgb, mixc); }
void main(){
  vec3 W = normalize(w); vec2 u = disc(W); float e = 1.2/float(textureSize(coral,0).x);
  float h = hgt(u), hx = hgt(u+vec2(e,0.)) - hgt(u-vec2(e,0.)), hy = hgt(u+vec2(0.,e)) - hgt(u-vec2(0.,e));
  float v = smoothstep(.05,.8,h); float t = clamp((h-.05)/.75,0.,1.); float dv = 6.*t*(1.-t)/.75;
  vec2 g = vec2(hx,hy)/(4.*e)*dv*.085; vec2 p = u*2.-1.; float rho = length(p), th = rho*TMAX; vec2 dr = p/max(rho,1e-5);
  float a = dot(g,dr)/TMAX, b = dot(g, vec2(-dr.y,dr.x))*th/(TMAX*max(sin(th),1e-3));
  vec3 et = vec3(dr.x*cos(th), -sin(th), dr.y*cos(th)), ep = vec3(-dr.y,0.,dr.x);
  vec3 n = spin(normalize(W - et*a - ep*b)), ng = spin(W), V = normalize(vec3(0.,cam) - q), l = lamp - q; float d2 = dot(l,l); l /= sqrt(d2);
  vec3 E = lampc/d2; float nl = dot(n,l), gl = dot(ng,l);
  float ao = mix(.18, 1., pow(v,.8)); float occ = occlude(q,n);
  vec3 wrap = vec3(.55,.22,.16); vec3 dif = pow(clamp((nl+wrap)/(1.+wrap),0.,1.), vec3(1.6))*smoothstep(-.35,.25,gl);
  float thin = smoothstep(-.75,.15,gl)*(1.-smoothstep(.15,.6,gl)); 
  vec3 trans = vec3(1.,.23,.09)*thin*pow(v,1.6)*1.1 + vec3(1.,.42,.22)*pow(clamp(dot(-V,l)*.5+.5,0.,1.),3.)*pow(v,3.)*.55*smoothstep(-.95,-.1,gl);
  vec3 alb = mix(vec3(.50,.09,.08), vec3(.94,.62,.52), smoothstep(.1,.95,v)); 
  vec3 col = alb*(E*dif*ao + E*trans*.8 + amb*ao*occ*1.0) ;
  vec3 hv = normalize(l+V); float F = .04 + .96*pow(1.-max(dot(n,V),0.),5.);
  col += E*max(nl,0.)*ggx(max(dot(n,hv),0.), .22)*.05*smoothstep(-.1,.2,gl);
  col += env(reflect(-V,n))*F*mix(.3,1.,v)*occ;
  o = vec4(dither(tone(col), gl_FragCoord.xy), 1.);
}`;
const ROCKF = H + COM + SHADOW + ENV + `
in vec3 w; in vec3 q; out vec4 o; uniform sampler2D rock, rockn, coral, waves;
void main(){
  vec3 W = normalize(w); vec2 u = disc(W); vec2 rr = texture(rock, u).rg; vec3 n0 = normalize(texture(rockn, u).xyz*2.-1.); float raw = smoothstep(.45,.55,rr.g);
  vec3 P = W*rr.r; vec3 n = spin(n0), V = normalize(vec3(0.,cam)-q), l = lamp - q; float d2 = dot(l,l); l /= sqrt(d2); vec3 E = lampc/d2;
  float sh = shadow(q + n*.012, gl_FragCoord.xy, .0008); float nl = max(dot(n,l),0.);
  float strat = P.y + .16*P.x + .06*P.z; float band = texture(waves, vec2(strat*1.3, .37+P.x*.02)).z; float band2 = texture(waves, vec2(strat*5.1, .11+P.z*.05)).z;
  float gr = texture(waves, P.xz*2.3+P.y).z + texture(waves, P.zy*5.1).z*.5;
  vec3 stone = mix(vec3(.20,.17,.15), vec3(.44,.38,.33), clamp(band*1.1-.05 + (band2-.5)*.6,0.,1.))*(.72+.4*gr*.66);
  float snow = smoothstep(.60,.72, n0.y + (gr-.75)*.22 + (P.y-.65)*.16)*smoothstep(.28,.5,P.y+(gr-.75)*.15);
  vec3 alb = mix(stone, vec3(.90,.93,.97), snow*raw);
  float lab = smoothstep(.45,.56,texture(coral,u).b);
  vec3 pol = mix(vec3(.13,.115,.105), vec3(.36,.32,.28), lab)*(.8+.4*band);
  alb = mix(pol, alb, raw);
  float occ = occlude(q,n);
  vec3 col = alb*(E*nl*sh + amb*occ*mix(1.,.55+.45*n0.y,raw));
  float F = .04+.96*pow(1.-max(dot(n,V),0.),5.); vec3 hv = normalize(l+V);
  col += (1.-raw)*(env(reflect(-V,n))*F*1.6*occ + E*sh*nl*ggx(max(dot(n,hv),0.),.09)*.04);
  o = vec4(dither(tone(col), gl_FragCoord.xy), 1.);
}`;
const PLANETF = H + COM + ENV + RADIUS.planet + `
in vec3 w; in vec3 q; out vec4 o; uniform vec3 seac; uniform float night;
void main(){
  vec3 W = normalize(w); vec2 u = disc(W); float e = 1.2/float(textureSize(land,0).x); float s = texture(land,u).r;
  float ld = smoothstep(.48,.52,s); vec3 n = spin(W), V = normalize(vec3(0.,cam)-q);
  float gx = smoothstep(.40,.60,texture(land,u+vec2(e,0.)).r)-smoothstep(.40,.60,texture(land,u-vec2(e,0.)).r), gy = smoothstep(.40,.60,texture(land,u+vec2(0.,e)).r)-smoothstep(.40,.60,texture(land,u-vec2(0.,e)).r);
  vec2 p = u*2.-1.; float rho = length(p), th = rho*TMAX; vec2 dr = p/max(rho,1e-5); vec2 g = vec2(gx,gy)/(4.*e)*.014;
  float a = dot(g,dr)/TMAX, b = dot(g, vec2(-dr.y,dr.x))*th/(TMAX*max(sin(th),1e-3));
  vec3 et = vec3(dr.x*cos(th), -sin(th), dr.y*cos(th)), ep = vec3(-dr.y,0.,dr.x); vec3 nn = spin(normalize(W - et*a - ep*b));
  float c = max(dot(n,V),0.);
  vec3 sea = seac*pow(vec3(.10,.42,.8), vec3(1./max(c,.12)))*lampc*.11;
  vec3 ground = vec3(.055,.05,.05);
  vec3 bounce = lampc*seac*.05*(.6+.4*-nn.y) + amb;
  vec3 col = mix(sea, ground*bounce*3., ld);
  float F = .04+.96*pow(1.-max(dot(nn,V),0.),5.);
  col += (seac*lampc*.012+env(reflect(-V,nn))*.8)*F*(1.-.6*ld);
  o = vec4(dither(tone(col), gl_FragCoord.xy), 1.);
}`;
const CITYV = H + COM + PW.project + `
in vec2 p; layout(location=1) in vec3 c; out vec2 uvv; out vec3 tint; uniform float onball;
void main(){
  float lon = c.x*2.*PI - PI, lat = c.y*PI - PI*.5; vec3 h = vec3(cos(lat)*cos(lon), sin(lat), -cos(lat)*sin(lon)); vec3 k = spin(h);
  float r = .0035 + .020*c.z; vec3 a = normalize(cross(vec3(0.,1.,0.), k)), b = cross(k, a);
  vec3 hp = C + k*1.002 + (a*p.x + b*p.y)*r*1.5; uvv = p*1.5; tint = vec3(1.);
  if(onball > .5){ vec3 V = normalize(vec3(0.,cam) - hp); gl_Position = project(hp); if(dot(V,k) < .02 || hp.y < .01) gl_Position = vec4(2.,2.,2.,1.); return; }
  vec3 d = hp - lamp; float tf = d.y < -1e-4 ? -lamp.y/d.y : 1e5, tw = d.z < -1e-4 ? (-room.y - lamp.z)/d.z : 1e5; 
  vec3 dc = C + k*1.002 - lamp; float tfc = dc.y < -1e-4 ? -lamp.y/dc.y : 1e5, twc = dc.z < -1e-4 ? (-room.y - lamp.z)/dc.z : 1e5;
  bool fl = tfc < twc; float t = fl ? tf : tw; vec3 P = lamp + d*t; 
  vec3 Pc = lamp + dc*min(tfc,twc);
  if(min(tfc,twc) > 1e4 || t > 1e4 || Pc.z > 8. || (fl && Pc.z < -room.x)){ gl_Position = vec4(2.,2.,2.,1.); return; }
  vec3 n = fl ? vec3(0.,1.,0.) : vec3(0.,0.,1.); tint = bulb(Pc, n); P += n*.004;
  gl_Position = project(P);
}`;
const CITYF = H + COM + `in vec2 uvv; in vec3 tint; out vec4 o; uniform float onball; uniform vec3 cityc;
void main(){ float r = length(uvv); float a = onball > .5 ? 1.-smoothstep(.8,1.05,r) : 1.-smoothstep(.55,1.25,r); vec3 col = onball > .5 ? cityc*lampc*.5 : cityc*tint*.8; o = vec4(tone(col)*a, a); }`;
(async () => {
  const [coralI, rockI, landI, cityB] = await Promise.all([data('tex/coral.webp'), data('tex/rock.png'), data('tex/land.webp'), fetch('tex/cities.bin').then((r) => r.arrayBuffer())]);
  const blurP = kit.program(BLUR), normP = kit.program(NORM), wavesP = kit.program(WAVES);
  const coral = kit.target(coralI.width, coralI.height, { half: true }), rock = kit.target(rockI.width, rockI.height, { half: true }), rockn = kit.target(rockI.width, rockI.height), waves = kit.target(512, 512, { wrap: gl.REPEAT });
  kit.set(blurP, { src: coralI, mode: 0, sig: 1.3 }); kit.fill(coral); mipmap(coral);
  kit.set(blurP, { src: rockI, mode: 1, sig: .45 }); kit.fill(rock);
  kit.set(normP, { src: rock }); kit.fill(rockn); mipmap(rockn); mipmap(rock); mipmap(landI);
  kit.set(wavesP, {}); kit.fill(waves); mipmap(waves);
  const P = { room: kit.program(ROOMF, PW.quad), coral: kit.program(CORALF, VERT('coral')), rock: kit.program(ROCKF, VERT('rock')), planet: kit.program(PLANETF, VERT('planet')), dcoral: kit.program(DFRAG, DVERT('coral')), drock: kit.program(DFRAG, DVERT('rock')), city: kit.program(CITYF, CITYV) };
  const depth = gl.createTexture(), dfb = gl.createFramebuffer(), DS = 1024;
  gl.bindTexture(gl.TEXTURE_2D, depth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, DS, DS, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, dfb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  const cities = new Uint16Array(cityB), cf = new Float32Array(cities.length); for (let i = 0; i < cities.length; i++) cf[i] = cities[i] / 65535;
  const cityA = gl.createVertexArray(); gl.bindVertexArray(cityA); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, cf, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(1, 1); gl.bindVertexArray(null);
  const oset = kit.set;
  const set = (p, v) => { oset(p, v); if (p.at.shade) { gl.activeTexture(gl.TEXTURE0 + 12); gl.bindTexture(gl.TEXTURE_2D, depth); gl.uniform1i(p.at.shade.where, 12); gl.activeTexture(gl.TEXTURE0); } };
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
  const sunM = (L) => { const c = [0, .933, 0], f = c.map((v, i) => v - L[i]), D = Math.hypot(...f), z = f.map((v) => v / D), up = Math.abs(z[1]) > .97 ? [1, 0, 0] : [0, 1, 0], x = [z[1] * up[2] - z[2] * up[1], z[2] * up[0] - z[0] * up[2], z[0] * up[1] - z[1] * up[0]], xl = Math.hypot(...x), X = x.map((v) => v / xl), Y = [X[1] * z[2] - X[2] * z[1], X[2] * z[0] - X[0] * z[2], X[0] * z[1] - X[1] * z[0]];
    const V = new Float32Array([X[0], Y[0], -z[0], 0, X[1], Y[1], -z[1], 0, X[2], Y[2], -z[2], 0, -X.reduce((s, v, i) => s + v * L[i], 0), -Y.reduce((s, v, i) => s + v * L[i], 0), z.reduce((s, v, i) => s + v * L[i], 0), 1]);
    const s = Math.sqrt(D * D - 1.45 * 1.45) / 1.45, n = D - 1.45, fa = D + 14; return mul(new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, -(fa + n) / (fa - n), -1, 0, 0, -2 * fa * n / (fa - n), 0]), V); };
  const q = new URLSearchParams(location.search), num = (k, d) => q.has(k) ? q.get(k).split(',').map(Number) : d;
  const DEF = [null,
    { lamp: [-1.9, 2.75, -2.6], lc: [1, .80, .58], I: 9, r: .16, amb: [.20, .20, .21], ambw: [.27, .265, .27], turn: 0, expo: 1 },
    { lamp: [-5.2, 4.6, 2.4], lc: [1, .97, .92], I: 42, r: .32, amb: [.16, .19, .25], ambw: [.24, .27, .32], turn: 0, expo: 1 },
    { lamp: [0, .933, 0], lc: [1, .74, .42], I: 60, r: .03, amb: [.004, .005, .010], ambw: [.004, .005, .010], turn: 0, expo: 1 }];
  createStage({ draw(s) {
    const n = Math.max(1, Math.min(3, Math.round(num('s', [s.x || 1])[0]))), D = DEF[n];
    const size = kit.size(s), [w, h] = size, wide = s.width / s.height > 1, R = wide ? h * .292 : w * .385, cx = w * .5, cy = wide ? h * (1 - .56) : h * (1 - .715), H0 = num('H', [2.28])[0], d0 = num('d', [9])[0];
    const f = R * Math.sqrt(d0 * d0 + (H0 - .933) ** 2 - 1), lamp = num('lamp', D.lamp), I = num('I', [D.I])[0], a = num('turn', [D.turn])[0] * Math.PI / 180;
    const v = { size, place: [cx, cy + f * (H0 - .933) / d0, R, f], cam: [H0, d0], lamp, lampc: num('lc', D.lc).map((q) => q * I), lampr: num('r', [D.r])[0], amb: num('amb', D.amb), ambw: num('ambw', D.ambw), room: num('room', [9, 12]), expo: num('expo', [D.expo])[0], turn: [Math.cos(a), Math.sin(a)], coral, rock, rockn, waves, land: landI, mixc: num('mixc', [0, 0, 1]), sun: sunM(lamp), useShade: n === 2 ? 1 : 0, night: n === 3 ? 1 : 0, seac: num('seac', [.05, .30, 1]), cityc: num('cityc', [1, .72, .34]) };
    const mesh = (p, count = ball.n) => { set(p, v); gl.bindVertexArray(ball.a); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    if (n === 2) { gl.bindFramebuffer(gl.FRAMEBUFFER, dfb); gl.viewport(0, 0, DS, DS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); mesh(P.drock); gl.disable(gl.POLYGON_OFFSET_FILL); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    mesh(P[['', 'coral', 'rock', 'planet'][n]]);
    set(P.room, v); kit.fill();
    if (n === 3) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR); gl.bindVertexArray(cityA); set(P.city, { ...v, onball: 0 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cf.length / 3); set(P.city, { ...v, onball: 1 }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cf.length / 3); gl.bindVertexArray(null); gl.disable(gl.BLEND); }
  } });
  window.__ready = true;
})().catch((e) => { console.error(String(e.stack || e)); });
