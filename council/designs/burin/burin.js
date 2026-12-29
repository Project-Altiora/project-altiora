const canvas = document.querySelector('.picture'), kit = createGL(canvas), gl = kit.gl;
const cut = kit.program(FRAGMENT, VERTEX), merge = kit.program(MERGE);
const maps = {}, fields = {}, root = document.documentElement;
let mesh = null, stage = null, quietKey = '';
const settings = (filter, wrap) => {
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap);
};
const blur = (data, n, rows, step, jump) => {
  const out = new Float32Array(data.length), bell = Array.from({ length: 25 }, (_, i) => Math.exp(-((i - 12) ** 2) / 45)), sum = bell.reduce((a, b) => a + b);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { let a = 0; for (let k = -12; k <= 12; k++) a += bell[k + 12] * data[r * jump + clamp(i + k, 0, n - 1) * step]; out[r * jump + i * step] = a / sum; }
  return out;
};
const field = async (name, w, h, scale, x0, y0, cell) => {
  const raw = new Int16Array(await (await fetch(`data/${name}.bin`)).arrayBuffer()), data = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) data[i] = raw[i] / scale;
  const calm = blur(blur(data, w, h, 1, w), h, w, w, 1), pair = new Float32Array(raw.length * 2);
  for (let i = 0; i < raw.length; i++) { pair[i * 2] = data[i]; pair[i * 2 + 1] = calm[i]; }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, w, h, 0, gl.RG, gl.FLOAT, pair);
  settings(gl.NEAREST, gl.CLAMP_TO_EDGE);
  const at = (x, y) => {
    const u = clamp((x - x0) / cell - 0.5, 0, w - 1.001), v = clamp((y - y0) / cell - 0.5, 0, h - 1.001), i = Math.floor(u), j = Math.floor(v), o = i + j * w;
    return mix(mix(data[o], data[o + 1], u - i), mix(data[o + w], data[o + w + 1], u - i), v - j);
  };
  fields[name] = { texture, at };
};
const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 1; return c; })();
const plate = async (name, parts, width, height) => {
  const empty = kit.texture(dot, { mip: false }), get = async (part) => (parts.includes(part) ? kit.load(`data/${name}-${part}.webp`, { flip: false, mip: false }) : empty);
  const [r, g, b, a] = await Promise.all(['tone', 'clear', 'warm', 'white'].map(get));
  press(name, r, g, b, a, width, height);
};
const press = (name, r, g, b, a, width, height) => {
  const t = kit.target(width, height);
  kit.set(merge, { r, g, b, a });
  kit.fill(t);
  gl.bindTexture(gl.TEXTURE_2D, t.texture);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  maps[name] = t;
};
const speck = () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = 256, data = new Uint8Array(n * n * 4);
  const layer = (s) => { const a = Array.from({ length: s * s }, rnd); return (x, y) => { x *= s / n; y *= s / n; const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), at = (p, q) => a[(p % s) + (q % s) * s]; return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v); }; };
  const A = layer(16), B = layer(32), D = layer(64);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data.fill((A(x, y) * 0.45 + B(x, y) * 0.35 + D(x, y) * 0.2) * 255, (x + y * n) * 4, (x + y * n) * 4 + 4);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  settings(gl.LINEAR, gl.REPEAT);
  maps.grain = { texture };
};
const weave = (w, h) => {
  const step = 8, cols = Math.ceil(w / step), rows = Math.ceil(h / step), key = cols + 'x' + rows;
  if (mesh && mesh.key === key) return mesh;
  if (mesh) { gl.deleteBuffer(mesh.points); gl.deleteBuffer(mesh.order); }
  const at = new Float32Array((cols + 1) * (rows + 1) * 2), order = new Uint32Array(cols * rows * 6);
  for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { at[k++] = i / cols; at[k++] = j / rows; }
  for (let j = 0, k = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const o = j * (cols + 1) + i, u = o + cols + 1; order.set((i + j) % 2 ? [o, u, o + 1, o + 1, u, u + 1] : [o, u, u + 1, o, u + 1, o + 1], k); k += 6; }
  mesh = { key, points: gl.createBuffer(), order: gl.createBuffer(), count: order.length };
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.points); gl.bufferData(gl.ARRAY_BUFFER, at, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.order); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
  return mesh;
};
const boxes = (el) => {
  const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const b of r.getClientRects()) if (b.width > 1) out.push([b.left, b.top, b.right, b.bottom]); }
  for (const l of el.querySelectorAll('.logo')) { const b = l.getBoundingClientRect(); out.push([b.left, b.top, b.right, b.bottom]); }
  return out;
};
const hush = (W, H) => {
  const key = W + 'x' + H + document.documentElement.lang;
  quietKey = key;
  const w = 128, h = Math.max(48, Math.round(128 * H / W)), data = new Uint8Array(w * h * 4), soft = 0.045 * Math.min(W, H) + 14;
  const all = [0, 1, 2, 3].map((n) => boxes(document.querySelector(`.words[data-stage="${n}"]`))), top = boxes(document.querySelector('.top'));
  const near = (list, x, y, pad, wide, high, s) => { let d = 1e9; for (const [a, b, c, e] of list) d = Math.min(d, Math.hypot(Math.max(a - x, 0, x - c) / wide, Math.max(b - y, 0, y - e) / high)); return Math.round(255 * clamp(1 - (d - pad) / s)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + 0.5) / w * W, y = (j + 0.5) / h * H, o = (i + j * w) * 4;
    if (y < (W < H * 0.95 ? 80 : 98)) data.fill(near(top, x, y, 4, 3.2, 1, 24), o, o + 4);
    else for (let n = 0; n < 4; n++) data[o + n] = near(all[n], x, y, 10, 2.2, 1, soft);
  }
  if (!maps.quiet) maps.quiet = { texture: gl.createTexture() };
  gl.bindTexture(gl.TEXTURE_2D, maps.quiet.texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  settings(gl.LINEAR, gl.CLAMP_TO_EDGE);
};
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const PAPER = ['#ffc49c', '#ffd9c6', '#cfd9fb', '#f6ecdc'].map(hex), INK = ['#251a6b', '#2a1660', '#1f1a66', '#0b0a2a'].map(hex), WARM = ['#e8452f', '#e9432c', '#f0512f', '#ff7446'].map(hex), WHITE = hex('#fffaf0');
const blend = (list, i, f) => list[i].map((c, k) => mix(c, list[i + 1][k], f));
const inscribe = (W, H, L, gap) => {
  const svg = document.querySelector('.inscription'), phase = (x, y) => {
    const dx = x - L.c[0], dy = y - L.c[1], q = L.R * L.R, sx = x - L.X, sy = y - L.sun[3][0], r = L.sun[3][1] ** 2;
    const at = (a, b) => (b - L.c[1]) * (1 - q / Math.max((a - L.c[0]) ** 2 + (b - L.c[1]) ** 2, q));
    return at(x, y) + L.sun[3][0] - at(L.X, L.sun[3][0]) - sy * r / Math.max(sx * sx + sy * sy, r) * 0.85 - L.zero;
  };
  const Q = gap * 4, low = L.c[1] + L.R, still = phase(L.c[0], low), goal = (Math.ceil((still + (L.tall ? 15 : 22)) / Q - 0.5) + 0.5) * Q, points = [];
  for (let x = L.tall ? W * 0.02 : L.c[0] - L.R * 1.02; x <= W + 20; x += 6) {
    const dx = x - L.c[0];
    let a = L.c[1] + Math.sqrt(Math.max(L.R * L.R - dx * dx, 0)), b = H * 1.6;
    for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (phase(x, m) < goal) a = m; else b = m; }
    points.push([x, (a + b) / 2]);
  }
  const zoom = 0.25, size = L.tall ? 5.2 : clamp(H / 150, 5.4, 11);
  svg.setAttribute('viewBox', `0 0 ${W / zoom} ${H / zoom}`);
  svg.querySelector('path').setAttribute('d', 'M' + points.map((p) => `${(p[0] / zoom).toFixed(1)} ${(p[1] / zoom).toFixed(1)}`).join('L'));
  svg.querySelector('text').setAttribute('font-size', size / zoom);
  svg.querySelector('textPath').textContent = [...document.querySelectorAll('main [data-stage] :is(h1,h2,p)')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()).join(' ');
};
const mix2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const layout = (W, H) => {
  const tall = W < H * 0.95, X = W * (tall ? 0.36 : 0.5), k = tall ? Math.min(0.56 * W / 390, 0.5 * H / 640) : 0.88 * H / 900;
  const o = [X - 112 * k, tall ? H * 0.455 - 45 * k : H * 0.105], sw = tall ? Math.min(0.62 * W / 390, 0.95 * H / 900) : H / 900;
  const sun = [[tall ? H * 0.765 : H * 0.69, tall ? W * 0.27 : H * 0.205], [o[1] + 395 * k, 185 * k]];
  const mk = tall ? Math.max(0.6 * W / 390, 0.52 * H / 737) : Math.max(W / 1420, H / 900) * 1.02, mo = [W * (tall ? 0.64 : 0.715) - 872 * mk, H - 737 * mk];
  const ridge = (X - mo[0]) / mk, ry = mo[1] + mk * ridgeline(ridge), r2 = tall ? W * 0.13 : H * 0.115;
  sun.push([ry - r2 * 0.12, r2]);
  const R = tall ? Math.min(W * 0.425, H * 0.2) : Math.min(H * 0.385, W * 0.27), c = tall ? [W * 0.53, H * 0.768] : [Math.min(W * 0.685, W - R * 1.12), H * 0.545], dx = c[0] - X, Sy = c[1] - Math.sqrt(Math.max(R * R - dx * dx, 0));
  sun.push([Sy - (tall ? W * 0.02 : H * 0.012), tall ? W * 0.085 : H * 0.066]);
  return { key: W + 'x' + H + document.documentElement.lang, tall, X, k, o, sw, sun, mk, mo, R, c, Sy, th: Math.atan2(dx, c[1] - Sy), hor: tall ? H * 0.765 : H * 0.69 };
};
const RIDGE = [[0, 740], [75, 620], [118, 545], [158, 468], [220, 402], [280, 358], [350, 322], [435, 288], [515, 232], [580, 188], [640, 162], [710, 113], [765, 82], [820, 42], [872, 6], [920, 48], [965, 88], [1025, 122], [1090, 155], [1165, 188], [1420, 292]];
const ridgeline = (x) => { let i = RIDGE.findIndex((p) => p[0] > x); if (i < 1) i = i < 0 ? RIDGE.length - 1 : 1; const a = RIDGE[i - 1], b = RIDGE[i]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); };
const hand = { x: 0, y: 0, w: 0, goal: 0, tx: 0, ty: 0, t: 0 };
const draw = (s) => {
  const { width: W, height: H, x } = s, [w, h] = kit.size(s), L = layout(W, H), gap = L.tall ? clamp(W / 118, 3.3, 5.2) : clamp(H / 225, 3.4, 7), i = Math.min(2, Math.floor(x)), f = x - i, u0 = clamp(x), u1 = clamp(x - 1), u2 = clamp(x - 2);
  const face = getComputedStyle(root).direction === 'rtl' ? -1 : 1;
  const dt = clamp(s.t - hand.t, 0, 0.05), ease = 1 - Math.exp(-dt * 9);
  hand.t = s.t;
  hand.x = mix(hand.x, hand.tx, ease); hand.y = mix(hand.y, hand.ty, ease); hand.w = mix(hand.w, hand.goal, 1 - Math.exp(-dt * 5));
  const [a, b] = [L.sun[i], L.sun[i + 1]], g = smooth(f), sun = [L.X, mix(a[0], b[0], g), mix(a[1], b[1], g), 0];
  const mid = [L.X, mix(L.sun[0][0], L.sun[1][0], 0.5)], m = smooth(u0, 0.4, 1), k = mix(L.sw / 0.77, L.k, m);
  const lip = mix2([mid[0] - 188 * L.sw, mid[1] - 125 * L.sw], [L.o[0] + 85 * L.k, L.o[1] + 365 * L.k], m);
  lip[0] += (1 - smooth(u0, 0, 0.54)) * W * 0.95;
  const rise = mix(0.36, 1, smooth(u0, 0.04, 0.56)), sx = k * 0.77, sy = sx * rise, floor = lip[1] + 580 * sx;
  const human = smooth(u0, 0.5, 0.9), arrive = smooth(u0, 0, 0.05), waveOn = arrive * (1 - human), storm = smooth(u0, 0.05, 0.42) * (1 - smooth(u0, 0.55, 0.95));
  const person = [lip[0] - 85 * k, lip[1] - 365 * k, k, human];
  const hump = Math.sin(Math.PI * u1) ** 2, Z = 2 ** (-2.5 * hump), wb = smooth(u1, 0.38, 0.62), half = [W / 2, H / 2];
  const ua = L.tall ? [500, 262] : [600, 325], pa = [L.o[0] + ua[0] * L.k, L.o[1] + ua[1] * L.k], ca = mix2(pa, half, smooth(u1, 0, 0.5));
  const ub = [1000, 300], pb = [L.mo[0] + ub[0] * L.mk, L.mo[1] + ub[1] * L.mk], cb = mix2(half, pb, smooth(u1, 0.5, 1));
  const lensA = [pa[0] - ca[0] * Z, pa[1] - ca[1] * Z, Z, x < 2 ? 1 - wb : 0], lensB = [pb[0] - cb[0] * Z, pb[1] - cb[1] * Z, Z, x < 2 ? wb : 1];
  const zero = [pa[1] + L.k * fields.person.at(...ua), pb[1] + L.mk * fields.mountain.at(...ub)];
  L.zero = zero[1];
  if (quietKey !== L.key) { hush(W, H); inscribe(W, H, L, gap); }
  sun[3] = x < 1 ? 0.85 : x < 2 ? 0.85 * (1 - smooth(u1, 0, 0.2) + smooth(u1, 0.8, 1)) : 0.85;
  const R = L.R * 2 ** (3.4 * (1 - smooth(u2, 0.02, 1))), S = [mix(W * 0.6, L.X, smooth(u2, 0, 0.8)), mix(H * 1.12, L.Sy, smooth(u2, 0, 0.92))], th = L.th * smooth(u2, 0.15, 1), n = [Math.sin(th), Math.cos(th)];
  const c = [S[0] + R * n[0], S[1] + R * n[1]], ms = L.mk * 2 ** (-3.2 * smooth(u2, 0, 0.85)), base = [mix((W * 0.6 - L.mo[0]) / L.mk, 872, smooth(u2, 0, 0.6)), mix(mix((H * 1.12 - L.mo[1]) / L.mk, 600, smooth(u2, 0, 0.26)), -70, smooth(u2, 0.45, 0.95))];
  const turn = [n[1] / ms, n[0] / ms, -n[0] / ms, n[1] / ms], shift = [base[0] - turn[0] * S[0] - turn[2] * S[1], base[1] - turn[1] * S[0] - turn[3] * S[1]];
  const kappa = mix(0.5, 1, smooth(u2, 0.1, 1)), dd = [sun[0] - c[0], sun[1] - c[1]], flow = dd[1] * (1 - R * R / Math.max(dd[0] ** 2 + dd[1] ** 2, R * R)) * kappa;
  const fallen = smooth(u2, 0.06, 0.72), day = [-n[0], -n[1], -0.04], tilt = L.th - th;
  const talk = [0, 1, 2, 3].map((q) => 1 - smooth(Math.abs(x - q) / 0.38)), calm = 1 - storm;
  kit.set(cut, {
    size: [W, H], fine: 1 / s.ratio, gap: gap * 2 ** (1.7 * hump), deep: 0.85 * hump,
    personField: fields.person, waveField: fields.wave, mountField: fields.mountain, personMap: maps.person, waveMap: maps.wave, mountMap: maps.mountain, earthMap: maps.earth, grain: maps.grain, quiet: maps.quiet,
    person, wave: [lip[0] - 575 * sx, floor - 960 * sy, sx, sy], waveOn: x < 1 ? waveOn : 0, waveInk: x < 1 ? arrive : 0, silk: L.tall ? 0.5 : 0.2, face, sweep: [W * mix(-0.2, 1.3, clamp((u0 - 0.52) / 0.36)), W * mix(-0.2, 1.3, clamp((u1 - 0.36) / 0.28))],
    mountTurn: turn, mountShift: shift, mountOn: x > 1 ? 1 - smooth(u2, 0.86, 0.96) : 0, mountScale: ms, cliff: smooth(u2, 0, 0.12),
    lensA, lensB, zero, sun, sea: [L.hor, H - L.hor, x * 2.6, 0.165 * (1 + 0.3 * storm) * (1 - 0.6 * u0)],
    water: [mix(0.46, 0.2, u0) + 0.1 * storm, mix(0.34, 0.24, u0), mix(0.2, 0.16, u0), mix(1.25, 0.9, u0)],
    cloud: 1 - smooth(u0, 0.35, 0.85), gust: x * 0.05, skyA: [mix(0.10, 0.04, u0), mix(mix(0.46, 0.10, smooth(u0, 0.5, 1)), 0.5, storm), H * mix(0.5, 0.7, u0), H * mix(1.05, 0.9, u0)], skyB: [0.05, 0.17, L.tall ? H * mix(0.075, 0.05, u2) : H * 0.12, H * 0.8],
    globe: [c[0], c[1], R, x > 2 ? smooth(u2, 0, 0.22) : 0], ball: [c[0], c[1], R, x > 2 ? L.R : 0], drift: [kappa, sun[1] - flow],
    axis: n, spin: [Math.cos(tilt), Math.sin(tilt)], day: day.map((q) => q / Math.hypot(...day)), fall: fallen, streams: smooth(u2, 0.6, 1) * 1.05, blank: smooth(x, 2.36, 2.56),
    touch: [face < 0 ? W - hand.x : hand.x, hand.y, L.tall ? 38 : 58 * H / 900, hand.w * 0.7], talk, bar: L.tall ? 80 : 98, reach: L.sun[0][1], dry: x < 1 ? 1 : 1 - smooth(u1, 0, 0.2),
    paper: blend(PAPER, i, i < 2 ? g : smooth(f, 0.25, 0.85)), ink: blend(INK, i, i < 2 ? g : smooth(f, 0, 0.7)), warm: blend(WARM, i, g), white: WHITE,
  });
  const q = weave(W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.bindBuffer(gl.ARRAY_BUFFER, q.points);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.order);
  gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, 0);
  root.style.setProperty('--ink', x > 2.46 ? '#f6ecdc' : '#1d155c');
};
const feel = (e, on) => { hand.tx = e.clientX; hand.ty = e.clientY; if (hand.w < 0.02) { hand.x = hand.tx; hand.y = hand.ty; } hand.goal = on ? 1 : 0; if (stage) stage.keep(1.2); };
addEventListener('pointerdown', (e) => feel(e, true));
addEventListener('pointermove', (e) => feel(e, true));
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => feel(e, e.pointerType === 'mouse'));
root.addEventListener('pointerleave', (e) => feel(e, false));
(async () => {
  const flat = { flip: false, mip: false };
  speck();
  await Promise.all([
    field('person', 240, 240, 64, -290, -190, 6), field('wave', 278, 210, 48, -360, -360, 8), field('mountain', 285, 210, 32, -440, -420, 8),
    plate('person', ['tone', 'clear', 'warm'], 1080, 1080), plate('wave', ['tone', 'clear', 'warm', 'white'], 1080, 720), plate('mountain', ['tone', 'clear', 'warm'], 1192, 619),
    Promise.all(['land', 'albedo'].map((n) => kit.load(`data/${n}.webp`, flat))).then(([r, g]) => press('earth', r, g, g, g, 1024, 1024)),
    document.fonts.load('560 60px Engraver'), document.fonts.load('450 18px Text'),
  ]);
  await document.fonts.ready;
  stage = createStage({ draw, room: 0.22, time: (leg, way) => (way > 0 ? [2.1, 2, 2.2] : [1.5, 1.5, 1.6])[leg] });
  requestAnimationFrame(() => { window.__ready = true; });
})();
