(async () => {
  const canvas = document.querySelector('.picture'), kit = createGL(canvas, { antialias: true }), gl = kit.gl;
  const q = Object.fromEntries(new URLSearchParams(location.search)), num = (k, d) => q[k] === undefined ? d : +q[k];
  const half = (() => { const f = new Float32Array(1), i = new Int32Array(f.buffer); return (v) => { f[0] = v; const x = i[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = (x >> 13) & 1023; return e <= 0 ? (e < -10 ? s : s | ((m | 1024) >> (1 - e))) : e > 30 ? s | 0x7bff : s | (e << 10) | m; }; })();
  const halves = (a) => { const o = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) o[i] = half(a[i]); return o; };
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const store = (w, h, data, { wrap = gl.REPEAT, mip = true, type = 'half', sharp = 8 } = {}) => {
    const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture);
    if (type === 'half') gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, data && halves(data));
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    if (mip && data) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (mip && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, sharp);
    return { texture, width: w, height: h };
  };
  const bin = async (u, T) => new T(await (await fetch(u)).arrayBuffer()), clamped = { type: 'byte', wrap: gl.CLAMP_TO_EDGE };
  const [airs, roofB, deckB, planetB, topB, footB, glassB] = await Promise.all([bin('plates/air.bin', Float32Array), bin('plates/ceil.bin', Uint8Array), bin('plates/deck.bin', Float32Array), bin('plates/planet.bin', Uint8Array), bin('plates/top.bin', Uint8Array), bin('plates/foot.bin', Uint8Array), bin('plates/glass.bin', Uint8Array)]);
  const NU = 32, NV = 64, SL = 16, block = 4 + NU * NV * 4, slices = [];
  for (let i = 0; i < SL; i++) { const a = airs.subarray(i * 2 * block, i * 2 * block + block), b = airs.subarray((i * 2 + 1) * block, (i * 2 + 2) * block); const d = new Float32Array(NU * NV * 8); d.set(b.subarray(4), 0); d.set(a.subarray(4), NU * NV * 4); slices.push({ h: i ? a[0] - 1.95 : 0, dip: a[1], emax: a[2], sun: a[3] + a[1], data: d.map((v, k) => k % 4 === 3 ? v : Math.log(Math.max(v, 1e-9))) }); }
  const airNow = store(NU, NV * 2, new Float32Array(NU * NV * 8), { wrap: gl.CLAMP_TO_EDGE, mip: false }), airLow = store(NU, NV * 2, slices[0].data.map((v, k) => k % 4 === 3 ? v : Math.exp(v)), { wrap: gl.CLAMP_TO_EDGE, mip: false });
  let airAt = -1; const airBuffer = new Uint16Array(NU * NV * 8);
  const setAir = (h) => {
    const l = Math.log(Math.max(h, 0.05)); let i = 1; while (i < SL - 2 && Math.log(slices[i + 1].h) < l) i++;
    const a = slices[i], b = slices[i + 1], t = clamp((l - Math.log(a.h)) / (Math.log(b.h) - Math.log(a.h)));
    if (airAt !== i + t) { airAt = i + t; for (let k = 0; k < airBuffer.length; k++) { const v = a.data[k] + (b.data[k] - a.data[k]) * t; airBuffer[k] = half(k % 4 === 3 ? v : Math.exp(v)); } gl.bindTexture(gl.TEXTURE_2D, airNow.texture); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NU, NV * 2, gl.RGBA, gl.HALF_FLOAT, airBuffer); }
    return { emax: Math.exp(mix(Math.log(a.emax), Math.log(b.emax), t)), sun: mix(a.sun, b.sun, t) };
  };
  const roofs = store(1024, 1024, roofB, { type: 'byte' }), deck = store(1024, 1024, deckB), planet = store(2048, 2048, planetB, clamped), top = store(1000, 580, topB, clamped), foot = store(1280, 260, footB, clamped), drops = store(1024, 1024, glassB, { type: 'byte' });
  const swell = store(256, 256, waves({ n: 256, length: 25.6, slope: num('sa', 0.12), from: num('fa', 6), to: num('ta', 0.3), seed: num('se', 3), tilt: num('ti', -0.8), aim: Math.PI / 2 + num('ai', 0.2), spread: num('sp', 8) }));
  const ripple = store(256, 256, waves({ n: 256, length: 1.6, slope: num('sb', 0.012), from: num('fb', 0.4), to: num('tb', 0.02), seed: 7, spread: num('sq', 1), tilt: num('tj', -0.6), aim: Math.PI / 2 }));
  const P = {}; for (const [k, f] of Object.entries(QUADS)) P[k] = kit.program(f); for (const [k, [v, f]] of Object.entries(MESHES)) P[k] = kit.program(f, v);
  const sphere0 = [slices[0].dip, slices[0].emax, 1.5, 0], BASE = 520, TOP = 1150, ROCK = 2600;
  const bake = (roof, side) => {
    const n = 512, env = store(n, n, null, { wrap: gl.CLAMP_TO_EDGE }); env.frame = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, env.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, env.texture, 0);
    kit.set(P.env, { air: airLow, roofs, sphere: sphere0, roof, foot, stand: [ROCK, side, 0, 0] }); kit.fill(env); gl.bindTexture(gl.TEXTURE_2D, env.texture); gl.generateMipmap(gl.TEXTURE_2D); return env;
  };
  const cols = 180, rows = 320, grid = new Float32Array((cols + 1) * (rows + 1) * 2), index = new Uint32Array(cols * rows * 6);
  for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { grid[k++] = i / cols; grid[k++] = 1 - j / rows; }
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; index.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6; }
  const gridBuffer = gl.createBuffer(), indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, gridBuffer); gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  const mesh = () => { gl.bindBuffer(gl.ARRAY_BUFFER, gridBuffer); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0); };
  const S = createShot();
  let baked = null, bakedFor = null;
  const draw = (s) => {
    const size = kit.size(s), r = s.ratio, a = s.width / s.height, wide = smooth(a, 0.62, 1.25), x = s.x, f = S.at(x);
    const sun = [mix(0.5, 0.66, wide) * size[0], (1 - mix(0.44, 0.46, wide)) * size[1]], focal = (0.42 * s.width + 0.195 * s.height) * r, side = ROCK * mix(0.30, 0.31, wide);
    if (bakedFor !== side) { bakedFor = side; baked = { dry: bake([BASE, 900, -2100, 5200], side), wet: bake([BASE, 900, -2100, num('we', 1700)], side) }; }
    const lens = { size, sun, focal, gain: 2 ** (f.ev + num('ev', 0)) }, up = [0, 1, 0], ahead = [0, 0, 1], bothered = [0, 0];
    gl.disable(gl.BLEND);
    if (x < 1.6) {
      const g = f.gamma * Math.PI / 180, base = { ...lens, air: airLow, roofs, sphere: sphere0, roof: [Math.max(BASE - f.height, 4), 900, -2100, 5200], env: baked.dry, swell, ripple, drift: f.drift, shift: bothered, line: [f.line, 0.05, x * 9, 0], star: [0, 0, 0, 0], murk: [Math.max(0, f.height - BASE) > 0 ? (TOP - f.height) / 60 : 0, Math.max(0, f.height - BASE) / 60, clamp((f.height - BASE) / (TOP - BASE)), Math.log(f.height + 1)] };
      kit.set(P.low, { ...base, env: baked.wet, depth: f.depth, index: 1 / Math.sin(g), inner: f.inner, up: [0, Math.sin(g), Math.cos(g)], ahead: [0, -Math.cos(g), Math.sin(g)], fade: [0.34, 0.085, 0.105] }); kit.fill();
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (f.line > 0.4 && f.height < BASE + 260) {
        const l = Math.log(Math.max(f.height, 0.9));
        kit.set(P.sea, { ...base, height: f.height, plunge: clamp(f.height / 0.7), phase: [0.4 + x * 1.2, 2.1 - x * 1.7, 0, 0], scale: [400, Math.exp(-0.28 * l), Math.exp(-0.5 * l), 0.5 * smooth(l, 1.5, 4)] }); mesh();
      }
      if (f.height < BASE + 200 && f.line > 0.45) { kit.set(P.rock, { ...base, cliff: foot, up, ahead, dim: [0.00030, 0.00038, 0.00050], lit: [0.0011, 0.0007, 0.0005], stand: [ROCK, side, f.height, 15000], part: [-1600, -10, 3200, 650], veil: [560, 440, 0, 0] }); kit.fill(); }
      if (x > 0.3 && x < 1.15) { kit.set(P.glass, { ...base, drops, wet: [f.dry, f.film, f.run] }); kit.fill(); }
    } else {
      const H = f.height - TOP, dip = Math.acos(6372.15 / (6372.15 + H / 1000)), g = Math.PI / 2 + dip, sky = setAir(H / 1000), U = [0, Math.sin(g), Math.cos(g)], A = [0, -Math.cos(g), Math.sin(g)];
      const base = { ...lens, air: airNow, sphere: [dip, sky.emax, Math.PI / 2 - dip, 0], up: U, ahead: A, star: [sky.sun, f.flare, 1, 0], roofs, deck, planet, shift: bothered, murk: [clamp((60 - H) / 60) * 1.4 + 0.0, 0, 1, Math.log(f.height + 1)] };
      if (H < 42000) { kit.set(P.open, base); kit.fill(); }
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      if (H > 12 && H < 42000) {
        kit.set(P.deck, { ...base, height: H, dip, plunge: clamp(H / 420, 0.12, 1), thaw: [smooth(H, 10, 160), 700] }); mesh();
        if (H < 16000) { kit.set(P.rock, { ...base, cliff: top, dim: [0.0011, 0.0015, 0.0022], lit: [0.16, 0.072, 0.028], stand: [ROCK, side, f.height, 40000], part: [-1000, 960, 2000, 1160], veil: [1130, 1330, 0, 0], murk: [0, 0, 1, 0] }); kit.fill(); }
      }
      if (H >= 20000) {
        const t = smooth(H, 20000, 42000); if (t < 1) gl.blendColor(0, 0, 0, t), gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); else gl.disable(gl.BLEND);
        kit.set(P.globe, { ...base, rise: H / 6372150, near: [clamp(1 - smooth(Math.log(H), Math.log(40000), Math.log(500000))), smooth(Math.log(H), Math.log(60000), Math.log(700000))] }); kit.fill();
      }
    }
    gl.disable(gl.BLEND);
  };
  createStage({ draw });
  await document.fonts.ready;
  window.__ready = true;
})();
