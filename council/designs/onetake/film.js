const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;
const LENS = `
uniform vec2 size, sun;
uniform float focal, gain;
uniform vec4 star;
vec3 ray(vec2 p){ return normalize(vec3((p - sun) / focal, 1.)); }
vec3 flare(vec2 p){
  vec2 q = (p - sun - vec2(0., star.x * focal)) / focal;
  float a = dot(q, q);
  return star.y * vec3(1., .80, .56) * (.9 / pow(1. + a / .00006, 1.6) + .010 / pow(1. + a / .0035, 1.3));
}
vec3 film(vec3 c){
  c = mat3(.842479062, .0423282422, .0423756549, .0784336, .878468636, .0784336, .0792237451, .0791661274, .879142973) * max(c * gain, 1e-9);
  vec3 v = clamp((log2(c) + 12.47393) / 16.5, 0., 1.), w = v * v, z = w * w;
  v = 15.5 * z * w - 40.14 * z * v + 31.96 * z - 6.868 * w * v + .4298 * w + .1191 * v - .00232;
  v = pow(clamp(v, 0., 1.), vec3(1.3));
  v = mix(vec3(dot(v, vec3(.2126, .7152, .0722))), v, 1.16);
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
  vec3 grey = vec3(.00050, .00064, .00082) * exp(-2.1 * (thick - .35)) * (1. + .5 * side.y);
  grey += glow * (.02 + .12 * exp(-max(edge - far, 0.) / (roof.w * .3)) * (.35 + a.g));
  return mix(sky, grey, cover * .985);
}
`;
const MURK = `
uniform vec4 murk;
vec3 mist(vec3 v, float t){
  float k = murk.z * murk.z;
  vec3 c = mix(vec3(.00052, .00066, .00084), vec3(.0030, .0040, .0056), k) * (.86 + .34 * v.y) * (.72 + .56 * t);
  return c + vec3(.034, .019, .0105) * k * murk.z * (.16 * pow(max(v.z, 0.), 3.) + .84 * pow(max(v.z, 0.), 40.));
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
const QUADS = {
  env: HEAD + AIR + ROOF + `
in vec2 uv; out vec4 o;
uniform sampler2D foot; uniform vec4 stand;
void main(){
  vec2 p = uv * 2. - 1.; float q = min(dot(p, p), 1.);
  float s = (-6. * q + sqrt(max(0., 36. * q * q - 4. * (1. + 9. * q) * (q - 1.)))) / (2. * (1. + 9. * q));
  vec2 w = p / max(length(p), 1e-4) * sqrt(max(0., 1. - s * s));
  vec3 d = normalize(vec3(w.x, s, w.y)), c = under(d);
  if (d.z > .1) {
    vec2 at = vec2(d.x, d.y) / d.z * stand.x - vec2(stand.y, 0.), m = vec2(at.x / 3200. + .5, (at.y + 10.) / 650.);
    if (m.x > 0. && m.x < 1. && m.y < 1.) c = mix(c, vec3(.00016, .00021, .00027), texture(foot, m).b * smoothstep(540., 440., at.y));
  }
  o = vec4(c, 1.);
}`,
  low: HEAD + LENS + AIR + ROOF + MURK + OUT + LAP + `
in vec2 uv; out vec4 o;
uniform sampler2D swell, ripple;
uniform float depth, index, inner;
uniform vec3 up, ahead, fade;
uniform vec4 drift;
uniform vec2 shift;
vec3 water(vec3 d){
  float f = max(0., dot(d, vec3(0., up.z, up.y)));
  return vec3(.09, .60, .52) * inner * (.10 + .9 * exp(2.4 * (d.y - .55)) + 2.6 * pow(f, 14.));
}
vec3 below(vec3 v){
  vec3 d = vec3(v.x, dot(v, up), dot(v, ahead)), c = water(d);
  if (d.y > .002) {
    float t = depth / d.y; vec2 p = d.xz * t + shift;
    vec3 a = texture(swell, p / 25.6 + drift.xy).xyz, b = texture(ripple, p / 1.6 + drift.zw).xyz;
    vec3 n = normalize(vec3(-(a.x + b.x), 1., -(a.y + b.y))), back = reflect(d, n);
    float ci = dot(d, n), k = 1. - index * index * (1. - ci * ci);
    back.y = -abs(back.y);
    vec3 seen = water(back);
    if (k > 0.) {
      float ct = sqrt(k), rs = (index * ci - ct) / (index * ci + ct), rp = (ci - index * ct) / (ci + index * ct);
      seen = mix(outside(index * d + (ct - index * ci) * n, 0.), seen, .5 * (rs * rs + rp * rp));
    }
    vec3 keep = exp(-fade * t);
    c = seen * keep + c * (1. - keep);
  }
  return c;
}
void main(){
  vec3 v = ray(gl_FragCoord.xy), c;
  float w = lap(gl_FragCoord.xy);
  if (w < 0.) c = below(v);
  else {
    float t = texture(roofs, v.xy * .22 + vec2(.1, murk.w * .11)).r * .6 + texture(roofs, v.yx * .5 + vec2(murk.w * .23, .4)).b * .4;
    vec3 d = vec3(v.x, abs(v.y), v.z);
    c = under(d);
    vec3 m = mist(v, t);
    float a = v.y > 0. ? murk.x : murk.y;
    c = mix(m, c, exp(-a / max(abs(v.y), .02)));
  }
  o = vec4(film(c + flare(gl_FragCoord.xy)), 1.);
}`,
  open: HEAD + LENS + AIR + MURK + `
