(async () => {
  const root = document.documentElement, canvas = document.querySelector('.picture'), kit = createGL(canvas, { antialias: true }), quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const start = Math.max(0, ['', '#health', '#knowledge', '#opportunity'].indexOf(location.hash)), time = (leg, way) => quiet.matches ? 1 : (way > 0 ? [2.2, 2.1, 2.2] : [1.5, 1.6, 1.7])[leg];
  const more = document.querySelector('.more'), menu = document.querySelector('.menu'), unfold = (on) => { more.setAttribute('aria-expanded', on); root.classList.toggle('menu-open', on); };
  more.addEventListener('click', () => unfold(more.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', () => unfold(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') unfold(false); });
  for (const type of ['pointerdown', 'wheel']) menu.addEventListener(type, (e) => { if (root.classList.contains('menu-open')) e.stopPropagation(); }, { passive: true });
  if (!kit) {
    const tall = innerWidth < innerHeight, stills = [0, 1, 2, 3].map((n) => { const i = new Image(); i.alt = ''; i.className = 'picture still'; i.src = `stills/${tall ? 'tall' : 'wide'}-${n}.webp`; canvas.after(i); return i; });
    const stage = createStage({ time, draw: (s) => stills.forEach((i, n) => { i.style.opacity = 1 - smooth(Math.abs(s.x - n)); }) });
    stage.motion.x = stage.motion.to = start; stage.wake(); root.classList.add('on'); window.__ready = true; return;
  }
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => location.reload());
  const gl = kit.gl, aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const half = (() => { const f = new Float32Array(1), i = new Int32Array(f.buffer); return (v) => { f[0] = v; const x = i[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = (x >> 13) & 1023; return e <= 0 ? (e < -10 ? s : s | ((m | 1024) >> (1 - e))) : e > 30 ? s | 0x7bff : s | (e << 10) | m; }; })();
  const halves = (a) => { const o = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) o[i] = half(a[i]); return o; };
  const finish = (wrap, mip) => {
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (mip && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };
  const store = (width, height, data, { wrap = gl.REPEAT, mip = true } = {}) => {
    const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, data && halves(data));
    finish(wrap, mip && !!data); return { texture, width, height };
  };
  const dot = (...v) => { const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(v)); finish(gl.REPEAT, false); return { texture, width: 1, height: 1 }; };
  const P = {}; for (const [k, f] of Object.entries(QUADS)) P[k] = kit.program(f); for (const [k, [v, f]] of Object.entries(MESHES)) P[k] = kit.program(f, v);
  const none = dot(0, 0, 0, 0), sheet = async (name) => { const i = new Image(); i.src = `plates/${name}.webp`; await i.decode(); return i; };
  const plate = async (names, wrap = gl.CLAMP_TO_EDGE) => {
    const images = await Promise.all(names.map((n) => n && sheet(n))), { width, height } = images.find(Boolean);
    const out = { texture: gl.createTexture(), frame: gl.createFramebuffer(), width, height };
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const parts = images.map((i) => { if (!i) return none; const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, i); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); return { texture, own: true }; });
    gl.bindTexture(gl.TEXTURE_2D, out.texture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, out.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, out.texture, 0);
    gl.disable(gl.BLEND); kit.set(P.pack, { a: parts[0], b: parts[1] || none, c: parts[2] || none, d: parts[3] || none }); kit.fill(out);
    gl.bindTexture(gl.TEXTURE_2D, out.texture); finish(wrap, true);
    for (const p of parts) if (p.own) gl.deleteTexture(p.texture);
    gl.deleteFramebuffer(out.frame); return out;
  };
  const NU = 32, NV = 64, block = NU * NV * 2, four = ['0', '1', '2', '3'], every = (name, n) => four.slice(0, n).map((i) => `${name}-${i}`);
  const airs = async () => {
    const packed = (await fetch('plates/air.bin')).body.pipeThrough(new DecompressionStream('deflate')), bytes = new Uint8Array(await new Response(packed).arrayBuffer()), n = bytes.length / 2;
    return SLICES.map(([h, dip, emax, sun], s) => {
      const data = new Float32Array(block * 4), q = new Int32Array(block);
      for (let c = 0; c < 4; c++) {
        for (let k = 0; k < block; k++) { const at = (s * 4 + c) * block + k, z = bytes[at] | bytes[at + n] << 8, e = z & 1 ? -(z + 1) / 2 : z / 2, u = k % NU; q[k] = e + (k < NU ? (u ? q[k - 1] : 0) : u ? q[k - 1] + q[k - NU] - q[k - NU - 1] : q[k - NU]); }
        for (let k = 0; k < block; k++) { const l = (q[k] / 4095 * 36 - 30) * Math.LN2; data[k * 4 + c] = c === 3 ? (q[k] ? Math.exp(l) : 0) : l; }
      }
      return { h: s ? h - 1.95 : 0, dip, emax, sun: sun + dip, data };
    });
  };
  const T = { deck: dot(128, 128, 150, 116), planet: none, top: none, scud: dot(150, 120, 0, 0) };
  const early = Promise.all([airs(), plate(every('ceil', 3), gl.REPEAT), plate(every('glass', 4), gl.REPEAT), plate(every('folk', 4)), plate(['breath'])]);
  const swell = store(256, 256, waves({ n: 256, length: 25.6, slope: 0.12, from: 6, to: 0.3, seed: 3, tilt: -0.8, aim: Math.PI / 2 + 0.2, spread: 8 }));
  const ripple = store(256, 256, waves({ n: 256, length: 1.6, slope: 0.012, from: 0.4, to: 0.02, seed: 7, spread: 1, tilt: -0.6, aim: Math.PI / 2 }));
  const [slices, roofs, drops, folk, breath] = await early, SL = slices.length;
  const airNow = store(NU, NV * 2, new Float32Array(block * 4), { wrap: gl.CLAMP_TO_EDGE, mip: false }), airLow = store(NU, NV * 2, slices[0].data.map((v, k) => k % 4 === 3 ? v : Math.exp(v)), { wrap: gl.CLAMP_TO_EDGE, mip: false });
  let airAt = -1; const airBuffer = new Uint16Array(block * 4);
  const setAir = (h) => {
    const l = Math.log(Math.max(h, 0.05)); let i = 1; while (i < SL - 2 && Math.log(slices[i + 1].h) < l) i++;
    const a = slices[i], b = slices[i + 1], t = clamp((l - Math.log(a.h)) / (Math.log(b.h) - Math.log(a.h)));
    if (airAt !== i + t) { airAt = i + t; for (let k = 0; k < airBuffer.length; k++) { const v = a.data[k] + (b.data[k] - a.data[k]) * t; airBuffer[k] = half(k % 4 === 3 ? v : Math.exp(v)); } gl.bindTexture(gl.TEXTURE_2D, airNow.texture); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NU, NV * 2, gl.RGBA, gl.HALF_FLOAT, airBuffer); }
    return { emax: Math.exp(mix(Math.log(a.emax), Math.log(b.emax), t)), sun: mix(a.sun, b.sun, t) };
  };
  const sphere0 = [slices[0].dip, slices[0].emax, 1.5, 0], BASE = 520, TOP = 1150, DRY = [BASE, 900, -2100, 4300], WET = [BASE, 900, -2100, 950];
  const bake = (roof, cells = 0) => {
    const n = 512, env = store(n, n, null, { wrap: gl.CLAMP_TO_EDGE }); env.frame = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, env.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, env.texture, 0);
    gl.disable(gl.BLEND); kit.set(P.env, { air: airLow, roofs, sphere: sphere0, roof, cells }); kit.fill(env); gl.bindTexture(gl.TEXTURE_2D, env.texture); finish(gl.CLAMP_TO_EDGE, true); gl.deleteFramebuffer(env.frame); return env;
  };
  const cols = Math.min(innerWidth, innerHeight) < 600 ? 110 : 180, rows = 320, grid = new Float32Array((cols + 1) * (rows + 1) * 2), index = new Uint32Array(cols * rows * 6);
  for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { grid[k++] = i / cols; grid[k++] = 1 - j / rows; }
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; index.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
  const gridBuffer = gl.createBuffer(), indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, gridBuffer); gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  const mesh = () => { gl.bindBuffer(gl.ARRAY_BUFFER, gridBuffer); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0); };
  const S = createShot(), bends = [...document.querySelectorAll('.bend')], bend = track([0, 1], [0.35, 0.8], [0.6, 0], [2.2, 0], [2.6, -0.7], [3, -1]);
  const baked = { dry: bake(DRY), wet: bake(WET, 2.6) };
  let look = 0, then = 0, calm = 1, stage = null;
  const draw = (s) => {
    const r = Math.min(s.ratio, Math.sqrt(4600000 / (s.width * s.height))), size = kit.size({ width: s.width, height: s.height, ratio: r }), a = s.width / s.height, wide = smooth(a, 0.62, 1.25), high = mix(mix(0.37, 0.44, smooth(s.height, 600, 800)), mix(0.36, 0.46, smooth(s.height, 380, 640)), wide), hand = root.dir === 'rtl' ? -1 : 1, raw = quiet.matches ? Math.round(s.x) : s.x, x = S.pace(raw), f = S.at(x), dt = clamp(s.t - then, 0, 0.1); then = s.t;
    if (quiet.matches) canvas.style.opacity = smooth(1 - 2.4 * Math.abs(s.x - raw));
    const want = s.pointer.on && !quiet.matches ? s.pointer.x * 2 - 1 : 0; look += (want - look) * (1 - Math.exp(-dt / 0.35)); if (stage && Math.abs(want - look) > 0.004) stage.keep(0.1);
    const rest = s.since >= 2 ? 1 : 1 - (1 - s.since / 2) ** 3; calm = s.since > 50 ? 1 : Math.max(rest, calm * Math.exp(-dt / 0.5));
    for (const b of bends) b.setAttribute('d', `M1 6Q14 ${(6 + 10 * bend(x)).toFixed(2)} 27 6`);
    const sun = [mix(0.5, 0.5 + 0.16 * hand, wide) * size[0], (1 - high) * size[1]], focal = (0.42 * s.width + 0.195 * s.height) * r, shift = [look * f.sway, 0];
    const lens = { size, sun, focal, gain: 2 ** f.ev, grad: f.grad, look: f.look, flag: [f.flag, mix(1.4, 0.05, wide), clamp((high * s.height - 56) * r / focal, 0.12, 0.55), hand], star: [0, f.flare, 0, f.halo] };
    const rush = (over) => { if (f.shred < 1.04) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); kit.set(P.rush, { ...lens, ...over, scud: T.scud, gate: [f.veil, f.shred, f.level, f.fall] }); kit.fill(); } };
    const cut = (y0 = 0, y1 = size[1], x0 = 0, x1 = size[0]) => { const a = clamp(Math.floor(x0), 0, size[0]), b = clamp(Math.floor(y0), 0, size[1]); gl.enable(gl.SCISSOR_TEST); gl.scissor(a, b, clamp(Math.ceil(x1), 0, size[0]) - a, clamp(Math.ceil(y1), 0, size[1]) - b); }, open = () => gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    if (x < 1.6) {
      if (f.veil < 0.998) {
        const g = f.gamma * Math.PI / 180, D = mix(0.92, 1, wide), crowd = [D, x > 0.42 && x < 1.24 ? smooth(x, 0.47, 0.57) : 0, f.height, x * 7 + calm * 1.2], l = Math.log(Math.max(f.height, 0.9));
        const base = { ...lens, air: airLow, roofs, sphere: sphere0, roof: [Math.max(BASE - f.height, 4), ...DRY.slice(1)], env: baked.dry, swell, ripple, folk, breath, drift: f.drift, shift, crowd, line: [f.line, 0.05, x * 9, 0] };
        if (f.line > 1.12) cut(sun[1] - 0.03 * focal);
        kit.set(P.low, { ...base, env: baked.wet, depth: f.depth, index: 1 / Math.sin(g), inner: f.inner, up: [0, Math.sin(g), Math.cos(g)], ahead: [0, -Math.cos(g), Math.sin(g)], fade: [0.17, 0.066, 0.088] }); kit.fill(); open();
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        if (f.line > 0.4) {
          kit.set(P.sea, { ...base, height: f.height, plunge: clamp(f.height / 0.7), phase: [0.4 + x * 1.2, 2.1 - x * 1.7, 0, 0], scale: [400, Math.exp(-0.28 * l), Math.exp(-0.5 * l), 0.5 * smooth(l, 1.5, 4)] }); mesh();
          if (crowd[1]) { const k = focal / D; cut(sun[1] - (f.height + 0.012) * k, sun[1] + (0.50 - f.height) * k, sun[0] - (0.65 + shift[0]) * k, sun[0] + (0.65 - shift[0]) * k); kit.set(P.folk, { ...base, puff: [0.55 + 0.45 * smooth(x, 0.62, 1) * (0.8 + 0.2 * calm), 0.78 * smooth(x, 0.6, 0.95), 0, 0] }); kit.fill(); open(); }
        }
        if (x > 0.3 && x < 1.08) { kit.set(P.glass, { ...base, drops, wet: [f.dry, f.film, f.run] }); kit.fill(); }
      }
      rush({});
    } else {
      const H = f.height - TOP, dip = Math.acos(6372.15 / (6372.15 + H / 1000)), g = Math.PI / 2 + dip, sky = setAir(H / 1000), U = [0, Math.sin(g), Math.cos(g)], A = [0, -Math.cos(g), Math.sin(g)], far = mix(950, 1500, wide) * clamp(620 / s.height, 1, 1.6), aside = far * mix(0.33, 0.30, wide) * hand;
      const base = { ...lens, air: airNow, sphere: [dip, sky.emax, Math.PI / 2 - dip, 0], up: U, ahead: A, star: [sky.sun, f.flare, 1, f.halo], roofs, deck: T.deck, planet: T.planet, shift };
      if (f.veil < 0.998) {
        if (H < 9000) { if (H < 1400) cut(sun[1] - 0.04 * focal); kit.set(P.open, base); kit.fill(); open(); }
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        if (H > 5 && H < 9000) {
          kit.set(P.deck, { ...base, height: H, dip, plunge: clamp(H / 420, 0.12, 1), thaw: [smooth(H, 5, 60), 500, 0.7 * smooth(H, 1500, 7000)], shade: [aside - shift[0], 330, far, 0.85 * (1 - smooth(H, 900, 3000))] }); mesh();
          if (H < 9000) { const k = focal / far, mid = sun[0] + (aside - shift[0]) * k; cut(sun[1] + (1080 - f.height) * k * 1.06 - 0.02 * focal, sun[1] + (2125 - f.height) * k * 1.06 + 0.02 * focal, mid - 580 * k, mid + 580 * k); kit.set(P.rock, { ...base, hand, cliff: T.top, dim: [0.0011, 0.0015, 0.0022], lit: [0.085, 0.046, 0.023], stand: [far, aside, f.height, 60000], part: [-560, 1090, 1120, 1020], veil: [1140, 1215, 700, 130] }); kit.fill(); open(); }
        }
        if (H >= 2600) {
          const t = smooth(H, 2600, 9000); if (t < 1) gl.blendColor(0, 0, 0, t), gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); else gl.disable(gl.BLEND);
          kit.set(P.globe, { ...base, shift: [shift[0] / 6371000, 0], rise: H / 6372150, near: [clamp(1 - smooth(Math.log(H), Math.log(40000), Math.log(500000))), smooth(Math.log(H), Math.log(280000), Math.log(1500000)), 0.34 * (1 - smooth(Math.log(H), Math.log(15000), Math.log(260000)))] }); kit.fill();
        }
      }
      rush({ star: base.star });
    }
    gl.disable(gl.BLEND);
  };
  await document.fonts.ready;
  stage = createStage({ draw, settle: 2, time });
  stage.motion.x = stage.motion.to = start; stage.wake();
  stage.state.follows = true;
  root.classList.add('on');
  await Promise.all([plate(every('scud', 2), gl.REPEAT).then((t) => { T.scud = t; }), plate(every('deck', 4), gl.REPEAT).then((t) => { T.deck = t; }), plate(every('summit', 3)).then((t) => { T.top = t; }), plate(every('planet', 3)).then((t) => { T.planet = t; })]);
  stage.wake();
  window.__ready = true;
})();
