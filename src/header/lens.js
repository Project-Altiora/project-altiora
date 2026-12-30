const GLASS_LIGHT = `
const vec3 LUMA = vec3(.2126, .7152, .0722);
vec3 slab(vec2 p, vec4 s, float r) {
  vec2 b = s.zw * .5, c = p - s.xy - b, q = abs(c) - b + r, w = vec2(c.x < 0. ? -1. : 1., c.y < 0. ? -1. : 1.);
  if (q.x > 0. && q.y > 0.) { float l = length(q); return vec3(l - r, w * q / max(l, .001)); }
  return q.x > q.y ? vec3(q.x - r, w.x, 0.) : vec3(q.y - r, 0., w.y);
}
float share = 0.;
vec3 melt(vec3 a, vec3 b, float k) {
  float h = clamp(.5 + .5 * (a.x - b.x) / max(k, .01), 0., 1.);
  share = h;
  return vec3(mix(a.x, b.x, h) - k * h * (1. - h), normalize(mix(a.yz, b.yz, h) + 1e-4));
}
vec3 glass(vec2 p, vec3 f, vec2 tone) {
  float night = tone.x;
  float t = clamp(-f.x / shape.x, 0., 1.), u = 1. - t, mid = smoothstep(.30, .85, t) * form;
  vec2 n = f.yz;
  vec3 k = texture(bends, vec2(t, .5)).rgb * shape.y * form, back;
  if (t > .985) back = calm(p);
  else {
    float lod = (mix(.3, 3.2, smoothstep(.02, .62, t)) + calmer * 1.6) * form;
    if (u > .42 && calmer < .9) {
      vec3 a = crisp(p - n * k.r, lod), b = crisp(p - n * mix(k.r, k.g, .5), lod), c = crisp(p - n * k.g, lod), d = crisp(p - n * mix(k.g, k.b, .5), lod), e = crisp(p - n * k.b, lod);
      back = vec3((a.r * 2. + b.r * 1.5 + c.r * .5) * .25, (b.g + c.g * 2. + d.g) * .25, (c.b * .5 + d.b * 1.5 + e.b * 2.) * .25);
      back = mix(c, back, smoothstep(.42, .5, u));
    } else back = crisp(p - n * k.g, lod);
    if (mid > 0.) back = mix(back, calm(p - n * k.g), mid);
  }
  float held = min(tone.y, 1.), calmed = max(mid, max(tone.y - 1., 0.) * smoothstep(.06, .36, t) * form);
  float luma = sqrt(dot(back * back, LUMA)), hold = mix(.3, 1., calmed) * held, veil = share * thick, film = mix(.08, .22, held) + .46 * veil;
  float lit = max(mix(.05, film, calmed), clamp((.61 - luma) / max(rims.x - luma, .001), 0., .92) * hold);
  float sunk = max(mix(.06, film + .02, calmed), clamp((luma - .375) / max(luma - rims.y, .001), 0., .92) * hold);
  vec3 col = mix(mix(back, day, lit * form), mix(back, dusk, sunk * form), night);
  float face = dot(n, sun), line = smoothstep(1.5, .25, -f.x) * form, glow = u * u * u * form, front = max(face, 0.), rear = max(-face, 0.);
  float spark = front * front * front + .6 * rear * rear * rear * rear;
  col *= 1. - glow * (1. - min(spark, 1.)) * mix(.10, .16, night);
  col += glow * spark * mix(.10, .12, night);
  vec2 s = p - sunny.xy;
  s.y *= 1.5;
  float near = sunny.z * (exp(-dot(s, s) / 420.) * .5 + exp(-dot(s, s) / 3200.) * .32);
  col = mix(col, warm, near * mix(.62, .5, night));
  vec2 z = p - touch.xy;
  col += touch.z * exp(-dot(z, z) / 2600.) * mix(.10, .16, night);
  return clamp(mix(col, mix(vec3(1., .996, .985), vec3(.93, .93, 1.), night), line * mix(.22 + .78 * spark, .16 + .7 * spark, night)), 0., 1.);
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
const GLASS_LOOK = { band: 23, thick: .78, rise: .75, split: .2, soft: 7, day: [1, .98, .953], dusk: [.055, .05, .19], calmer: 0, light: -2.2, touch: [0, 0, 0], sunny: [0, 0, 0], below: false, warm: [1, .5, .3], form: 1, thicker: 1, heavy: 0, second: 0, shade: [.12, 7, 10], most: 2 };
const GLASS_COLS = 64, GLASS_ROOM = 52;

function createPane(gl, L, unit = 0) {
  const COLS = GLASS_COLS, LUMA = (c) => Math.sqrt(c[0] * c[0] * .2126 + c[1] * c[1] * .7152 + c[2] * c[2] * .0722);
  const make = (f) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\nout vec4 o;\n' + f]]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      gl.attachShader(p, h);
    }
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const at = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = gl.getUniformLocation(p, u.name); }
    return { p, at };
  };
  const soften = make(`uniform sampler2D s; uniform vec2 size, along; uniform vec4 from; uniform float lod;