in vec2 uv; out vec4 o;
uniform sampler2D roofs;
uniform vec3 up, ahead;
void main(){
  vec3 v = ray(gl_FragCoord.xy), d = vec3(v.x, dot(v, up), dot(v, ahead));
  float t = texture(roofs, v.xy * .22 + vec2(.1, murk.w * .11)).r * .6 + texture(roofs, v.yx * .5 + vec2(murk.w * .23, .4)).b * .4;
  float e = asin(clamp(d.y, -1., 1.)) + sphere.x;
  vec3 c = heaven(d) + vec3(1., .78, .5) * 50. * star.z * smoothstep(.00490, .00445, length((gl_FragCoord.xy - sun) / focal - vec2(0., star.x)));
  float a = e > 0. ? murk.x / max(e + .4 * (t - .5) * murk.x, .012) : 9.;
  c = mix(mist(v, t), c, exp(-a));
  o = vec4(film(c + flare(gl_FragCoord.xy)), 1.);
}`,
  globe: HEAD + LENS + AIR + `
in vec2 uv; out vec4 o;
uniform sampler2D planet, deck;
uniform vec3 up, ahead;
uniform vec2 shift, near;
uniform float rise;
void main(){
  vec3 v = ray(gl_FragCoord.xy), d = vec3(v.x, dot(v, up), dot(v, ahead));
  float k = 1. + rise, q = rise * (2. + rise), b = -d.y * k, disc = b * b - q;
  vec3 c;
  if (d.y < 0. && disc > 0.) {
    float t = q / (b + sqrt(disc));
    vec3 n = vec3(d.x * t, k + d.y * t, d.z * t);
    vec2 m = n.xz * sqrt(2. / (1. + n.y));
    vec4 a = texture(planet, (m + shift) / 1.6 + .5);
    float f = texture(deck, m * 6371. / 49.).w * .5 + texture(deck, m.yx * 6371. / 330.).w * .5;
    float cloud = mix(a.r, a.r * .7 + .3 * f, near.x), g = pow(a.g, 2.4) * 14. * near.y;
    vec3 moon = vec3(.00020, .00029, .00042) * (.10 + cloud) * (.4 + .6 * max(0., dot(n, vec3(-.53, .82, .21))));
    vec3 sky = vec3(.0013, .0018, .0027) * near.x * (.35 + .65 * cloud);
    vec4 h = haze(d);
    c = (moon + sky + vec3(1., .55, .21) * g * .022 * (1. - .75 * a.r)) * exp(-h.w) + h.rgb;
  } else {
    float e = asin(clamp(d.y, -1., 1.)) + sphere.x;
    c = heaven(d) * smoothstep(1.02 * sphere.y, .8 * sphere.y, e);
    c += vec3(1., .9, .76) * 50. * star.z * smoothstep(.00490, .00445, length((gl_FragCoord.xy - sun) / focal - vec2(0., star.x)));
  }
  o = vec4(film(c + flare(gl_FragCoord.xy)), 1.);
}`,
  rock: HEAD + LENS + AIR + MURK + `
