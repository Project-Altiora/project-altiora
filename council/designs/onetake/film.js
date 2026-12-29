const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;
const LENS = `
uniform vec2 size, sun;
uniform float focal, gain, grad;
uniform vec4 star, look;
uniform vec4 flag;
vec3 ray(vec2 p){ return normalize(vec3((p - sun) / focal, 1.)); }
vec3 flare(vec2 p){
  vec2 q = (p - sun - vec2(0., star.x * focal)) / focal;
  float a = dot(q, q);
  return star.y * vec3(1., .80, .56) * (.9 / pow(1. + a / .00006, 1.6) + star.w * .010 / pow(1. + a / .0035, 1.3));
}
vec3 film(vec3 c){
  vec2 q = (gl_FragCoord.xy - sun) / focal;
  float hold = grad * smoothstep(0., flag.z, q.y) + flag.x * smoothstep(-.02, -.23, q.y) * smoothstep(flag.y + .35, flag.y - .35, q.x * flag.w);
  c = mat3(.842479062, .0423282422, .0423756549, .0784336, .878468636, .0784336, .0792237451, .0791661274, .879142973) * max(c * look.rgb * gain * exp2(-hold), 1e-9);
  vec3 v = clamp((log2(c) + 12.47393) / 16.5, 0., 1.), w = v * v, z = w * w;
  v = 15.5 * z * w - 40.14 * z * v + 31.96 * z - 6.868 * w * v + .4298 * w + .1191 * v - .00232;
  v = pow(clamp(v, 0., 1.), vec3(1.3));
  v = mix(vec3(dot(v, vec3(.2126, .7152, .0722))), v, look.a);
  v = mat3(1.19687901, -.0528968518, -.0529716355, -.0980208811, 1.15190313, -.0980434501, -.0990297441, -.0989611768, 1.15107367) * v;
  return v + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
}
`;
const AIR = `
uniform sampler2D air;
uniform vec4 sphere;
vec2 around(vec3 d){ return vec2(sqrt(clamp(.5 - .5 * d.z / max(length(d.xz), 1e-5), 0., 1.)) * .96875 + .015625, asin(clamp(d.y, -1., 1.)) + sphere.x); }
vec3 heaven(vec3 d){ vec2 a = around(d); return texture(air, vec2(a.x, pow(clamp(a.y / sphere.y, 0., 1.), .333333) * .4921875 + .50390625)).rgb; }
vec4 haze(vec3 d){ vec2 a = around(d); return texture(air, vec2(a.x, pow(clamp(-a.y / sphere.z, 0., 1.), .333333) * .4921875 + .00390625)); }
`;
const ROOF = `
uniform sampler2D roofs;
uniform vec4 roof;
vec3 under(vec3 d){
  float y = max(d.y, .0015), g = max(length(d.xz), 1e-4), far = roof.x * g / y;
  vec2 p = d.xz / y * roof.x + roof.yz, side = d.xz / g;
  vec3 a = texture(roofs, p / 6400.).rgb, b = texture(roofs, p.yx / 23000. + .37).rgb;
  float thick = a.r * .62 + b.r * .5, edge = roof.w * (1. + .55 * smoothstep(.95, -.2, side.y) + (b.b - .5) * .9 + (a.b - .5) * .28);
  float cover = smoothstep(edge * 1.1, edge * .84, far);
  vec3 sky = heaven(vec3(d.x, max(d.y, 0.), d.z)), glow = heaven(normalize(vec3(side.x, .035, side.y)));
  vec3 grey = vec3(.00054, .00066, .00082) * exp(-2.5 * (thick - .35)) * (1. + .5 * side.y);
  grey += glow * (.02 + .13 * exp(-max(edge - far, 0.) / (roof.w * .3)) * (.35 + a.g));
  return mix(sky, grey, cover * .985);
}
`;
const OUT = `
uniform sampler2D env;
vec3 outside(vec3 d, float lod){ return textureLod(env, .5 + .5 * d.xz / (1. + 3. * max(d.y, 0.)), lod).rgb; }
`;
const LAP = `
uniform vec4 line;
float lap(vec2 p){
  float x = (p.x - sun.x) / size.y;
  return line.x + line.y * (sin(x * 2.3 + line.z) * .6 + sin(x * 5.1 - line.z * 1.7) * .28 + sin(x * 12.7 + line.z * 2.9) * .09) - 1. + p.y / size.y;
}
`;
const PILE = `
uniform sampler2D deck;
vec4 pile(vec4 a){ return vec4((a.xy - .5) * 2.8, (a.z - .59) * 200., a.w * 2.2); }
`;
const QUADS = {
  pack: HEAD + `
out vec4 o;
uniform sampler2D a, b, c, d;
void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = vec4(texelFetch(a, p, 0).r, texelFetch(b, p, 0).r, texelFetch(c, p, 0).r, texelFetch(d, p, 0).r); }`,
  env: HEAD + AIR.replace(/vec3 heaven[^\n]*\n/, `vec3 heaven(vec3 d){ vec2 a = around(d); vec3 c = vec3(0.); float v = pow(clamp(a.y / sphere.y, 0., 1.), .333333); for (int i = 0; i < 16; i++) c += texture(air, vec2(a.x, clamp(v + (float(i) - 7.5) * .0019, .0, 1.) * .4921875 + .50390625)).rgb; return c / 16.; }\n`) + ROOF + `
in vec2 uv; out vec4 o;
uniform float cells;
void main(){
  vec2 p = uv * 2. - 1.; float q = min(dot(p, p), 1.);
  float s = (-6. * q + sqrt(max(0., 36. * q * q - 4. * (1. + 9. * q) * (q - 1.)))) / (2. * (1. + 9. * q));
  vec2 w = p / max(length(p), 1e-4) * sqrt(max(0., 1. - s * s));
  vec3 d = normalize(vec3(w.x, s, w.y)), c = under(d);
  c *= exp2(cells * (texture(roofs, d.xz / max(d.y, .05) * roof.x / 1500. + .3).g - .5) * smoothstep(.34, .70, d.y));
  o = vec4(c, 1.);
}`,
  low: HEAD + LENS + AIR + ROOF + OUT + LAP + `
in vec2 uv; out vec4 o;
uniform sampler2D swell, ripple;
uniform float depth, index, inner;
uniform vec3 up, ahead, fade;
uniform vec4 drift;
uniform vec2 shift;
vec3 water(vec3 d){
  float f = max(0., dot(d, vec3(0., up.z, up.y)));
  return vec3(.13, .52, .47) * inner * (.05 + .95 * exp(3. * (d.y - .55)) + 4. * pow(f, 14.));
}
vec3 below(vec3 v){
  vec3 d = vec3(v.x, dot(v, up), dot(v, ahead)), c = water(d);
  if (d.y > .002) {
    float t = depth / d.y; vec2 p = d.xz * t + shift;
    vec3 a = texture(swell, p.yx / 6.4 + drift.xy).yxz * .72 + texture(swell, p / 25.6 + drift.xy).xyz * .38, b = texture(ripple, p / 1.6 + drift.zw).xyz;
    vec3 n = normalize(vec3(-(a.x + b.x), 1., -(a.y + b.y))), back = reflect(d, n);
    float ci = dot(d, n), k = 1. - index * index * (1. - ci * ci);
    back.y = -abs(back.y);
    vec3 seen = water(back);
    if (k > 0.) {
      float ct = sqrt(k), rs = (index * ci - ct) / (index * ci + ct), rp = (ci - index * ct) / (ci + index * ct);
      seen = mix(outside(index * d + (ct - index * ci) * n, 0.), seen, .5 * (rs * rs + rp * rp));
    } else seen += outside(normalize(vec3(d.x, .05, d.z)), 3.) * (.30 * exp(k * 26.) + .045 * exp(k * 6.)) * smoothstep(-.09, .13, a.y + .5 * a.x + b.y * 3.);
    vec3 keep = exp(-fade * t);
    c = seen * keep + c * (1. - keep);
  }
  return c;
}
void main(){
  vec3 v = ray(gl_FragCoord.xy);
  o = vec4(film(lap(gl_FragCoord.xy) < 0. ? below(v) : under(vec3(v.x, abs(v.y), v.z))), 1.);
}`,
  open: HEAD + LENS + AIR + `
in vec2 uv; out vec4 o;
uniform vec3 up, ahead;
void main(){
  vec3 v = ray(gl_FragCoord.xy), d = vec3(v.x, dot(v, up), dot(v, ahead));
  vec3 c;
  if (d.y + sphere.x < 0.) { vec4 h = haze(d); c = h.rgb + vec3(.00010, .00016, .00022) * exp(-h.w); } else c = heaven(d);
  c += vec3(1., .78, .5) * 50. * smoothstep(.00490, .00445, length((gl_FragCoord.xy - sun) / focal - vec2(0., star.x)));
  o = vec4(film(c + flare(gl_FragCoord.xy)), 1.);
}`,
  rush: HEAD + LENS + `
in vec2 uv; out vec4 o;
uniform sampler2D scud;
uniform vec4 gate;
const vec3 K[4] = vec3[4](vec3(.74, .66, .75), vec3(-.52, .36, .85), vec3(.33, .15, .75), vec3(-.20, .06, .5));
void main(){
  vec2 p = (gl_FragCoord.xy - sun) / focal;
  p.x *= 1. - .3 * p.y;
  float j = gate.z * gate.z, high = smoothstep(-.75, .55, p.y);
  vec3 shade = mix(vec3(.00026, .00032, .00040), vec3(.0024, .0031, .0042), j);
  vec3 light = mix(vec3(.00125, .00140, .00155), vec3(.040, .036, .031), j * gate.z);
  vec3 c = mix(shade, light, .22 + .45 * high) * gate.x; float a = gate.x;
  for (int i = 0; i < 4; i++) {
    float n = float(i);
    vec2 w = texture(scud, vec2(p.x * K[i].x + .37 * n + .11, p.y * K[i].y + gate.w * K[i].z + .29 * n)).rg;
    float m = smoothstep(gate.y - .1, gate.y + .62, w.r + .30 * (w.g - .5)) * (.90 - .08 * n);
    c = c * (1. - m) + m * mix(shade * (1.1 - .22 * n), light, (.14 + .86 * high) * pow(w.g, 1.5) * (1.7 - .25 * n));
    a += (1. - a) * m;
  }
  o = vec4(film(c / max(a, 1e-4) + flare(gl_FragCoord.xy) * (1. - gate.x)), a);
}`,
  globe: HEAD + LENS + AIR + PILE + `
in vec2 uv; out vec4 o;
uniform sampler2D planet;
uniform vec3 up, ahead;
uniform vec2 shift;
uniform vec3 near;
uniform float rise;
const vec3 MOON = vec3(.12, .742, .660);
void main(){
  vec3 v = ray(gl_FragCoord.xy), d = vec3(v.x, dot(v, up), dot(v, ahead));
  float k = 1. + rise, q = rise * (2. + rise), b = -d.y * k, disc = b * b - q;
  vec3 c;
  if (d.y < 0. && disc > 0.) {
    float t = q / (b + sqrt(disc));
    vec3 n = vec3(d.x * t, k + d.y * t, d.z * t);
    vec2 m = n.xz * sqrt(2. / (1. + n.y));
    vec4 e = texture(deck, m.yx * 6371. / 330.), a = texture(planet, (m + shift) / 1.6 + .5 + (e.yx - .5) * .0045);
    float f1 = texture(deck, m * 6371. / 49.).w - .47, f2 = e.w - .47, f = .94 + f1 + f2;
    float cloud = smoothstep(.10, .86, a.r + near.z + f2 * 1.1 * (.5 + .5 * near.x) * (.3 + a.r) + f1 * .9 * near.x * (.35 + a.r)), land = a.b * a.b * .4, g = pow(a.g, 2.4) * 14. * near.y;
    float day = .05 + .95 * max(0., dot(n, MOON)), sea = smoothstep(.06, .012, land);
    float spark = pow(max(dot(reflect(d, n), MOON), 0.), 26.) * sea * (.55 + .9 * f);
    vec3 base = vec3(.030, .055, .095) + land * vec3(1.02, .86, .70) + vec3(.25, .28, .32) * spark;
    vec3 moon = vec3(.0021, .0026, .0033) * day * mix(base, vec3(.80) * (.62 + .4 * f), cloud);
    vec3 sky = vec3(.0013, .0018, .0027) * near.x * (.35 + .65 * cloud);
    vec4 h = haze(d);
    c = (moon + sky + vec3(1., .55, .21) * g * .0125 * (1. - .75 * a.r)) * exp(-h.w) + h.rgb;
  } else {
    float e = asin(clamp(d.y, -1., 1.)) + sphere.x;
    c = heaven(d) * smoothstep(1.02 * sphere.y, .8 * sphere.y, e);
    c += vec3(1., .9, .76) * 50. * smoothstep(.00490, .00445, length((gl_FragCoord.xy - sun) / focal - vec2(0., star.x)));
  }
  o = vec4(film(c + flare(gl_FragCoord.xy)), 1.);
}`,
  rock: HEAD + LENS + AIR + `
in vec2 uv; out vec4 o;
uniform sampler2D cliff, roofs;
uniform vec3 up, ahead, dim, lit;
uniform vec4 stand, part, veil;
uniform vec2 shift;
uniform float hand;
void main(){
  vec3 v = ray(gl_FragCoord.xy), d = vec3(v.x, dot(v, up), dot(v, ahead));
  float t = stand.x / d.z; vec2 at = vec2((d.x * t - stand.y + shift.x) * hand, stand.z + d.y * t), m = (at - part.xy) / part.zw;
  if (d.z < .1 || m.x < 0. || m.x > 1. || m.y < 0. || m.y > 1.) discard;
  vec4 a = texture(cliff, m);
  float n = texture(roofs, at / veil.z + .2).r - .5;
  float cover = a.b * smoothstep(veil.x, veil.y, at.y + n * veil.w);
  if (cover < .004) discard;
  vec3 c = dim * a.r * a.r + lit * a.g * a.g;
  vec3 thick = veil.y > veil.x ? haze(normalize(vec3(d.x, -.06, d.z))).rgb : heaven(normalize(vec3(d.x, .01, d.z)));
  o = vec4(film(mix(thick, c, exp(-t / stand.w)) + flare(gl_FragCoord.xy)), cover);
}`,
  folk: HEAD + LENS + OUT + LAP + `
in vec2 uv; out vec4 o;
uniform sampler2D folk, breath;
uniform vec4 crowd, puff;
uniform vec2 shift;
void main(){
  vec2 q = (gl_FragCoord.xy - sun) / focal, p = q * crowd.x + vec2(shift.x, crowd.z), m = vec2(p.x / 1.28 + .5, (p.y + .028) / .44);
  if (p.y < -.008 || abs(p.x) > .635 || m.y > 1.12 || lap(gl_FragCoord.xy) < 0.) discard;
  vec4 a = texture(folk, m);
  float edge = .0042 * sin(p.x * 47. + crowd.w) + .0026 * sin(p.x * 131. - crowd.w * 2.);
  float body = a.w * step(m.y, .995) * smoothstep(edge - .0012, edge + .0012, p.y);
  vec3 n = vec3(a.xy * 2. - 1., 0.); n.z = -sqrt(max(0., 1. - dot(n.xy, n.xy)));
  vec3 d = normalize(vec3(q, 1.)), r = reflect(d, n);
  float skin = smoothstep(.46, .56, a.z), ao = mix(clamp(a.z * 2., 0., 1.), clamp(a.z * 2. - 1., 0., 1.), skin), ci = clamp(-dot(d, n), 0., 1.);
  vec3 tone = mix(vec3(.018, .015, .014), p.x < 0. ? vec3(.20, .098, .055) : vec3(.42, .245, .150), skin);
  vec3 c = outside(normalize(vec3(n.x, abs(n.y) + .35, n.z)), 6.) * tone * ao * 3.2 * (.72 + .28 * n.y);
  c += outside(normalize(vec3(r.x, abs(r.y), r.z)), mix(3.4, 4.6, skin)) * ao * (.028 + mix(.26, .40, skin) * pow(1. - ci, 4.)) * (r.y < 0. ? .45 : 1.);
  vec2 g = (p - vec2(-.232, .109)) / puff.x + vec2(-.232, .137), w = (g - vec2(-.32, .03)) / vec2(.64, .45);
  float v = texture(breath, clamp(w, 0., 1.)).r * puff.y * smoothstep(0., .12, w.x) * smoothstep(1., .85, w.x) * smoothstep(1., .75, w.y) * smoothstep(0., .1, w.y);
  float near = dot(outside(normalize(vec3(q.x * .6, .05, 1.)), 3.5), vec3(.25, .6, .15));
  vec3 air = outside(normalize(vec3(q.x, max(q.y, .03), 1.)), 3.) * .6 + near * vec3(.60, .56, .52) * (.35 + .65 * exp(-q.y * q.y / .05));
  float t = 1. - (1. - body) * (1. - v);
  o = vec4(film((air * v + c * body * (1. - v)) / max(t, 1e-4)), t * crowd.y);
}`,
  glass: HEAD + LENS + OUT + LAP + `
in vec2 uv; out vec4 o;
uniform sampler2D drops;
uniform vec3 wet;
vec3 scene(vec3 d){
  vec3 c = outside(normalize(vec3(d.x, abs(d.y), d.z)), 2.);
  return d.y > 0. ? c : mix(vec3(.00003, .00012, .00013), c, .02 + .98 * pow(1. - clamp(-d.y, 0., 1.), 5.));
}
void main(){
  float w = lap(gl_FragCoord.xy);
  if (w < 0.) discard;
  vec3 v = ray(gl_FragCoord.xy);
  vec2 p = (gl_FragCoord.xy - sun) / size.y;
  vec4 a = texture(drops, p * 1.15 + vec2(.31, wet.z));
  float low = wet.x + smoothstep(.10, .36, wet.x) * smoothstep(.24, .14, p.y), drop = smoothstep(low, low + .06, a.z), film1 = wet.y * exp(-w / .16);
  if (drop < .004 && wet.y <= 0. && w > .08) discard;
  vec4 b = texture(drops, vec2(p.x * .9, p.y * .22 + wet.z * 2.));
  vec2 n = (a.xy * 2. - 1.), s = vec2((b.w - .5) * 2. * smoothstep(0., .07, w), 0.);
  vec3 d1 = normalize(v + vec3(-n.x * 1.1, -n.y * 1.0 + .1, 0.)), d2 = normalize(v + vec3(s.x * .35 * film1, -.38 * exp(-w / .012) - .10 * film1, 0.));
  float edge = dot(n, n), cover = max(drop, clamp(film1 * (.22 + 1.1 * abs(s.x)) + .85 * exp(-w / .010), 0., 1.));
  if (cover < .004) discard;
  vec3 c = vec3(0.);
  if (drop < 1.) c += scene(d2) * (1. - drop);
  if (drop > 0.) c += scene(d1) * (1.05 - .75 * smoothstep(.55, 1., edge)) * drop;
  o = vec4(film(c), cover);
}`,
};
const GRID = `
in vec2 p;
uniform vec2 size, sun; uniform float focal;
`;
const MESHES = {
  sea: [HEAD + GRID + `
out vec3 at; out float far;
uniform sampler2D swell; uniform float height, plunge; uniform vec4 drift, phase; uniform vec2 shift;
void main(){
  float low = -sun.y / focal * 1.12, y = low * pow(1. - p.y, 1.35) - .00035;
  float x = (mix(-.06, 1.06, p.x) * size.x - sun.x) / focal, z = height / -y, w = x * z;
  float gap = max(1.35 * pow(1. - p.y, .35) * -low / 320. * z / -y, size.x / focal * z / 180.);
  vec2 q = vec2(w, z) + shift;
  float h = textureLod(swell, q / 25.6 + drift.xy, clamp(log2(gap / .1), 0., 8.)).z;
  h += .055 * sin(dot(q, vec2(.05, .42)) + phase.x) + .035 * sin(dot(q, vec2(-.16, .71)) + phase.y);
  h *= smoothstep(.2, 3.5, z) * plunge;
  at = vec3(w, h, z); far = length(vec2(w, z));
  gl_Position = vec4((vec2(w, h - height) / z * focal + sun) / size * 2. - 1., 0., 1.);
}`, HEAD + LENS + AIR + OUT + LAP + `
in vec3 at; in float far; out vec4 o;
uniform sampler2D swell, ripple, folk;
uniform float height, plunge; uniform vec4 drift, phase, scale, crowd; uniform vec2 shift;
vec2 ring(vec2 q, vec2 c, float p){ vec2 e = q - c; float r = length(e) + .02; return e / r * cos(r * 74. - p) * .17 * exp(-r * 2.6) * smoothstep(.02, .16, r); }
void main(){
  if (lap(gl_FragCoord.xy) < 0.) discard;
  vec2 q = at.xz + shift;
  vec3 a = texture(swell, q / 25.6 + drift.xy).xyz, b = texture(ripple, q / 1.6 + drift.zw).xyz, e = texture(swell, q.yx / scale.x + .3).xyz;
  vec2 s = a.xy * scale.y + b.xy * scale.z + e.yx * scale.w;
  s.y += (.0231 * cos(dot(q, vec2(.05, .42)) + phase.x) + .0248 * cos(dot(q, vec2(-.16, .71)) + phase.y)) * scale.y;
  s *= mix(.36, 1., smoothstep(.30, 1.05, at.z));
  if (crowd.y > 0.) s += smoothstep(.2, .8, at.z) * (ring(q, vec2(-.36, crowd.x), crowd.w) + ring(q, vec2(.36, crowd.x), crowd.w * 1.3 + 2.)) * crowd.y;
  vec3 n = normalize(vec3(-s.x, 1., -s.y)), d = normalize(vec3(at.x, at.y - height, at.z));
  float c = max(-dot(d, n), .02);
  vec3 r = reflect(d, n); r.y = abs(r.y);
  float f = .02 + .98 * pow(1. - c, 5.);
  vec3 sky = outside(normalize(r), 1.);
  if (crowd.y > 0. && at.z < crowd.x && r.z > .05) {
    float t = (crowd.x - at.z) / r.z; vec2 m = vec2((at.x + r.x * t + shift.x) / 1.28 + .5, (at.y + r.y * t + .028) / .44);
    if (m.x > 0. && m.x < 1. && m.y < 1.) sky = mix(sky, vec3(.00012, .00013, .00014), textureLod(folk, m, 1.).w * crowd.y);
  }
  vec3 col = mix(vec3(.00003, .00012, .00013), sky, f);
  col = mix(heaven(normalize(vec3(at.x, 0., at.z))), col, exp(-far / 11000.));
  o = vec4(film(col), 1.);
}`],
  deck: [HEAD + GRID + PILE + `
out vec3 at; out float far;
uniform vec2 shift; uniform float height, dip, plunge; uniform vec3 up, ahead;
void main(){
  float line = tan(dip), low = -sun.y / focal * 1.15, y = low * pow(1. - p.y, 1.6) - .0002;
  vec3 v = normalize(vec3((mix(-.08, 1.08, p.x) * size.x - sun.x) / focal, y, 1.)), d = vec3(v.x, dot(v, up), dot(v, ahead));
  float g = length(d.xz), t = max(-d.y / g, line * 1.00002), s = 6373000. * (t - sqrt(max(t * t - line * line, 0.)));
  vec2 q = d.xz / g * s;
  float gap = max(1.6 * pow(1. - p.y, .6) * -low / 320. * s / t, s * size.x / focal / 180.);
  float h = pile(textureLod(deck, (q + shift) / 6144., clamp(log2(gap / 6.), 0., 10.))).z * plunge * smoothstep(0., 700., s);
  at = vec3(q.x, h, q.y); far = s;
  vec3 c = vec3(q.x, 0., 0.) + (h - height - s * s / 12746000.) * up + q.y * ahead;
  gl_Position = c.z < 1. ? vec4(2., 2., 0., 1.) : vec4((c.xy / c.z * focal + sun) / size * 2. - 1., 0., 1.);
}`, HEAD + LENS + AIR + PILE + `
in vec3 at; in float far; out vec4 o;
uniform vec2 shift; uniform vec3 thaw; uniform float height, plunge; uniform vec4 shade;
void main(){
  vec2 q = at.xz + shift;
  vec4 a = pile(texture(deck, q / 6144.)), b = pile(texture(deck, mat2(.8, .6, -.6, .8) * q / 41000. + .31)), e = pile(texture(deck, mat2(.6, -.8, .8, .6) * q / 1730. + .13));
  vec3 n = normalize(vec3(-a.x - b.x * .8 - e.x * .35, 1., -a.y - b.y * .8 - e.y * .35)), d = normalize(vec3(at.x, at.y - height, at.z));
  float side = max(0., n.z * .8 + .12), edge = 1. - clamp(-dot(d, n) * 3.2, 0., 1.);
  float dusk = shade.w * smoothstep(1.2, .85, abs(at.x - shade.x) / shade.y) * smoothstep(shade.z + 120., shade.z - 60., at.z);
  vec3 lit = vec3(.0015, .0021, .0031) * (.45 + .55 * n.y) * mix(.5, 1.2, clamp(a.w * .6, 0., 1.)) * (.42 + .40 * b.w + .18 * e.w);
  lit += (vec3(.0135, .0088, .0060) * side * side + vec3(.005, .0034, .0025) * edge * edge) * (1. - dusk);
  float low = smoothstep(25., -75., at.y / max(plunge, .12));
  lit = mix(lit, vec3(.0021, .0028, .0040) * (1. - .35 * dusk), low * .6);
  lit *= mix(.62, 1., smoothstep(500., 2600., far));
  vec4 h = haze(normalize(vec3(at.x, -(height + far * far / 12746000.), at.z)));
  o = vec4(film(lit * exp(-h.w) + h.rgb + flare(gl_FragCoord.xy)), thaw.x * smoothstep(0., thaw.y, far) * (1. - thaw.z * smoothstep(.12, -.22, (b.w - 1.04) + .4 * (a.w - 1.04) + .2 * (e.w - 1.) + .20)));
}`],
};
