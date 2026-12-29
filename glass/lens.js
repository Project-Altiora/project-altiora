const LENS = `
float outline(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec2 outward(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; vec2 s = vec2(p.x < 0. ? -1. : 1., p.y < 0. ? -1. : 1.); return s * (q.x > 0. && q.y > 0. ? normalize(q) : q.x > q.y ? vec2(1., 0.) : vec2(0., 1.)); }
`;
function createLens({ host, echo, look = {} }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lens';
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
  if (!gl) return null;
  const L = { band: 0.44, deep: 0.7, rise: 0.75, split: 0.2, ior: 1.5, blur: 7.5, tint: [1, 0.973, 0.941], dark: 0, floor: 0.34, ...look };
  const V = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}', H = '#version 300 es\nprecision highp float;\nout vec4 o;\n';
  const make = (f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, H + f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); at[u.name] = gl.getUniformLocation(p, u.name); }
    return { p, at };
  };
  const soften = make(`uniform sampler2D s; uniform vec2 size, step_, area; uniform vec4 from; uniform float wide;
void main(){ vec2 at = gl_FragCoord.xy / size; vec4 c = vec4(0.); float w = 0.;
 for (int i = -6; i <= 6; i++) { float x = float(i) / 6. * 2.2, k = exp(-.5 * x * x); c += k * texture(s, from.xy + at * from.zw + step_ * x * wide); w += k; } o = c / w; }`);
  const pane = make(`uniform sampler2D ring, soft; uniform vec2 size, area; uniform vec4 from, rect; uniform float ratio, r, band, deep, rise, split, ior, night, light, floor_; uniform vec3 tint;
${LENS}
const vec3 LUM = vec3(.2126, .7152, .0722);
vec3 crisp(vec2 p){ return texture(ring, from.xy + p / area * from.zw).rgb; }
vec3 calm(vec2 p){ return texture(soft, p / area).rgb; }
float hash(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
 vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / ratio, c = rect.xy + rect.zw * .5, q = p - c, b = rect.zw * .5;
 float d = outline(q, b, r); vec2 n = outward(q, b, r);
 float cover = clamp(.5 - d * ratio, 0., 1.); if (cover <= 0.) { o = vec4(0.); return; }
 float t = clamp(-d / band, 0., 1.), u = 1. - t, u2 = u * u, u4 = u2 * u2, h = pow(max(1. - u4, 0.), .25);
 float slope = rise * u2 * u / pow(max(1. - u4, .004), .75);
 float sn = slope / sqrt(1. + slope * slope), mid = smoothstep(.18, .62, t);
 vec3 back;
 if (t < 1.) {
  vec3 sum = vec3(0.), w = vec3(0.); float shake = hash(gl_FragCoord.xy) - .5;
  for (int i = 0; i < 7; i++) {
   float s = (float(i) + .5 + shake) / 7., k = ior + split * (s - .5) * 2. * u;
   float bend = (deep + band * rise * h) * tan(asin(sn) - asin(sn / k));
   vec2 at = clamp(p - n * bend, rect.xy + .5, rect.xy + rect.zw - .5);
   vec3 band3 = clamp(vec3(1.5 - abs(s * 4. - .7), 1.5 - abs(s * 4. - 2.), 1.5 - abs(s * 4. - 3.3)), 0., 1.);
   sum += mix(crisp(at), calm(at), mid) * band3; w += band3;
  }
  back = sum / w;
 } else back = calm(p);
 float lum = dot(back * back, LUM), full = dot(tint * tint, LUM);
 float veil = mix(mix(.04, .34, mid), mix(.10, .46, mid), night);
 float need = night > .5 ? (lum - floor_) / max(lum - full, .001) : (floor_ - lum) / max(full - lum, .001);
 veil = max(veil, clamp(need, 0., .86) * mix(.25, 1., mid));
 vec3 col = mix(back, tint, veil);
 vec2 l1 = vec2(cos(light), sin(light));
 float face = dot(n, l1), line = smoothstep(1.5, .25, -d), glow = u2 * u;
 float spark = pow(max(face, 0.), 3.) + .6 * pow(max(-face, 0.), 4.);
 col *= 1. - glow * (1. - min(spark, 1.)) * mix(.10, .16, night);
 col += glow * spark * mix(.10, .12, night);
 col = mix(col, mix(vec3(1., .995, .98), vec3(1., .95, .9), night), line * mix(.22 + .78 * spark, .16 + .7 * spark, night));
 o = vec4(clamp(col, 0., 1.), 1.) * cover; }`);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h, repeat) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); return t; };
  const aim = (w, h) => { const t = tex(w, h), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const TILE = 256;
  let W = 0, HGT = 0, ratio = 1, fine = 1, ring = null, RING = 0, a = null, z = null, have = new Map(), x0 = 0, y0 = 0, rect = null, light = -2.2;
  canvas.style.cssText = 'position:absolute;left:0;top:0;z-index:-1;pointer-events:none';
  host.prepend(canvas);
  function measure() {
    const b = host.getBoundingClientRect();
    ratio = Math.min(devicePixelRatio || 1, 3); fine = Math.min(ratio, 2);
    x0 = b.left; y0 = b.top; W = b.width; HGT = b.height; rect = [0, 0, W, HGT];
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(HGT * ratio);
    canvas.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${HGT}px;z-index:-1;pointer-events:none`;
    RING = TILE * Math.max(2, Math.ceil(HGT / TILE) + 1);
    if (ring) gl.deleteTexture(ring);
    ring = tex(Math.round(W * fine), RING * fine, true);
    for (const s of [a, z]) if (s) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.f); }
    const sw = Math.max(1, Math.round(W * fine / 2)), sh = Math.max(1, Math.round(HGT * fine / 2));
    a = aim(sw, sh); z = aim(sw, sh); have.clear();
  }
  function fill(doc) {
    let painted = 0;
    for (let i = Math.floor(doc / TILE); i <= Math.floor((doc + HGT) / TILE); i++) {
      const slot = ((i * TILE) % RING + RING) % RING / TILE;
      if (have.get(slot) === i) continue;
      const c = echo.paint(x0, i * TILE - scrollY, W, TILE, fine);
      gl.bindTexture(gl.TEXTURE_2D, ring);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, slot * TILE * fine, gl.RGBA, gl.UNSIGNED_BYTE, c);
      have.set(slot, i); painted++;
    }
    return painted;
  }
  function draw() {
    const doc = scrollY + y0, n = fill(doc), from = [0, doc / RING, 1, HGT / RING];
    const go = (prog, target, set) => { gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); const w = target ? target.w : canvas.width, h = target ? target.h : canvas.height; gl.viewport(0, 0, w, h); set(prog.at); gl.uniform2f(prog.at.size, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ring);
    go(soften, a, (u) => { gl.uniform1i(u.s, 0); gl.uniform4f(u.from, ...from); gl.uniform2f(u.step_, 1 / W, 0); gl.uniform1f(u.wide, L.blur); });
    gl.bindTexture(gl.TEXTURE_2D, a.t);
    go(soften, z, (u) => { gl.uniform1i(u.s, 0); gl.uniform4f(u.from, 0, 0, 1, 1); gl.uniform2f(u.step_, 0, 1 / HGT); gl.uniform1f(u.wide, L.blur); });
    gl.bindTexture(gl.TEXTURE_2D, ring); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, z.t);
    go(pane, null, (u) => {
      gl.uniform1i(u.ring, 0); gl.uniform1i(u.soft, 1); gl.uniform4f(u.from, ...from); gl.uniform2f(u.area, W, HGT); gl.uniform4f(u.rect, ...rect); gl.uniform1f(u.ratio, ratio);
      gl.uniform1f(u.r, HGT / 2); gl.uniform1f(u.band, L.band * HGT); gl.uniform1f(u.deep, L.deep * HGT / 2); gl.uniform1f(u.rise, L.rise); gl.uniform1f(u.split, L.split); gl.uniform1f(u.ior, L.ior); gl.uniform1f(u.night, L.dark); gl.uniform1f(u.floor_, L.floor); gl.uniform1f(u.light, light + scrollY / 900); gl.uniform3f(u.tint, ...L.tint);
    });
    return n;
  }
  measure();
  return { canvas, draw, measure, look: L, forget: () => have.clear() };
}