const float K[5] = float[5](.2270, .1946, .1216, .0541, .0162);
void main() { vec2 at = from.xy + gl_FragCoord.xy / size * from.zw; vec3 c = textureLod(s, at, lod).rgb * K[0];
  for (int i = 1; i < 5; i++) { vec2 d = along * float(i) * .5; c += (textureLod(s, at + d, lod).rgb + textureLod(s, at - d, lod).rgb) * K[i]; } o = vec4(c, 1.); }`);
  const pane = make(`uniform sampler2D ring, soft, bends; uniform vec2 corner, area, sun, rims; uniform vec4 from, frame, one, two, three; uniform vec2 joins; uniform vec3 shape, day, dusk, touch, sunny, warm, round_, shade; uniform float ratio, calmer, form, second, thick; uniform vec2 tones[${COLS}];
vec3 crisp(vec2 p, float lod) { return textureLod(ring, from.xy + clamp(p / area, .001, .999) * from.zw, lod).rgb; }
vec3 calm(vec2 p) { return textureLod(soft, clamp(p / area, .001, .999), 0.).rgb; }
vec2 tone(float x) { float f = clamp((x - frame.x) / frame.z * ${COLS}. - .5, 0., ${COLS - 1}. - .001); int i = int(f); return mix(tones[i], tones[i + 1], smoothstep(0., 1., f - float(i))); }
${GLASS_LIGHT}
vec3 field(vec2 p) {
  vec3 a = slab(p, one, round_.x);
  share = 0.;
  if (two.z > 0.) a = melt(a, slab(p, two, round_.y), joins.x);
  share = 0.;
  return three.z > 0. ? melt(a, slab(p, three, round_.z), joins.y) : a;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x - corner.x, corner.y - gl_FragCoord.y) / ratio;
  vec3 f = field(p);
  float cover = clamp(.5 - f.x * ratio, 0., 1.);
  if (cover < 1.) {
    float far = max(field(p - vec2(0., shade.y)).x + 2., 0.), under = shade.x * form * exp(-far * far / (2. * shade.z * shade.z)) * (1. - cover);
    o = vec4(vec3(.07, .05, .25) * under, under);
    if (cover <= 0.) return;
    f = field(p);
  } else o = vec4(0.);
  o += vec4(glass(p, f, mix(tone(p.x), vec2(second, 1.), share)), 1.) * cover; }`);
  let flat = null;
  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  const tex = (w, h, levels = 1, repeat = false, kind = gl.RGBA8) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels, kind, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return t;
  };
  const aim = (w, h, levels = 1) => { const t = tex(w, h, levels), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const drop = (s) => { if (s) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.f); } };
  const bends = tex(128, 1, 1, false, gl.RGBA16F);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 1, gl.RGBA, gl.FLOAT, bendTable(L.rise, L.split, L.thick));
  const probe = aim(COLS, 2), pack = gl.createBuffer(), bytes = new Uint8Array(COLS * 8);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  let a = null, z = null, fence = null, seen = null, wide = false;
  const look = (slot, t) => { gl.activeTexture(gl.TEXTURE0 + unit + slot); gl.bindTexture(gl.TEXTURE_2D, t); };
  function pass(target, along, lod, from, row) {
    gl.useProgram(soften.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.f);
    row === undefined ? gl.viewport(0, 0, target.w, target.h) : gl.viewport(0, row, target.w, 1);
    gl.uniform1i(soften.at.s, unit);
    gl.uniform2f(soften.at.size, target.w, target.h);
    gl.uniform2f(soften.at.along, ...along);
    gl.uniform1f(soften.at.lod, lod);
    gl.uniform4f(soften.at.from, ...from);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return {
    tex, drop, aim,
    paint(image) {
      const t = tex(image.width, image.height);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      return t;
    },
    stack(target, sheets) {
      flat ||= make(`uniform sampler2D s; uniform vec4 to, from;
