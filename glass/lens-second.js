const GLASS_LIGHT = `
const vec3 LUMA = vec3(.2126, .7152, .0722);
vec3 slab(vec2 p, vec4 s, float r) {
  vec2 b = s.zw * .5, c = p - s.xy - b, q = abs(c) - b + r, w = vec2(c.x < 0. ? -1. : 1., c.y < 0. ? -1. : 1.);
  if (q.x > 0. && q.y > 0.) { float l = length(q); return vec3(l - r, w * q / max(l, .001)); }
  return q.x > q.y ? vec3(q.x - r, w.x, 0.) : vec3(q.y - r, 0., w.y);
}
vec3 melt(vec3 a, vec3 b, float k) {
  float h = clamp(.5 + .5 * (b.x - a.x) / k, 0., 1.);
  return vec3(mix(b.x, a.x, h) - k * h * (1. - h), normalize(mix(b.yz, a.yz, h) + 1e-4));
}
vec3 glass(vec2 p, vec3 f, float night) {
  float t = clamp(-f.x / shape.x, 0., 1.), u = 1. - t, mid = smoothstep(.30, .85, t);
  vec2 n = f.yz;
  vec3 k = texture(bends, vec2(t, .5)).rgb * shape.y, back;
  if (t > .985) back = calm(p);
  else {
    float lod = mix(.3, 3.2, smoothstep(.02, .62, t)) + calmer * 1.6;
    if (u > .42 && calmer < .9) {
      vec3 a = crisp(p - n * k.r, lod), b = crisp(p - n * mix(k.r, k.g, .5), lod), c = crisp(p - n * k.g, lod), d = crisp(p - n * mix(k.g, k.b, .5), lod), e = crisp(p - n * k.b, lod);
      back = vec3((a.r * 2. + b.r * 1.5 + c.r * .5) * .25, (b.g + c.g * 2. + d.g) * .25, (c.b * .5 + d.b * 1.5 + e.b * 2.) * .25);
      back = mix(c, back, smoothstep(.42, .5, u));
    } else back = crisp(p - n * k.g, lod);
    if (mid > 0.) back = mix(back, calm(p - n * k.g), mid);
  }
  float luma = dot(back, LUMA), hold = mix(.3, 1., mid);
  float lit = max(mix(.05, .36, mid), clamp((.62 - luma) / max(rims.x - luma, .001), 0., .92) * hold);
  float sunk = max(mix(.08, .42, mid), clamp((luma - .34) / max(luma - rims.y, .001), 0., .92) * hold);
  vec3 col = mix(mix(back, day, lit), mix(back, dusk, sunk), night);
  float face = dot(n, sun), line = smoothstep(1.5, .25, -f.x), glow = u * u * u, front = max(face, 0.), rear = max(-face, 0.);
  float spark = front * front * front + .6 * rear * rear * rear * rear;
  col *= 1. - glow * (1. - min(spark, 1.)) * mix(.10, .16, night);
  col += glow * spark * mix(.10, .12, night);
  vec2 z = p - touch.xy;
  col += touch.z * exp(-dot(z, z) / 2600.) * mix(.10, .16, night);
  return clamp(mix(col, mix(vec3(1., .995, .98), vec3(1., .95, .9), night), line * mix(.22 + .78 * spark, .16 + .7 * spark, night)), 0., 1.);
}
`;
function bendTable(rise, split, thick, size = 128) {
  const out = new Float32Array(size * 4);
  for (let i = 0; i < size; i++) {
    const u = 1 - (i + .5) / size, u4 = u ** 4, h = Math.max(1 - u4, 0) ** .25, slope = rise * u ** 3 / Math.max(1 - u4, .004) ** .75, sn = slope / Math.sqrt(1 + slope * slope), lift = thick + rise * h;
    [-1, 0, 1].forEach((c, k) => { out[i * 4 + k] = lift * Math.tan(Math.asin(sn) - Math.asin(sn / (1.5 + split * c * u))); });
  }
  return out;
}
function createLens({ host, echo, look = {} }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lens';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
  if (!gl) return null;
  const COLS = 24, TILE = echo.tile, ROOM = 30, SOFT = .5;
  const L = { band: 23, thick: .78, rise: .75, split: .2, soft: 7, day: [1, .973, .941], dusk: [.16, .06, .1], tones: new Float32Array(COLS), calmer: 0, light: -2.2, touch: [0, 0, 0], join: 18, shade: [.12, 7, 10], most: 2, ...look };
  const make = (f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\nout vec4 o;\n' + f]]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = gl.getUniformLocation(p, u.name); }
    return { p, at };
  };
  const soften = make(`uniform sampler2D s; uniform vec2 size, along; uniform vec4 from; uniform float lod;
const float K[5] = float[5](.2270, .1946, .1216, .0541, .0162);
void main() { vec2 at = from.xy + gl_FragCoord.xy / size * from.zw; vec3 c = textureLod(s, at, lod).rgb * K[0];
  for (int i = 1; i < 5; i++) { vec2 d = along * float(i) * .5; c += (textureLod(s, at + d, lod).rgb + textureLod(s, at - d, lod).rgb) * K[i]; } o = vec4(c, 1.); }`);
  const pane = make(`uniform sampler2D ring, soft, bends; uniform vec2 size, area, sun, rims; uniform vec4 from, one, two; uniform vec3 shape, day, dusk, touch, round_, shade; uniform float ratio, calmer, pad; uniform float tones[${COLS}];
vec3 crisp(vec2 p, float lod) { return textureLod(ring, from.xy + clamp(p / area, .001, .999) * from.zw, lod).rgb; }
vec3 calm(vec2 p) { return textureLod(soft, clamp(p / area, .001, .999), 0.).rgb; }
float tone(float x) { float f = clamp(x / area.x * ${COLS}. - .5, 0., ${COLS - 1}. - .001); int i = int(f); return mix(tones[i], tones[i + 1], smoothstep(0., 1., f - float(i))); }
${GLASS_LIGHT}
vec3 field(vec2 p) { vec3 a = slab(p, one, round_.x); return two.z > 0. ? melt(a, slab(p, two, round_.y), round_.z) : a; }
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / ratio - pad;
  vec3 f = field(p);
  float cover = clamp(.5 - f.x * ratio, 0., 1.);
  if (cover < 1.) {
    float far = max(field(p - vec2(0., shade.y)).x + 2., 0.), under = shade.x * exp(-far * far / (2. * shade.z * shade.z)) * (1. - cover);
    o = vec4(vec3(.196, .078, .133) * under, under);
    if (cover <= 0.) return;
  } else o = vec4(0.);
  o += vec4(glass(p, f, tone(p.x)), 1.) * cover; }`);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = (w, h, levels, repeat, kind = gl.RGBA8) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels, kind, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return t;
  };
  const aim = (w, h) => { const t = tex(w, h, 1), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const bends = tex(128, 1, 1, false, gl.RGBA16F);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 1, gl.RGBA, gl.FLOAT, bendTable(L.rise, L.split, L.thick));
  const probe = aim(COLS, 1), pack = gl.createBuffer(), bytes = new Uint8Array(COLS * 4);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes.length, gl.STREAM_READ);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  let W = 0, H = 0, ratio = 0, fine = 1, ring = null, RING = 0, a = null, z = null, x0 = 0, y0 = 0, fence = null, seen = null;
  const have = new Map();
  canvas.style.cssText = `position:absolute;left:${-ROOM}px;top:${-ROOM}px;z-index:-1;pointer-events:none`;
  host.prepend(canvas);
  function measure(w, h) {
    const b = host.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, L.most);
    x0 = b.left;
    y0 = b.top;
    w = Math.ceil(w || b.width);
    h = Math.ceil(h || b.height);
    if (w === W && h === H && k === ratio) return;
    const wide = w !== W || k !== ratio;
    W = w; H = h; ratio = k; fine = Math.min(k, 2);
    canvas.width = Math.round((W + 2 * ROOM) * ratio);
    canvas.height = Math.round((H + 2 * ROOM) * ratio);
    canvas.style.width = W + 2 * ROOM + 'px';
    canvas.style.height = H + 2 * ROOM + 'px';
    const need = TILE * (Math.ceil(H / TILE) + 3);
    if (wide || need > RING) { if (ring) gl.deleteTexture(ring); RING = need; ring = tex(Math.round(W * fine), RING * fine, 5, true); have.clear(); }
    for (const s of [a, z]) if (s) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.f); }
    a = aim(Math.max(1, Math.round(W * SOFT)), Math.max(1, Math.round(H * SOFT)));
    z = aim(a.w, a.h);
  }
  const slot = (i) => ((i * TILE) % RING + RING) % RING / TILE;
  function tile(i) {
    const c = echo.paint(i, x0 + scrollX, W, fine);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ring);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, slot(i) * TILE * fine, gl.RGBA, gl.UNSIGNED_BYTE, c);
    have.set(slot(i), i);
  }
  function fill(ahead = 0, tall = H) {
    const doc = scrollY + y0, first = Math.floor(doc / TILE), last = Math.floor((doc + tall) / TILE);
    let n = 0;
    for (let i = first; i <= last; i++) if (have.get(slot(i)) !== i) { tile(i); n++; }
    if (!n && ahead) { const i = ahead > 0 ? last + 1 : first - 1; if (i >= 0 && have.get(slot(i)) !== i) { tile(i); n = -1; } }
    if (n) gl.generateMipmap(gl.TEXTURE_2D);
    return n;
  }
  function run(prog, target, set) {
    const w = target ? target.w : canvas.width, h = target ? target.h : canvas.height;
    gl.useProgram(prog.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null);
    gl.viewport(0, 0, w, h);
    set(prog.at);
    gl.uniform2f(prog.at.size, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const bright = (c) => c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
  function draw(one, two, ask) {
    const from = [0, (scrollY + y0) / RING, 1, H / RING], whole = one || { x: 0, y: 0, w: W, h: H, r: H / 2 };
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ring);
    run(soften, a, (u) => { gl.uniform1i(u.s, 0); gl.uniform4f(u.from, ...from); gl.uniform2f(u.along, L.soft / W, 0); gl.uniform1f(u.lod, Math.log2(Math.max(1, L.soft * .5 * fine))); });
    gl.bindTexture(gl.TEXTURE_2D, a.t);
    run(soften, z, (u) => { gl.uniform4f(u.from, 0, 0, 1, 1); gl.uniform2f(u.along, 0, L.soft / H); gl.uniform1f(u.lod, 0); });
    if (ask && !fence) {
      gl.bindTexture(gl.TEXTURE_2D, z.t);
      run(soften, probe, (u) => { gl.uniform4f(u.from, 0, (whole.y + whole.h / 2) / H, 1, 0); gl.uniform2f(u.along, 0, whole.h * .19 / H); });
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
      gl.readPixels(0, 0, COLS, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    }
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, bends);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, z.t);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ring);
    run(pane, null, (u) => {
      gl.uniform1i(u.ring, 0);
      gl.uniform1i(u.soft, 1);
      gl.uniform1i(u.bends, 2);
      gl.uniform4f(u.from, ...from);
      gl.uniform2f(u.area, W, H);
      gl.uniform1f(u.ratio, ratio);
      gl.uniform1f(u.pad, ROOM);
      gl.uniform4f(u.one, whole.x, whole.y, whole.w, whole.h);
      gl.uniform4f(u.two, ...(two ? [two.x, two.y, two.w, two.h] : [0, 0, 0, 0]));
      gl.uniform3f(u.round_, whole.r, two ? two.r : 0, L.join);
      gl.uniform3f(u.shape, L.band, L.band, 0);
      gl.uniform1fv(u.tones, L.tones);
      gl.uniform1f(u.calmer, L.calmer);
      gl.uniform2f(u.sun, Math.cos(L.light), Math.sin(L.light));
      gl.uniform2f(u.rims, bright(L.day), bright(L.dusk));
      gl.uniform3f(u.day, ...L.day);
      gl.uniform3f(u.dusk, ...L.dusk);
      gl.uniform3f(u.touch, ...L.touch);
      gl.uniform3f(u.shade, ...L.shade);
    });
  }
  function sense() {
    if (!fence) return seen;
    const s = gl.clientWaitSync(fence, gl.SYNC_FLUSH_COMMANDS_BIT, 0);
    if (s !== gl.ALREADY_SIGNALED && s !== gl.CONDITION_SATISFIED) return null;
    gl.deleteSync(fence);
    fence = null;
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    seen = Array.from({ length: COLS }, (_, i) => bright([bytes[i * 4], bytes[i * 4 + 1], bytes[i * 4 + 2]]) / 255);
    return seen;
  }
  measure();
  return { canvas, draw, measure, fill, sense, look: L, COLS, forget: () => have.clear() };
}
