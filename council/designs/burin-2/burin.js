const canvas = document.querySelector('.picture'), kit = createGL(canvas), gl = kit.gl;
const merge = kit.program(MERGE), plates = [];
const cut = (n) => plates[n] || (plates[n] = kit.program(HEAD(n) + FRAGMENT, HEAD(n) + VERTEX));
const maps = {}, fields = {}, root = document.documentElement;
let mesh = null, stage = null, edition = 0;
const settings = (filter, wrap) => {
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap);
};
const blur = (data, n, rows, step, jump) => {
  const out = new Float32Array(data.length), bell = Array.from({ length: 25 }, (_, i) => Math.exp(-((i - 12) ** 2) / 45)), sum = bell.reduce((a, b) => a + b);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { let a = 0; for (let k = -12; k <= 12; k++) a += bell[k + 12] * data[r * jump + clamp(i + k, 0, n - 1) * step]; out[r * jump + i * step] = a / sum; }
  return out;
};
const field = async (name, w, h, scale, x0, y0, cell, second) => {
  const raw = new Int16Array(await (await fetch(`data/${name}.bin`)).arrayBuffer()), data = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) data[i] = raw[i] / scale;
  const calm = blur(blur(data, w, h, 1, w), h, w, w, 1), pair = new Float32Array(raw.length * 2);
  for (let i = 0; i < raw.length; i++) { pair[i * 2] = data[i]; pair[i * 2 + 1] = calm[i]; }
  if (second) { const own = new Int16Array(await (await fetch(`data/${second.name}.bin`)).arrayBuffer()); for (let j = 0; j < second.h; j++) for (let i = 0; i < second.w; i++) pair[((j + second.y) * w + i + second.x) * 2 + 1] = own[j * second.w + i] / scale; }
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
  const empty = kit.texture(dot, { mip: false }), get = async (part) => (part ? kit.load(`data/${name}-${part}.webp`, { flip: false, mip: false }) : empty);
  const [r, g, b, a] = await Promise.all([0, 1, 2, 3].map((i) => get(parts[i])));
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
const BANK = [1680, 460];
const billow = (k) => {
  const TW = BANK[0], TH = BANK[1], c = document.createElement('canvas');
  c.width = Math.round(TW * k); c.height = Math.round(TH * k);
  const g = c.getContext('2d', { alpha: false });
  g.scale(c.width / TW, c.height / TH);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, among = (a, b) => a + (b - a) * rnd();
  const thrice = (x, r, f) => { for (const s of [-TW, 0, TW]) if (x + s + r > 0 && x + s - r < TW) { g.save(); g.translate(s, 0); f(); g.restore(); } };
  const ribbon = (n, at, t, peak) => {
    const l = [], r = [];
    for (let i = 0; i <= n; i++) { const q = i / n, w = t * Math.sin(Math.PI * (q < peak ? 0.5 * q / peak : 0.5 + 0.5 * (q - peak) / (1 - peak))) ** 0.9 / 2 + 0.1, [x, y, u, v] = at(q); l.push([x + u * w, y + v * w]); r.push([x - u * w, y - v * w]); }
    g.beginPath(); for (const p of l) g.lineTo(...p); for (const p of r.reverse()) g.lineTo(...p);
    g.fillStyle = '#ff0'; g.fill();
  };
  const arc = (x, y, r, sq, a, b, t, peak = 0.5) => ribbon(Math.max(8, Math.ceil(Math.abs(b - a) * r / 8)), (q) => { const m = a + (b - a) * q, u = Math.cos(m), v = Math.sin(m); return [x + r * u, y + r * sq * v, u, v]; }, t, peak);
  const PI = Math.PI, clamp01 = (q) => Math.max(0.06, Math.min(0.8, q)), clamp11 = (q) => Math.max(-1, Math.min(1, q));
  const head = (x, y, r, dark, far, flat) => {
    const p = far ? 5 : 5.8, sq = flat || among(0.84, 0.96), n = Math.round(r * dark / p), wob = Array.from({ length: n + 1 }, () => [among(0.75, 1.15), among(-0.10, 0.10)]), tilt = among(-0.12, 0.10) * PI;
    thrice(x, r + 6, () => {
      g.beginPath(); g.ellipse(x, y, r, r * sq, 0, 0, 7); g.rect(x - r, y, r * 2, r * 0.9); g.fillStyle = '#0f0'; g.fill();
      for (let i = 1; i <= n; i++) {
        const q = i / (n + 1), up = (0.62 - 0.5 * q) * PI * wob[i][0];
        arc(x - i * p * 0.10, y - i * p * 0.04, r - i * p, sq, tilt + wob[i][1] - up, tilt + wob[i][1] + 0.42 * PI, p * (0.80 - 0.58 * q), 0.62);
      }
      arc(x, y, r, sq, -1.05 * PI, 0.14 * PI, (far ? 1.5 : 1.8) + dark * 1.5, 0.62 + dark * 0.2);
    });
  };
  const TOWERS = [[120, 250, 150], [430, 190, 96], [742, 300, 236], [1050, 190, 120], [1330, 260, 190], [1560, 150, 84]], base = 330, all = [];
  for (const [cx, w, h] of TOWERS) {
    const rows = Math.max(2, Math.round(h / 40));
    for (let i = 0; i < rows; i++) {
      const v = (i + 0.5) / rows, half = w * Math.pow(1 - Math.pow(1 - v, 1.9), 0.62) * 0.92, r0 = (28 + 40 * v) * (0.8 + h / 620), n = Math.max(1, Math.round(half * 2 / (r0 * 1.02)));
      for (let j = 0; j < n; j++) { const q = n > 1 ? j / (n - 1) * 2 - 1 : among(-0.2, 0.2), r = r0 * 2 ** among(-0.75, 0.55) * (1 - 0.2 * q * q); all.push([cx + q * (half - r * 0.4) + among(-9, 9), base - h * (1 - v) + 30 * q * q + among(-9, 9), r, clamp01(0.10 + 0.30 * v + 0.46 * (q + 0.35) * (0.5 + 0.5 * v))]); }
    }
  }
  for (let i = 0; i < 26; i++) {
    const x = (i + among(-0.4, 0.4)) * TW / 26, near = TOWERS.reduce((m, q) => { const d = (x - q[0]) / q[1]; return Math.abs(d) < Math.abs(m) ? d : m; }, 9), low = i % 2;
    all.push([x, base + (low ? among(26, 46) : among(-4, 14)), low ? among(70, 128) : among(30, 74), clamp01((low ? 0.2 : 0.3) + 0.34 * clamp11(near * 1.4)), low ? among(0.36, 0.5) : 0]);
  }
  all.sort((a, b) => a[1] + a[2] * 0.2 - b[1] - b[2] * 0.2);
  for (const [x, y, r, d, flat] of all) head(x, y, r, d, r < 40, flat);
  g.fillStyle = '#0f0'; g.fillRect(0, base + 42, TW, TH);
  for (let y = base + 40, i = 0; y < TH - 10; i++) {
    const deep = (y - base - 40) / (TH - base - 48);
    for (let x = among(0, 200); x < TW + 200;) { const len = among(120, 520) * (1 - 0.35 * deep), a = x, t = among(1.6, 4.6) * (1 - deep * 0.75), h = among(-5, 5), y0 = y + among(-1.5, 1.5); thrice(a + len / 2, len / 2 + 8, () => ribbon(18, (q) => [a + len * q, y0 + h * Math.sin(PI * q), 0, 1], t, among(0.3, 0.7))); x += len + among(20, 150) * (1 + deep * 2); }
    y += 6 + 6 * deep;
  }
  return c;
};
const clouds = (L, ratio) => {
  const k = Math.min(2.4, L.puff * ratio);
  if (maps.cloud && Math.abs(Math.log(maps.cloud.k / k)) < 0.25) return;
  if (maps.cloud) gl.deleteTexture(maps.cloud.texture);
  maps.cloud = kit.texture(billow(k), { flip: false });
  maps.cloud.k = k;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
};
const weave = (w, h) => {
  const step = w < h * 0.95 ? 5 : 7, cols = Math.ceil(w / step), rows = Math.ceil(h / step), key = cols + 'x' + rows;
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
const book = { key: '', all: [[], [], [], []], near: [[], [], [], []], top: [] };
const boxes = (el) => {
  const out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (!n.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const b of r.getClientRects()) if (b.width > 1) out.push([b.left, b.top, b.right, b.bottom]); }
  for (const l of el.querySelectorAll('.logo,.solid')) { const b = l.getBoundingClientRect(); out.push([b.left, b.top, b.right, b.bottom]); }
  return out;
};
const measure = (W, H, key, face) => {
  const tall = W < H * 0.95, most = H * (tall ? 0.43 : 0.68);
  book.key = key;
  for (let n = 0; n < 4; n++) {
    const el = document.querySelector(`.words[data-stage="${n}"]`);
    for (let s = 1; s > 0.55; s *= 0.95) {
      el.style.setProperty('--s', s.toFixed(3));
      const b = book.all[n] = boxes(el);
      if (Math.max(...b.map((q) => q[3])) - Math.min(...b.map((q) => q[1])) < most) break;
    }
    book.near[n] = book.all[n].map((q) => (face < 0 ? [W - q[2], q[1], W - q[0], q[3]] : q));
  }
  book.top = boxes(document.querySelector('.top'));
};
const hush = (W, H) => {
  const w = 128, h = Math.max(48, Math.round(128 * H / W)), data = new Uint8Array(w * h * 4), soft = 0.045 * Math.min(W, H) + 14, line = Math.round((W < H * 0.95 ? 80 : 98) / H * h);
  book.bar = line / h * H;
  const near = (list, x, y, pad, wide, high, s) => { let d = 1e9; for (const [a, b, c, e] of list) d = Math.min(d, Math.hypot(Math.max(a - x, 0, x - c) / wide, Math.max(b - y, 0, y - e) / high)); return Math.round(255 * clamp(1 - (d - pad) / s)); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + 0.5) / w * W, y = (j + 0.5) / h * H, o = (i + j * w) * 4;
    const own = book.all.map((l) => near(l, x, y, 10, 2.2, 1, soft));
    data.set(j < line ? [near(book.top, x, y, 4, 3.2, 1, 22), Math.max(own[0], own[1], own[2]), own[3], 255] : own, o);
  }
  if (!maps.quiet) maps.quiet = { texture: gl.createTexture() };
  gl.bindTexture(gl.TEXTURE_2D, maps.quiet.texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  settings(gl.LINEAR, gl.CLAMP_TO_EDGE);
};
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const PAPER = ['#ffc49c', '#ffd9c6', '#cfd9fb', '#f6ecdc'].map(hex), INK = ['#251a6b', '#2a1660', '#1f1a66', '#0b0a2a'].map(hex), WARM = ['#e8452f', '#e9432c', '#f0512f', '#ff7446'].map(hex), WHITE = hex('#fffaf0');
const blend = (list, i, f) => list[i].map((c, k) => mix(c, list[i + 1][k], f));
const step3 = (q) => { const t = clamp((q - 1.4) / 2); return t * t * (3 - 2 * t); };
const inscribe = (W, H, L, gap, face) => {
  const svg = document.querySelector('.inscription:not(.lens)'), phase = (x, y) => {
    const dx = x - L.c[0], dy = y - L.c[1], q = L.R * L.R, sx = x - L.X, sy = y - L.sun[3][0], r = L.sun[3][1] ** 2;
    const at = (a, b) => (b - L.c[1]) * (1 - q / Math.max((a - L.c[0]) ** 2 + (b - L.c[1]) ** 2, q));
    return at(x, y) + L.sun[3][0] - at(L.X, L.sun[3][0]) - sy * r / Math.max(sx * sx + sy * sy, r) * 0.75 * (1 - 0.8 * step3(Math.sqrt(sx * sx + sy * sy) / L.sun[3][1])) - L.zero;
  };
  const Q = gap * 6, low = L.c[1] + L.R, still = phase(L.c[0], low), goal = (Math.ceil((still + (L.tall ? 15 : 22)) / Q - 0.5) + 0.5) * Q, points = [];
  for (let x = L.tall ? W * 0.02 : L.c[0] - L.R * 1.02; x <= W + 20; x += 6) {
    const dx = x - L.c[0];
    let a = L.c[1] + Math.sqrt(Math.max(L.R * L.R - dx * dx, 0)), b = H * 1.6;
    for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (phase(x, m) < goal) a = m; else b = m; }
    points.push([face < 0 ? W - x : x, (a + b) / 2]);
  }
  if (face < 0) points.reverse();
  const zoom = 0.25, size = L.tall ? 5.2 : clamp(H / 150, 5.4, 11);
  svg.setAttribute('viewBox', `0 0 ${W / zoom} ${H / zoom}`);
  svg.querySelector('path').setAttribute('d', 'M' + points.map((p) => `${(p[0] / zoom).toFixed(1)} ${(p[1] / zoom).toFixed(1)}`).join('L'));
  svg.querySelector('text').setAttribute('font-size', size / zoom);
  svg.querySelector('textPath').textContent = (() => { const out = [], walk = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT); for (let n = walk.nextNode(); n; n = walk.nextNode()) if (n.data.trim()) out.push(n.data.trim()); return out.join(' '); })();
  const lens = document.querySelector('.inscription.lens');
  lens.setAttribute('viewBox', svg.getAttribute('viewBox'));
  lens.innerHTML = svg.innerHTML.replace('id="limb"', 'id="limb2"').replace('#limb"', '#limb2"');
};
const mix2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
const far = (x, y, list) => list.reduce((d, [a, b, c, e]) => Math.min(d, Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - e))), 1e9);
const layout = (W, H) => {
  const tall = W < H * 0.95, X = W * (tall ? 0.36 : 0.5), words = book.near, low = words.map((l) => Math.max(0, ...l.map((b) => b[3])));
  const hor = H * (tall ? 0.765 : 0.69), r0 = Math.max(Math.min(tall ? W * 0.27 : H * 0.205, far(X, hor, words[0]) - 18), H * 0.1);
  const crown = Math.max(H * 0.42, low[1] + 14), k = tall ? Math.min(0.56 * W / 390, (H - crown) / 790) : 0.88 * H / 900;
  const o = [X - 112 * k, tall ? crown - 66 * k : H * 0.105], y1 = o[1] + 395 * k, r1 = Math.max(Math.min(185 * k, far(X, y1, words[1]) - 14), 120 * k);
  const sw = tall ? Math.min(0.62 * W / 390, 0.95 * H / 900) : H / 900;
  const mk = tall ? (H - Math.max(H * 0.5, low[2] + 40)) / 665 : Math.max(W / 1420, H / 900) * 1.02, mo = [W * (tall ? 0.64 : 0.715) - 872 * mk, tall ? H - 675 * mk : H - 702 * mk];
  const ry = mo[1] + mk * ridgeline((X - mo[0]) / mk), r2 = Math.max(Math.min(tall ? W * 0.13 : H * 0.115, far(X, ry, words[2]) - 14), H * 0.045);
  const r3 = tall ? Math.min(W * 0.085, H * 0.045) : H * 0.066;
  let R = tall ? Math.min(W * 0.425, H * 0.2, (H - low[3] - r3 - H * 0.045) / 2) : Math.min(H * 0.385, W * 0.27), c = tall ? [W * 0.53, H - R - H * 0.036] : [Math.min(W * 0.685, W - R * 1.12), H * 0.545];
  if (!tall) { R = Math.max(Math.min(R, far(c[0], c[1], words[3]) - 30), H * 0.26); c[0] = Math.min(c[0], X + R * 0.8); }
  const dx = c[0] - X, Sy = c[1] - Math.sqrt(Math.max(R * R - dx * dx, 0));
  const puff = tall ? clamp(W / 800, 0.42, 0.9) : 0.8 * H / 900, bank = Math.max(H * (tall ? 0.79 : 0.7), low[2] + (tall ? 150 : 40));
  const stand = Math.max(1, (tall ? 44 : 50) / (56 * mk));
  return { tall, X, k, o, sw, puff, bank, stand, sun: [[hor, r0], [y1, r1], [ry - r2 * 0.12, r2], [Sy - (tall ? W * 0.02 : H * 0.012), r3]], mk, mo, R, c, Sy, th: Math.atan2(dx, c[1] - Sy), hor };
};
const RIDGE = [738, 738, 738, 738, 723, 703, 687, 667, 647, 627, 607, 602, 593, 575, 570, 556, 534, 509, 489, 481, 465, 464, 463, 457, 439, 431, 427, 423, 414, 398, 390, 383, 381, 370, 365, 359, 356, 354, 349, 340, 335, 333, 328, 322, 322, 325, 328, 327, 324, 320, 318, 315, 310, 302, 296, 292, 283, 274, 268, 260, 258, 252, 244, 240, 236, 232, 227, 221, 214, 209, 203, 199, 194, 189, 186, 183, 181, 178, 176, 171, 166, 159, 151, 145, 140, 135, 132, 127, 123, 119, 113, 108, 102, 96, 91, 87, 83, 79, 75, 71, 66, 56, 48, 45, 39, 33, 30, 18, 11, 10, 18, 26, 33, 46, 53, 59, 64, 70, 76, 85, 89, 91, 92, 91, 98, 108, 114, 118, 120, 127, 136, 141, 147, 149, 147, 153, 151, 154, 163, 175, 188, 198, 198, 197, 197, 186, 187, 192, 198, 203, 207, 214, 220, 224, 233, 231, 234, 242, 251, 256, 257, 255, 255, 261, 271, 277, 281, 286, 291, 294, 295, 294, 293, 292, 294, 297, 287, 283];
const HEMLINE = [590.9, 597.6, 603.1, 607.4, 610.8, 613, 614.2, 614.6, 614.2, 613.2, 611.7, 609.7, 607.4, 604.7, 601.5, 597.2, 591.8, 584.8, 576.1, 565.2, 552.2, 537.9, 523.1, 508.5, 494.6, 481.7, 470, 459.7, 450.7, 443.7, 439.6, 439.2, 440.7, 440.3, 434];
const along = (a, u) => {
  if (u < 0) return a[0] + u * (a[1] - a[0]);
  const n = a.length - 1, i = Math.min(Math.floor(u), n - 1), t = Math.min(u - i, 1), p = a[Math.max(i - 1, 0)], q = a[i], r = a[i + 1], s = a[Math.min(i + 2, n)];
  return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
};
const ridgeline = (x) => along(RIDGE, x / 8), seam = (x) => along(HEMLINE, (x - 200) / 20);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lines = [new Float32Array(192), new Float32Array(192)];
const hand = { x: 0, y: 0, w: 0, goal: 0, tx: 0, ty: 0, up: 0, t: 0 }, MAG = 2.6;
const draw = (s) => {
  const { width: W, height: H, x } = s, [w, h] = kit.size(s), face = getComputedStyle(root).direction === 'rtl' ? -1 : 1, key = [W, H, face, root.lang, edition].join(), fresh = key !== book.key;
  if (fresh) measure(W, H, key, face);
  const L = layout(W, H), i = Math.min(2, Math.floor(x)), f = x - i, u0 = clamp(x), u1 = clamp(x - 1), u2 = clamp(x - 2);
  const pitch = L.tall ? [clamp(W / 95, 3.4, 4.8), clamp(W / 78, 4, 6.5), clamp(W / 106, 3.4, 4.6)] : [clamp(H / 205, 3.6, 4.8), clamp(H / 150, 4.6, 8.5), clamp(H / 214, 3.6, 4.8)], gap = mix(pitch[0], pitch[2], smooth(u2, 0.1, 0.9));
  const dt = clamp(s.t - hand.t, 0, 0.05), follow = 1 - Math.exp(-dt * 16);
  hand.t = s.t;
  hand.x = mix(hand.x, hand.tx, follow); hand.y = mix(hand.y, hand.ty, follow);
  const near = Math.round(x), busy = Math.abs(x - near) > 0.02 || far(hand.tx, hand.ty - hand.up, book.all[near]) < (hand.up ? 50 : 26) || hand.ty - hand.up < (L.tall ? 76 : 88);
  hand.w = mix(hand.w, hand.goal && !busy ? 1 : 0, 1 - Math.exp(-dt * 11));
  const [a, b] = [L.sun[i], L.sun[i + 1]], g = smooth(f), sun = [L.X, mix(a[0], b[0], g), mix(a[1], b[1], g), 0];
  const mid = [L.X, mix(L.sun[0][0], L.sun[1][0], 0.5)], m = smooth(u0, 0.46, 1), k = mix(L.sw / 0.77, L.k, m);
  const lip = mix2([mid[0] - 188 * L.sw, mid[1] - 125 * L.sw], [L.o[0] + 85 * L.k, L.o[1] + 365 * L.k], m);
  lip[0] += (1 - smooth(u0, 0, 0.44)) * W * 0.95;
  const rise = mix(0.36, 1, smooth(u0, 0.03, 0.46)), sx = k * 0.77, sy = sx * rise, floor = lip[1] + 580 * sx;
  const human = smooth(u0, 0.58, 0.95), arrive = smooth(u0, 0, 0.05), waveOn = arrive * (1 - human), storm = smooth(u0, 0.04, 0.36) * (1 - smooth(u0, 0.6, 0.97));
  const person = [lip[0] - 85 * k, lip[1] - 365 * k, k, human];
  const hump = smooth(u1, 0, 0.4) * (1 - smooth(u1, 0.6, 1)) * (0.92 + 0.08 * Math.sin(Math.PI * u1) ** 2), Z = 2 ** (-Math.max(2.5, Math.log2(W / (250 * L.k))) * hump), wb = smooth(u1, 0.38, 0.62), half = [W / 2, H / 2];
  const ua = [656, seam(656)], pa = [L.o[0] + ua[0] * L.k, L.o[1] + ua[1] * L.k], ca = mix2(pa, half, smooth(u1, 0, 0.5));
  const ub = [548, ridgeline(548)], pb = [L.mo[0] + ub[0] * L.mk, L.mo[1] + ub[1] * L.mk], cb = mix2(half, pb, smooth(u1, 0.5, 1));
  const lensA = [pa[0] - ca[0] * Z, pa[1] - ca[1] * Z, Z, x < 2 ? 1 - wb : 0], lensB = [pb[0] - cb[0] * Z, pb[1] - cb[1] * Z, Z, x < 2 ? wb : 1];
  const zero = [pa[1] + L.k * fields.person.at(...ua), pb[1] + L.mk * fields.mountain.at(...ub)];
  L.zero = zero[1];
  if (fresh) { hush(W, H); inscribe(W, H, L, pitch[2], face); }
  sun[3] = 0.75 * (x < 1 || x > 2 ? 1 : 1 - smooth(u1, 0, 0.2) + smooth(u1, 0.8, 1));
  const R = L.R * 2 ** (3.4 * (1 - smooth(u2, 0.02, 1))), S = [mix(W * 0.6, L.X, smooth(u2, 0, 0.8)), mix(H * 1.12, L.Sy, smooth(u2, 0, 0.92))], th = L.th * smooth(u2, 0.15, 1), n = [Math.sin(th), Math.cos(th)];
  const c = [S[0] + R * n[0], S[1] + R * n[1]], ms = L.mk * 2 ** (-3.2 * smooth(u2, 0, 0.85)), base = [mix((W * 0.6 - L.mo[0]) / L.mk, 872, smooth(u2, 0, 0.6)), mix(mix((H * 1.12 - L.mo[1]) / L.mk, 600, smooth(u2, 0, 0.26)), -70, smooth(u2, 0.45, 0.95))];
  const turn = [n[1] / ms, n[0] / ms, -n[0] / ms, n[1] / ms], shift = [base[0] - turn[0] * S[0] - turn[2] * S[1], base[1] - turn[1] * S[0] - turn[3] * S[1]];
  const kappa = mix(0.5, 1, smooth(u2, 0.1, 1)), dd = [sun[0] - c[0], sun[1] - c[1]], flow = dd[1] * (1 - R * R / Math.max(dd[0] ** 2 + dd[1] ** 2, R * R)) * kappa;
  const day = [-n[0], -n[1], -0.04], tilt = L.th - th;
  const talk = [0, 1, 2, 3].map((q) => 1 - smooth(Math.abs(x - q) / 0.38)), calm = 1 - storm;
  const after = s.since < 2 ? (1 - Math.exp(-7 * s.since)) * Math.exp(-2.1 * s.since) * (1 - smooth(s.since / 2)) : 0, gust = still ? 0 : (6 * Math.min(1, Math.abs(s.v) * 0.7) + 9 * after) * H / 900;
  const deep = x > 1 && x < 2 ? smooth(u1, 0.01, 0.2) * (1 - smooth(u1, 0.72, 0.98)) : 0, shut = smooth(u1, 0.3, 0.52), size = k / (i ? Z : 1), bold = mix(2.9 * k, L.tall ? 5 : 7.5 * H / 900, hump);
  if (i === 1 && wb > 0) for (let q = 0; q < 192; q++) {
    const sx = W * q / 190;
    lines[0][q] = (person[1] + k * seam((sx * Z + lensA[0] - person[0]) / k) - lensA[1]) / Z;
    lines[1][q] = (L.mo[1] + L.mk * ridgeline((sx * Z + lensB[0] - L.mo[0]) / L.mk) - lensB[1]) / Z;
  }
  const top = [(L.mo[0] + 872 * L.mk - lensB[0]) / Z, 0], climb = smooth(u1, 0.7, 0.97), thaw = clamp((u1 - 0.68) / 0.27);
  if (x > 1.6) clouds(L, s.ratio);
  const sink = i > 1 ? smooth(u2, 0, 0.5) : 1 - smooth(u1, 0.72, 1);
  const look = {
    size: [W, H], fine: 1 / s.ratio, gap: gap * 2 ** (1.7 * hump), weave: pitch[1] / pitch[0], deep: [deep, mix(0.3, -0.02, shut), mix(0.56, 0.1, shut)], thin: L.tall ? 1.1 : 1.2 * clamp(H / 900, 0.85, 1.5), sky: [W * (L.tall ? 0.9 : mix(0.6, 0.46, u1)), H * mix(0.46, 0.34, u1), mix(1.25, 1.1, u1) * (1 - deep) * (1 - smooth(u2, 0.1, 0.4)), mix(1.22, -0.3, smooth(u0, 0.5, 1))],
    personField: fields.person, waveField: fields.wave, mountField: fields.mountain, personMap: maps.person, personInk: maps.pen, waveMap: maps.wave, mountMap: maps.mountain, earthMap: maps.earth, grain: maps.grain, quiet: maps.quiet,
    person, pen: [size * s.ratio, 1 / (size * 1080), bold / size - 2.9, Math.max(0, -Math.log2(k * s.ratio)) + 3 * smooth(u1, 0.01, 0.16)], wave: [lip[0] - 575 * sx, floor - 960 * sy, sx, sy], waveOn, waveInk: arrive, dawn: s.t < 2 && x < 1 && !still ? W * mix(-0.2, 1.3, smooth(s.t / 2)) : 1e6, face,
    sweep: i ? W * mix(-0.2, 1.3, clamp((u1 - 0.36) / 0.28)) : W * mix(-0.2, 1.3, clamp((u0 - 0.57) / 0.36)), hemline: lines[0], ridge: lines[1], thread: [mix(-W * 0.6, top[0], climb), mix(W * 1.5, top[0], smooth(u1, 0.5, 0.66)), mix(bold, L.tall ? 1.4 : 2.2 * H / 900, smooth(u1, 0.6, 0.8)), W * 0.03],
    mountTurn: turn, mountShift: shift, mountOn: x > 1 ? 1 - smooth(u2, 0.86, 0.96) : 0, mountScale: ms, cliff: smooth(u2, 0, 0.12),
    lensA, lensB, zero, sun, sea: [L.hor + H * 0.6 * smooth(u1, 0.02, 0.27), H - L.hor, x * 2.6, 0.165 * (1 + 0.3 * storm) * (1 - 0.6 * u0)],
    water: [mix(0.5, 0.2, u0) + 0.16 * storm, mix(0.95, 0.75, u0), mix(0.06, 0.1, u0), mix(1.25, 0.9, u0)],
    corona: L.tall ? H * mix(0.075, 0.05, u2) : H * 0.12, rough: [mix(0.12, 0.2, 0), 0.72], crisp: Math.max(1, 1.8 * (i > 1 ? ms : L.mk / Z) * s.ratio), folk: [(i > 1 ? ms : L.mk / Z) * s.ratio * L.stand, 1 / L.stand], climber: maps.climber, cloudMap: maps.cloud, cloud: [W * (L.tall ? 0.5 : 0.62) - 742 * L.puff + (x - 2) * W * 0.12, L.bank - 66 * L.puff + sink * H * (i > 1 ? 0.85 : 0.5), L.puff, x > 1.6 && sink < 1 ? 1 : 0], thaw: W * mix(-0.25, 1.25, thaw), night: [H * mix(-0.15, 1.2, clamp((u2 - 0.4) / 0.32)), 9 / H],
    globe: [c[0], c[1], R, x > 2 ? smooth(u2, 0, 0.22) : 0], ball: [c[0], c[1], R, x > 2 ? L.R : 0], drift: [kappa, sun[1] - flow],
    axis: n, spin: [Math.cos(tilt), Math.sin(tilt)], day: day.map((q) => q / Math.hypot(...day)), streams: 1.15 * clamp(H / 900, 0.9, 1.4), every: mix(4, 6, smooth(u2, 0.1, 0.4)), blank: smooth(x, 2.42, 2.49), breath: [gust, s.t * 4.2],
    glass: [0, 0, 0, 0], lens: [0, 0], talk, bar: book.bar, reach: L.sun[0][1], dry: x < 1 ? 1 : 1 - smooth(u1, 0, 0.2),
    paper: blend(PAPER, i, i < 2 ? g : smooth(f, 0.25, 0.85)), ink: blend(INK, i, i < 2 ? g : smooth(f, 0, 0.7)), warm: blend(WARM, i, g), white: WHITE,
  }, plate = cut(i);
  kit.set(plate, look);
  const q = weave(W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.bindBuffer(gl.ARRAY_BUFFER, q.points);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.order);
  gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, 0);
  const wide = (L.tall ? 58 : clamp(H * 0.092, 64, 130)) * hand.w, lens = document.querySelector('.inscription.lens'), under = document.querySelector('.inscription:not(.lens)');
  const shown = wide > 2 && x > 2.9, hole = shown ? `radial-gradient(circle at ${hand.x}px ${hand.y - hand.up}px, transparent ${wide}px, #000 ${wide + 0.5}px)` : 'none';
  lens.style.display = shown ? '' : 'none';
  under.style.webkitMaskImage = hole; under.style.maskImage = hole;
  if (wide > 2) {
    const [gx, gy, ly] = [hand.x, hand.y, hand.y - hand.up], zoom = mix(1.2, MAG, hand.w), e = wide + 3, r = s.ratio;
    gl.enable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.scissor(Math.floor((gx - e) * r), Math.floor((H - ly - e) * r), Math.ceil(e * 2 * r), Math.ceil(e * 2 * r));
    kit.set(plate, { ...look, glass: [face < 0 ? W - gx : gx, gy, wide, zoom], lens: [face < 0 ? W - gx : gx, ly], fine: look.fine / zoom });
    gl.drawElements(gl.TRIANGLES, q.count, gl.UNSIGNED_INT, 0);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
    lens.style.transformOrigin = `${gx}px ${gy}px`; lens.style.transform = `translate(0,${ly - gy}px) scale(${zoom})`; lens.style.clipPath = `circle(${Math.max(0, wide - 4) / zoom}px at ${gx}px ${gy}px)`;
  }
  root.style.setProperty('--ink', x > 2.46 ? '#f6ecdc' : '#1d155c');
};
const feel = (x, y, on, up = 0) => { hand.tx = x; hand.ty = y; if (on) hand.up = up; if (hand.w < 0.03) { hand.x = x; hand.y = y; } hand.goal = on ? 1 : 0; if (stage) stage.keep(0.9); };
const grip = { id: null, x: 0, y: 0, timer: 0, held: false };
const lift = 92;
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  clearTimeout(grip.timer);
  Object.assign(grip, { id: e.pointerId, x: e.clientX, y: e.clientY, held: false });
  if (!e.target.closest('a,button')) grip.timer = setTimeout(() => { grip.held = true; feel(grip.x, grip.y, true, lift); }, 220);
}, true);
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') { feel(e.clientX, e.clientY, !e.target.closest('a,button')); return; }
  if (e.pointerId !== grip.id) return;
  if (grip.held) { feel(e.clientX, e.clientY, true, lift); e.stopImmediatePropagation(); } else if (Math.hypot(e.clientX - grip.x, e.clientY - grip.y) > 7) clearTimeout(grip.timer);
}, true);
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (e.pointerId !== grip.id) return; clearTimeout(grip.timer); if (grip.held) feel(hand.tx, hand.ty, false); grip.id = null; grip.held = false; }, true);
root.addEventListener('pointerleave', () => feel(hand.tx, hand.ty, false));
window.__again = () => { edition++; if (stage) stage.wake(); };
(async () => {
  const flat = { flip: false, mip: false };
  speck();
  await Promise.all([
    field('person', 240, 240, 64, -290, -190, 6, { name: 'face', w: 60, h: 92, x: 44, y: 40 }), field('wave', 278, 210, 48, -360, -360, 8), field('mountain', 285, 210, 32, -440, -420, 8),
    plate('person', ['tone', 'skin'], 1080, 1080), kit.load('data/person-ink.webp', { flip: false }).then((t) => { maps.pen = t; }), kit.load('data/climber.webp', { flip: false }).then((t) => { maps.climber = t; }), plate('wave', ['tone', 'clear', 'warm', 'white'], 1080, 720), plate('mountain', ['tone', 'clear', 'warm'], 1192, 619),
    Promise.all(['land', 'albedo'].map((n) => kit.load(`data/${n}.webp`, flat))).then(([r, g]) => press('earth', r, g, g, g, 1024, 1024)),
    document.fonts.load('560 60px Engraver'), document.fonts.load('450 18px Text'),
  ]);
  await document.fonts.ready;
  stage = createStage({ draw, room: 0.18, settle: 2, time: (leg, way) => (way > 0 ? [2.2, 2.2, 2.2] : [1.6, 1.6, 1.6])[leg] });
  if (/Apple/.test(navigator.vendor)) { const seek = window.__seek, next = () => new Promise((r) => requestAnimationFrame(r)); window.__seek = async (...a) => { for (let i = 0; i < 3; i++) { seek(...a); gl.finish(); await next(); } return true; }; }
  stage.keep(2.3);
  for (const n of [1, 2]) setTimeout(() => cut(n), 250 * n);
  setTimeout(() => { measure(innerWidth, innerHeight, '', 1); book.key = ''; clouds(layout(innerWidth, innerHeight), Math.min(devicePixelRatio || 1, 2)); }, 900);
  requestAnimationFrame(() => { window.__ready = true; });
})();