void main() { vec2 at = (gl_FragCoord.xy - to.xy) / to.zw; if (min(at.x, at.y) < 0. || max(at.x, at.y) > 1.) discard; o = textureLod(s, from.xy + at * from.zw, 0.); }`);
      gl.bindVertexArray(mesh);
      gl.useProgram(flat.p);
      gl.uniform1i(flat.at.s, unit);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.f);
      gl.viewport(0, 0, target.w, target.h);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const { t, to = [0, 0, target.w, target.h], from = [0, 0, 1, 1] } of sheets) {
        look(0, t);
        gl.uniform4f(flat.at.to, ...to);
        gl.uniform4f(flat.at.from, ...from);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
      look(0, target.t);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },
    draw(source, { from, fine, area, view, corner, ratio, blend }, frame, [one, two, three], ask) {
      const [W, H] = area, w = Math.max(1, Math.round(W / 2)), h = Math.max(1, Math.round(H / 2)), u = pane.at;
      gl.bindVertexArray(mesh);
      gl.disable(gl.BLEND);
      if (!a || a.w !== w || a.h !== h) { drop(a); drop(z); a = aim(w, h); z = aim(w, h); }
      look(0, source);
      pass(a, [L.soft / W, 0], Math.log2(Math.max(1, L.soft * .5 * fine)), from);
      look(0, a.t);
      pass(z, [0, L.soft / H], 0, [0, 0, 1, 1]);
      if (ask && !fence) {
        look(0, z.t);
        pass(probe, [0, frame.h * .19 / H], 0, [frame.x / W, (frame.y + frame.h / 2) / H, frame.w / W, 0], 0);
        wide = !!three;
        if (three) pass(probe, [0, three.h * .22 / H], 0, [three.x / W, (three.y + three.h / 2) / H, three.w / W, 0], 1);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes.length, gl.STREAM_READ);
        gl.readPixels(0, 0, COLS, 2, gl.RGBA, gl.UNSIGNED_BYTE, 0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      }
      look(2, bends);
      look(1, z.t);
      look(0, source);
      gl.useProgram(pane.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(...view);
      if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
      gl.uniform1i(u.ring, unit);
      gl.uniform1i(u.soft, unit + 1);
      gl.uniform1i(u.bends, unit + 2);
      gl.uniform4f(u.from, ...from);
      gl.uniform2f(u.area, W, H);
      gl.uniform2f(u.corner, ...corner);
      gl.uniform1f(u.ratio, ratio);
      for (const [at, s] of [[u.frame, frame], [u.one, one], [u.two, two], [u.three, three]]) gl.uniform4f(at, ...(s ? [s.x, s.y, s.w, s.h] : [0, 0, 0, 0]));
      gl.uniform3f(u.round_, one.r, two ? two.r : 0, three ? three.r : 0);
      gl.uniform2f(u.joins, two ? two.join : 0, three ? three.join : 0);
      gl.uniform3f(u.shape, L.band * L.thicker, L.band * L.thicker, 0);
      gl.uniform2fv(u.tones, L.tones);
      gl.uniform1f(u.second, L.second);
      gl.uniform1f(u.form, L.form);
      gl.uniform1f(u.thick, L.heavy);
      gl.uniform1f(u.calmer, L.calmer);
      gl.uniform2f(u.sun, Math.cos(L.light), Math.sin(L.light));
      gl.uniform2f(u.rims, LUMA(L.day), LUMA(L.dusk));
      gl.uniform3f(u.day, ...L.day);
      gl.uniform3f(u.dusk, ...L.dusk);
      gl.uniform3f(u.touch, ...L.touch);
      gl.uniform3f(u.sunny, ...L.sunny);
      gl.uniform3f(u.warm, ...L.warm);
      gl.uniform3f(u.shade, L.shade[0], L.shade[1] * L.thicker, L.shade[2] * L.thicker * L.thicker);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (blend) gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
      gl.activeTexture(gl.TEXTURE0);
    },
    sense() {
      if (!fence) return seen;
      const s = gl.clientWaitSync(fence, gl.SYNC_FLUSH_COMMANDS_BIT, 0);
      if (s !== gl.ALREADY_SIGNALED && s !== gl.CONDITION_SATISFIED) return null;
      gl.deleteSync(fence);
      fence = null;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      seen = Array.from({ length: COLS * 2 }, (_, i) => LUMA([bytes[i * 4], bytes[i * 4 + 1], bytes[i * 4 + 2]]) / 255);
      seen.deep = wide ? seen.slice(COLS).reduce((a, b) => a + b) / COLS : null;
      return seen;
    },
  };
}

const shifted = (s, x, y) => s && { ...s, x: s.x - x, y: s.y - y };
function glassLook(look) {
  return { ...GLASS_LOOK, tones: new Float32Array(GLASS_COLS * 2), ...look };
}

function createLens({ host, echo, reach = 0, look = {} }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'lens';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
  if (!gl) return null;
  const TILE = echo.tile, ROOM = GLASS_ROOM, L = glassLook(look), pane = createPane(gl, L), TOP = gl.getParameter(gl.MAX_TEXTURE_SIZE), have = new Map();
  const pictures = new Map(), paper = document.createElement('canvas');
  let W = 0, H = 0, ratio = 0, fine = 1, ring = null, RING = 0, x0 = 0, y0 = 0, left = 0, top = 0, near = 0, far = 0, whole = null, film = null;
  canvas.style.cssText = 'position:absolute;z-index:-1;pointer-events:none';
  host.prepend(canvas);
  const spare = (gap) => Math.max(0, Math.min(ROOM, Math.floor(gap)));
  function at() {
    const b = host.getBoundingClientRect();
    x0 = b.left + left;
    y0 = b.top + top;
  }
  function measure(area) {
    const k = Math.min(devicePixelRatio || 1, L.most), w = Math.ceil(area.w), h = Math.ceil(area.h);
    left = area.x;
    top = area.y;
    at();
    const a = spare(x0), z = spare(document.documentElement.clientWidth - x0 - w), same = a === near && z === far;
    near = a;
    far = z;
    canvas.style.left = left - near + 'px';
    canvas.style.top = top - ROOM + 'px';
    if (w === W && h === H && k === ratio && same) return;
    const wide = w !== W || k !== ratio;
    W = w; H = h; ratio = k; fine = Math.min(k, 2, TOP / W);
    canvas.width = Math.round((W + near + far) * ratio);
    canvas.height = Math.round((H + 2 * ROOM) * ratio);
    canvas.style.width = W + near + far + 'px';
    canvas.style.height = H + 2 * ROOM + 'px';
    const need = TILE * (Math.ceil(Math.max(H, reach) / TILE) + 3);
    if (wide || need > RING) { if (ring) gl.deleteTexture(ring); RING = need; ring = pane.tex(Math.round(W * fine), Math.round(RING * fine), 5, true); have.clear(); }
  }
  const slot = (i) => ((i * TILE) % RING + RING) % RING / TILE;
  function tile(i) {
    const c = echo.paint(i, x0 + scrollX, W, fine);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ring);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, Math.round(slot(i) * TILE * fine), gl.RGBA, gl.UNSIGNED_BYTE, c);
    have.set(slot(i), i);
  }
  function fill(ahead = 0, live = false) {
    const doc = scrollY + y0, first = Math.floor(doc / TILE), last = Math.floor((doc + H) / TILE);
    let n = 0;
    for (let i = first; i <= last; i++) if (have.get(slot(i)) !== i || (live && echo.live(i))) { tile(i); n++; }
    if (!n && ahead) {
      const i = ahead > 0 ? last + 1 : first - 1;
      if (i < 0 || have.get(slot(i)) === i || echo.gather(i)) return 0;
      tile(i);
      n = -1;
    }
    if (n) gl.generateMipmap(gl.TEXTURE_2D);
    return n;
  }
  const strip = () => [scrollY + y0, scrollY + y0 + H];
  function ahead(from, to) {
    const doc = scrollY + y0 - top, last = Math.floor((doc + to) / TILE);
    for (let i = Math.max(0, Math.floor((doc + from) / TILE)); i <= last; i++) if (have.get(slot(i)) !== i) {
      tile(i);
      gl.generateMipmap(gl.TEXTURE_2D);
      return true;
    }
    return false;
  }
  const picture = (image) => { if (!pictures.has(image)) pictures.set(image, pane.paint(image)); return pictures.get(image); };
  function hold(images) {
    for (const [image, t] of pictures) if (!images.includes(image)) { gl.deleteTexture(t); pictures.delete(image); }
    for (const image of images) picture(image);
  }
  function under(from, clear = false) {
    if (film) gl.deleteTexture(film.t);
    film = null;
    if (!from) return;
    const s = from.getBoundingClientRect(), k = from.width / s.width, w = paper.width = Math.round(W * fine), h = paper.height = Math.round(H * fine);
    paper.getContext('2d').drawImage(from, (x0 - s.left) * k, (y0 - s.top) * k, W * k, H * k, 0, 0, w, h);
    film = { t: pane.paint(paper), clear };
  }
  return {
    gl, canvas, measure, at, fill, strip, ahead, hold, under, look: L, sense: pane.sense, forget: () => have.clear(),
    get film() { return film; },
    draw(frame, shapes, ask, over = null) {
      const { touch, sunny } = L, ground = [0, (scrollY + y0) / RING, 1, H / RING];
      L.touch = [touch[0] - left, touch[1] - top, touch[2]];
      L.sunny = [sunny[0] - left, sunny[1] - top, sunny[2]];
      if (over || film) {
        const w = Math.round(W * fine), h = Math.round(H * fine);
        if (!whole || whole.w !== w || whole.h !== h) { pane.drop(whole); whole = pane.aim(w, h, 5); }
        pane.stack(whole, [...(film && !film.clear ? [] : [{ t: ring, from: ground }]), ...(film ? [film] : []), ...(over || []).map((s) => ({ t: picture(s.image), to: [(s.x - x0) * fine, (s.y - y0) * fine, s.w * fine, s.h * fine], from: s.from }))]);
      } else if (whole) { pane.drop(whole); whole = null; }
      pane.draw(whole ? whole.t : ring, { from: whole ? [0, 0, 1, 1] : ground, fine, area: [W, H], view: [0, 0, canvas.width, canvas.height], corner: [near * ratio, canvas.height - ROOM * ratio], ratio }, shifted(frame, left, top), shapes.map((s) => shifted(s, left, top)), ask);
      Object.assign(L, { touch, sunny });
    },
  };
}

function createFilmLens(gl, host, look, echo) {
  const canvas = gl.canvas, clear = gl.getContextAttributes().alpha, ROOM = GLASS_ROOM, EDGE = 32, TILE = echo.tile, L = glassLook(look), pane = createPane(gl, L, 12);
  let strip = null, whole = null, ground = null, sw = 0, sh = 0, area = { x: 0, y: 0, w: 1, h: 1 };
  function spot() {
    const b = host.getBoundingClientRect(), s = canvas.getBoundingClientRect(), k = canvas.width / s.width, left = area.x - EDGE, top = area.y - EDGE, W = area.w + 2 * EDGE, H = area.h + 2 * EDGE;
    return { left, top, W, H, k, x: b.left + left, y: b.top + top, px: b.left - s.left + left, py: b.top - s.top + top, w: Math.round(W * k), h: Math.round(H * k) };
  }
  function lay(a) {
    const x = a.x + scrollX, y = a.y + scrollY, first = Math.floor(y / TILE), n = Math.floor((y + a.H) / TILE) - first + 1, key = [x, first, n, a.w, a.k].join();
    if (ground && ground.key === key) return ground;
    if (ground) gl.deleteTexture(ground.t);
    const row = Math.round(TILE * a.k);
    ground = { key, t: pane.tex(a.w, n * row), high: n * row, at: (y - first * TILE) * a.k };
    for (let i = 0; i < n; i++) if (first + i >= 0) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i * row, a.w, row, gl.RGBA, gl.UNSIGNED_BYTE, echo.paint(first + i, x, a.w / a.k, a.k));
    return ground;
  }
  return {
    gl, canvas, look: L, sense: pane.sense, fill: () => 0, strip: () => null, ahead: () => false,
    at() {},
    measure(a) { area = a; },
    forget() { if (ground) ground.key = ''; },
    ready() { lay(spot()); },
    draw(frame, shapes, ask) {
      const a = spot(), { left, top, W, H, k, w, h } = a, x = Math.round(a.px * k), y = Math.round(canvas.height - (a.py + H) * k), { touch, sunny } = L;
      if (w !== sw || h !== sh) { if (strip) gl.deleteTexture(strip); pane.drop(whole); whole = null; sw = w; sh = h; strip = pane.tex(w, h, 5, false, clear ? gl.RGBA8 : gl.RGB8); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE12);
      gl.bindTexture(gl.TEXTURE_2D, strip);
      const x1 = Math.max(0, x), y1 = Math.max(0, y), x2 = Math.min(canvas.width, x + w), y2 = Math.min(canvas.height, y + h);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x1 - x, y1 - y, x1, y1, x2 - x1, y2 - y1);
      if (L.below) { const g = lay(a); pane.stack(whole ||= pane.aim(w, h, 5), [{ t: g.t, from: [0, (g.at + h) / g.high, 1, -h / g.high] }, { t: strip }]); }
      else gl.generateMipmap(gl.TEXTURE_2D);
      L.touch = [touch[0] - left, touch[1] - top, touch[2]];
      L.sunny = [sunny[0] - left, sunny[1] - top, sunny[2]];
      const pad = Math.round((ROOM - EDGE) * k);
      pane.draw(L.below ? whole.t : strip, { from: [0, 1, 1, -1], fine: k, area: [W, H], view: [x - pad, y - pad, w + 2 * pad, h + 2 * pad], corner: [x, y + h], ratio: k, blend: true }, shifted(frame, left, top), shapes.map((s) => shifted(s, left, top)), ask);
      Object.assign(L, { touch, sunny });
    },
  };
}