in vec2 uv; out vec4 o;
uniform sampler2D cliff, roofs;
uniform vec3 up, ahead, dim, lit;
uniform vec4 stand, part, veil;
uniform vec2 shift;
void main(){
  vec3 v = ray(gl_FragCoord.xy), d = vec3(v.x, dot(v, up), dot(v, ahead));
  float t = stand.x / d.z; vec2 at = vec2(d.x * t - stand.y + shift.x, stand.z + d.y * t), m = (at - part.xy) / part.zw;
  if (d.z < .1 || m.x < 0. || m.x > 1. || m.y < 0. || m.y > 1.) discard;
  vec4 a = texture(cliff, m);
  float n = texture(roofs, at / 1900. + .2).b - .5;
  float cover = a.b * smoothstep(veil.x, veil.y, at.y + n * 150.);
  if (cover < .004) discard;
  vec3 c = dim * a.r * a.r + lit * a.g * a.g;
  vec3 thick = veil.y > veil.x ? haze(normalize(vec3(d.x, -.06, d.z))).rgb : heaven(normalize(vec3(d.x, .01, d.z)));
  c = mix(thick, c, exp(-t / stand.w));
  float s = v.y > 0. ? murk.x : murk.y;
  c = mix(mist(v, .5), c, exp(-s * t / 90.));
  o = vec4(film(c + flare(gl_FragCoord.xy)), cover);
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
  vec4 a = texture(drops, p * 1.15 + vec2(.31, wet.z)), b = texture(drops, vec2(p.x * .9, p.y * .22 + wet.z * 2.));
  float drop = smoothstep(wet.x, wet.x + .06, a.z), film1 = wet.y * exp(-w / .16);
  vec2 n = (a.xy * 2. - 1.), s = vec2((b.w - .5) * 2., 0.);
  vec3 d1 = normalize(v + vec3(-n.x * 1.1, -n.y * 1.0 + .1, 0.)), d2 = normalize(v + vec3(s.x * .35 * film1, -.5 * exp(-w / .018) - .12 * film1, 0.));
  float edge = dot(n, n);
  vec3 c = mix(scene(d2), scene(d1) * (1.05 - .75 * smoothstep(.55, 1., edge)), drop);
  float cover = max(drop, clamp(film1 * (.25 + 1.3 * abs(s.x)) + exp(-w / .014), 0., 1.));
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
}`, HEAD + LENS + AIR + MURK + OUT + LAP + `
in vec3 at; in float far; out vec4 o;
uniform sampler2D swell, ripple;
uniform float height, plunge; uniform vec4 drift, phase, scale; uniform vec2 shift;
void main(){
  if (lap(gl_FragCoord.xy) < 0.) discard;
  vec2 q = at.xz + shift;
  vec3 a = texture(swell, q / 25.6 + drift.xy).xyz, b = texture(ripple, q / 1.6 + drift.zw).xyz, e = texture(swell, q.yx / scale.x + .3).xyz;
  vec2 s = a.xy * scale.y + b.xy * scale.z + e.yx * scale.w;
  s.y += (.0231 * cos(dot(q, vec2(.05, .42)) + phase.x) + .0248 * cos(dot(q, vec2(-.16, .71)) + phase.y)) * scale.y;
  vec3 n = normalize(vec3(-s.x, 1., -s.y)), d = normalize(vec3(at.x, at.y - height, at.z));
  float c = max(-dot(d, n), .02);
  vec3 r = reflect(d, n); r.y = abs(r.y);
  float f = .02 + .98 * pow(1. - c, 5.);
  vec3 col = mix(vec3(.00002, .00009, .00010), outside(normalize(r), 1.), f);
  col = mix(heaven(normalize(vec3(at.x, 0., at.z))), col, exp(-far / 11000.));
  vec3 v = ray(gl_FragCoord.xy);
  col = mix(mist(v, .5), col, exp(-murk.y / max(-d.y, .02)));
  o = vec4(film(col + flare(gl_FragCoord.xy)), 1.);
}`],
  deck: [HEAD + GRID + `
out vec3 at; out float far;
uniform sampler2D deck; uniform vec2 shift; uniform float height, dip, plunge; uniform vec3 up, ahead;
void main(){
  float line = tan(dip), low = -sun.y / focal * 1.15, y = low * pow(1. - p.y, 1.6) - .0002;
  vec3 v = normalize(vec3((mix(-.08, 1.08, p.x) * size.x - sun.x) / focal, y, 1.)), d = vec3(v.x, dot(v, up), dot(v, ahead));
  float g = length(d.xz), t = max(-d.y / g, line * 1.00002), s = 6373000. * (t - sqrt(max(t * t - line * line, 0.)));
  vec2 q = d.xz / g * s;
  float gap = max(1.6 * pow(1. - p.y, .6) * -low / 320. * s / t, s * size.x / focal / 180.);
  float h = textureLod(deck, (q + shift) / 6144., clamp(log2(gap / 6.), 0., 10.)).z * plunge * smoothstep(0., 700., s);
  at = vec3(q.x, h, q.y); far = s;
  vec3 c = vec3(q.x, 0., 0.) + (h - height - s * s / 12746000.) * up + q.y * ahead;
  gl_Position = c.z < 1. ? vec4(2., 2., 0., 1.) : vec4((c.xy / c.z * focal + sun) / size * 2. - 1., 0., 1.);
}`, HEAD + LENS + AIR + MURK + `
in vec3 at; in float far; out vec4 o;
uniform sampler2D deck; uniform vec2 shift, thaw; uniform float height;
void main(){
  vec4 a = texture(deck, (at.xz + shift) / 6144.), b = texture(deck, (at.zx + shift.yx) / 41000. + .31);
  vec3 n = normalize(vec3(-a.x - b.x * .8, 1., -a.y - b.y * .8)), d = normalize(vec3(at.x, at.y - height, at.z));
  float side = max(0., n.z * .8 + .12), edge = 1. - clamp(-dot(d, n) * 3.2, 0., 1.);
  vec3 lit = vec3(.0016, .0022, .0032) * (.45 + .55 * n.y) * mix(.55, 1.25, clamp(a.w * .6, 0., 1.)) * (.75 + .35 * b.w);
  lit += vec3(.0135, .0088, .0060) * side * side + vec3(.005, .0034, .0025) * edge * edge;
  vec4 h = haze(normalize(vec3(at.x, -(height + far * far / 12746000.), at.z)));
  vec3 c = lit * exp(-h.w) + h.rgb;
  o = vec4(film(c + flare(gl_FragCoord.xy)), thaw.x * smoothstep(0., thaw.y, far));
}`],
};
