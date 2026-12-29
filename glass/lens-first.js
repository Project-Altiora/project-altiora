const GLASS_LIGHT = `
const vec3 LUMA = vec3(.2126, .7152, .0722);
float slab(vec2 p, vec4 s, float r) { vec2 b = s.zw * .5, q = abs(p - s.xy - b) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / max(k, .001); return min(a, b) - h * h * h * k / 6.; }
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
vec3 glass(vec2 p, float d, vec2 n, vec2 pixel, float night) {
  float band = shape.x, t = clamp(-d / band, 0., 1.), u = 1. - t, u2 = u * u, u4 = u2 * u2, h = pow(max(1. - u4, 0.), .25);
  float slope = shape.z * u2 * u / pow(max(1. - u4, .004), .75), sn = slope / sqrt(1. + slope * slope), lift = shape.y + band * shape.z * h;
  float mid = smoothstep(.30, .85, t), blur = mix(.4, 3.4, smoothstep(.02, .62, t)) + calmer * 1.6;
  vec3 back;
  if (t < 1.) {
    vec3 sum = vec3(0.), all = vec3(0.);
    float shake = grain(pixel) - .5, wide = shape.w * u * (1. - .6 * calmer);
    for (int i = 0; i < 7; i++) {
      float s = (float(i) + .5 + shake) / 7., k = 1.5 + wide * (s - .5) * 2.;
      vec3 hue = clamp(vec3(1.5 - abs(s * 4. - .7), 1.5 - abs(s * 4. - 2.), 1.5 - abs(s * 4. - 3.3)), 0., 1.);
      sum += crisp(p - n * lift * tan(asin(sn) - asin(sn / k)), blur) * hue;
      all += hue;
    }
    back = mix(sum / all, calm(p - n * lift * tan(asin(sn) - asin(sn / 1.5))), mid);
  } else back = calm(p);
  float luma = dot(back, LUMA), bright = dot(day, LUMA), dim = dot(dusk, LUMA), hold = mix(.3, 1., mid);
  float lit = max(mix(.05, .36, mid), clamp((.62 - luma) / max(bright - luma, .001), 0., .92) * hold);
  float sunk = max(mix(.08, .42, mid), clamp((luma - .34) / max(luma - dim, .001), 0., .92) * hold);
  vec3 col = mix(mix(back, day, lit), mix(back, dusk, sunk), night);
  float face = dot(n, vec2(cos(light), sin(light))), line = smoothstep(1.5, .25, -d), glow = u2 * u;
  float spark = pow(max(face, 0.), 3.) + .6 * pow(max(-face, 0.), 4.);
  col *= 1. - glow * (1. - min(spark, 1.)) * mix(.10, .16, night);
  col += glow * spark * mix(.10, .12, night);
  col += touch.z * exp(-dot(p - touch.xy, p - touch.xy) / 2600.) * mix(.10, .16, night);
  return clamp(mix(col, mix(vec3(1., .995, .98), vec3(1., .95, .9), night), line * mix(.22 + .78 * spark, .16 + .7 * spark, night)), 0., 1.);
}
`;
function createLens({ host, echo, look = {} }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lens';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
  if (!gl) return null;
  const COLS = 24, TILE = echo.tile, ROOM = 36;
  const L = { band: 23, deep: 18, rise: 0.75, split: 0.2, soft: 7, day: [1, 0.973, 0.941], dusk: [0.16, 0.06, 0.1], tones: new Float32Array(COLS), calmer: 0, light: -2.2, touch: [0, 0, 0], join: 18, shade: [0.12, 8, 14], ...look };
  const make = (f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\nout vec4 o;\n' + f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const at = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = gl.getUniformLocation(p, u.name); }
    return { p, at };
  };
  const soften = make(`uniform sampler2D s; uniform vec2 size, along; uniform vec4 from; uniform float lod;
void main() { vec2 at = from.xy + gl_FragCoord.xy / size * from.zw; vec4 c = vec4(0.); float w = 0.;
  for (int i = -8; i <= 8; i++) { float x = float(i) / 8. * 2.3, k = exp(-.5 * x * x); c += k * textureLod(s, at + along * x, lod); w += k; } o = c / w; }`);
  const pane = make(`uniform sampler2D ring, soft; uniform vec2 size, area; uniform vec4 from, shape, one, two; uniform vec3 day, dusk, touch, round_, shade; uniform float ratio, light, calmer, pad; uniform float tones[${COLS}];
vec3 crisp(vec2 p, float lod) { return textureLod(ring, from.xy + clamp(p / area, .001, .999) * from.zw, lod).rgb; }
float tone(float x) { float f = clamp(x / area.x * ${COLS}. - .5, 0., ${COLS - 1}. - .001); int i = int(f); return mix(tones[i], tones[i + 1], smoothstep(0., 1., f - float(i))); }
vec3 calm(vec2 p) { return textureLod(soft, clamp(p / area, .001, .999), 0.).rgb; }
${GLASS_LIGHT}
float field(vec2 p) { float a = slab(p, one, round_.x); return two.z > 0. ? melt(a, slab(p, two, round_.y), round_.z) : a; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / ratio - pad;
  float d = field(p), cover = clamp(.5 - d * ratio, 0., 1.), far = max(field(p - vec2(0., shade.y)) + 2., 0.), under = shade.x * exp(-far * far / (2. * shade.z * shade.z)) * (1. - cover);
  if (cover <= 0.) { o = vec4(vec3(.196, .078, .133) * under, under); return; }
  vec2 e = vec2(.5, 0.), n = vec2(field(p + e.xy) - field(p - e.xy), field(p + e.yx) - field(p - e.yx));
  float l = length(n);
  o = vec4(glass(p, d, l > .001 ? n / l : vec2(0., 1.), gl_FragCoord.xy, tone(p.x)), 1.) * cover + vec4(vec3(.196, .078, .133) * under, under); }`);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h, levels, repeat) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE); return t; };
  const aim = (w, h) => { const t = tex(w, h, 1), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const probe = aim(COLS, 1), pack = gl.createBuffer(), bytes = new Uint8Array(COLS * 4);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes.length, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  let W = 0, H = 0, ratio = 0, fine = 1, ring = null, RING = 0, a = null, z = null, x0 = 0, y0 = 0, fence = null, seen = null;
  const have = new Map();
  canvas.style.cssText = `position:absolute;left:${-ROOM}px;top:${-ROOM}px;z-index:-1;pointer-events:none`;
  host.prepend(canvas);
  function measure(w, h) {
    const b = host.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 3);
    x0 = b.left; y0 = b.top;
    w = Math.ceil(w || b.width); h = Math.ceil(h || b.height);
    if (w === W && h === H && k === ratio) return;
    const wide = w !== W || k !== ratio;
    W = w; H = h; ratio = k; fine = Math.min(k, 2);
    canvas.width = Math.round((W + 2 * ROOM) * ratio); canvas.height = Math.round((H + 2 * ROOM) * ratio);
    canvas.style.width = W + 2 * ROOM + 'px'; canvas.style.height = H + 2 * ROOM + 'px';
    const need = TILE * (Math.ceil(H / TILE) + 2);
    if (wide || need > RING) { if (ring) gl.deleteTexture(ring); RING = need; ring = tex(Math.round(W * fine), RING * fine, 5, true); have.clear(); }
    for (const s of [a, z]) if (s) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.f); }
    a = aim(Math.max(1, Math.round(W)), Math.max(1, Math.round(H))); z = aim(a.w, a.h);
  }
  const slot = (i) => ((i * TILE) % RING + RING) % RING / TILE;
  function tile(i) {
    const c = echo.paint(i, x0 + scrollX, W, fine);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ring);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, slot(i) * TILE * fine, gl.RGBA, gl.UNSIGNED_BYTE, c);
    have.set(slot(i), i);
  }
  function fill(ahead = 0) {
    const doc = scrollY + y0;
    let n = 0;
    for (let i = Math.floor(doc / TILE); i <= Math.floor((doc + H) / TILE); i++) if (have.get(slot(i)) !== i) { tile(i); n++; }
    if (!n && ahead) { const i = ahead > 0 ? Math.floor((doc + H) / TILE) + 1 : Math.floor(doc / TILE) - 1; if (i >= 0 && have.get(slot(i)) !== i) { tile(i); n = -1; } }
    if (n) gl.generateMipmap(gl.TEXTURE_2D);
    return n;
  }
  const run = (prog, target, set) => { const w = target ? target.w : canvas.width, h = target ? target.h : canvas.height; gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, w, h); set(prog.at); gl.uniform2f(prog.at.size, w, h); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function draw(one, two) {
    const from = [0, (scrollY + y0) / RING, 1, H / RING], whole = one || { x: 0, y: 0, w: W, h: H, r: H / 2 };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ring);
    run(soften, a, (u) => { gl.uniform1i(u.s, 0); gl.uniform4f(u.from, ...from); gl.uniform2f(u.along, L.soft / W, 0); gl.uniform1f(u.lod, Math.log2(Math.max(1, L.soft * 0.2875 * fine))); });
    gl.bindTexture(gl.TEXTURE_2D, a.t);
    run(soften, z, (u) => { gl.uniform4f(u.from, 0, 0, 1, 1); gl.uniform2f(u.along, 0, L.soft / H); gl.uniform1f(u.lod, 0); });
    if (!fence) {
      gl.bindTexture(gl.TEXTURE_2D, z.t);
      run(soften, probe, (u) => { gl.uniform4f(u.from, 0, (whole.y + whole.h / 2) / H, 1, 0); gl.uniform2f(u.along, 0, whole.h * 0.19 / H); gl.uniform1f(u.lod, 0); });
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.readPixels(0, 0, COLS, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, z.t);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ring);
    run(pane, null, (u) => {
      gl.uniform1i(u.ring, 0); gl.uniform1i(u.soft, 1); gl.uniform4f(u.from, ...from); gl.uniform2f(u.area, W, H); gl.uniform1f(u.ratio, ratio); gl.uniform1f(u.pad, ROOM);
      gl.uniform4f(u.one, whole.x, whole.y, whole.w, whole.h); gl.uniform4f(u.two, ...(two ? [two.x, two.y, two.w, two.h] : [0, 0, 0, 0])); gl.uniform3f(u.round_, whole.r, two ? two.r : 0, L.join);
      gl.uniform4f(u.shape, L.band, L.deep, L.rise, L.split); gl.uniform1fv(u.tones, L.tones); gl.uniform1f(u.calmer, L.calmer); gl.uniform1f(u.light, L.light); gl.uniform3f(u.day, ...L.day); gl.uniform3f(u.dusk, ...L.dusk); gl.uniform3f(u.touch, ...L.touch); gl.uniform3f(u.shade, ...L.shade);
    });
  }
  function sense() {
    if (!fence) return seen;
    const s = gl.clientWaitSync(fence, gl.SYNC_FLUSH_COMMANDS_BIT, 0);
    if (s !== gl.ALREADY_SIGNALED && s !== gl.CONDITION_SATISFIED) return null;
    gl.deleteSync(fence); fence = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    seen = Array.from({ length: COLS }, (_, i) => (bytes[i * 4] * .2126 + bytes[i * 4 + 1] * .7152 + bytes[i * 4 + 2] * .0722) / 255);
    return seen;
  }
  measure();
  return { canvas, draw, measure, fill, sense, look: L, COLS, forget: () => have.clear() };
}
