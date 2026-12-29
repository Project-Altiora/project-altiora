const canvas = document.querySelector('.picture'), kit = createGL(canvas), gl = kit.gl;
const cut = kit.program(FRAGMENT, VERTEX.replace('in vec2 a;', 'in vec2 p;').replace(/\ba\*size/g, 'p*size').replace('a.x*2.-1., 1.-a.y*2.', 'p.x*2.-1., 1.-p.y*2.'));
const maps = {};
let mesh = null, plan = null;
const field = async (url, w, h, scale) => {
  const raw = new Int16Array(await (await fetch(url)).arrayBuffer()), data = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) data[i] = raw[i] / scale;
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, data);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  return { texture };
};
const speck = () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, n = 256, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d'), im = g.createImageData(n, n), layer = (s) => { const a = Array.from({ length: s * s }, rnd); return (x, y) => { x *= s / n; y *= s / n; const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), at = (p, q) => a[(p % s) + (q % s) * s]; return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v); }; };
  const A = layer(16), B = layer(32), C = layer(64);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = (A(x, y) * 0.45 + B(x, y) * 0.35 + C(x, y) * 0.2) * 255, i = (x + y * n) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  return kit.texture(c, { wrap: gl.REPEAT });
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
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
const PAPER = ['#ffc7a1', '#ffe3cf', '#d7defb', '#f4ecdf'].map(hex), INK = ['#251a6b', '#2a1660', '#1f1a66', '#0b0a2a'].map(hex), WARM = ['#e8452f', '#e8452f', '#f0512f', '#ff7a4d'].map(hex), GLOW = ['#fffaf0', '#fffaf0', '#fff6d8', '#ff9a62'].map(hex);
const blend = (list, x) => { const i = Math.min(2, Math.floor(x)), f = x - i; return list[i].map((c, k) => mix(c, list[i + 1][k], f)); };
const draw = (s) => {
  const { width: W, height: H, x } = s, [w, h] = kit.size(s), wide = W > H, w1 = clamp(1 - Math.abs(x - 1)), w2 = clamp(1 - Math.abs(x - 2)), w3 = clamp(x - 2);
  const hor = wide ? H * 0.68 : H * 0.72, k = wide ? H / 900 : W / 520;
  const person = [wide ? W * 0.50 : W * 0.5 - 330 * k * 0.95, wide ? H * 0.085 : H * 0.44, k * 0.98, w1];
  const mk = wide ? Math.max(W / 1420, H / 900) : H * 0.6 / 737, mount = [wide ? 0 : W * 0.5 - 548 * mk, H - 737 * mk, mk, w2];
  const sun = [wide ? W * 0.63 : W * 0.6, hor, wide ? H * 0.2 : W * 0.26, 1];
  const ball = wide ? [W * 0.70, H * 0.60, H * 0.44, w3] : [W * 0.56, H * 0.72, W * 0.56, w3];
  kit.set(cut, {
    size: [W, H], fine: 1 / s.ratio, gap: wide ? 4 * H / 900 : 3.2, night: smooth(x, 2, 3), swellness: 1,
    fieldA: maps.fieldA, fieldB: maps.fieldB, personTone: maps.personTone, personSoft: maps.personSoft, mountTone: maps.mountTone, mountSoft: maps.mountSoft, land: maps.land, albedo: maps.albedo, lights: maps.lights, grain: maps.grain,
    person, mount, sun, sea: [hor, H - hor, x * 3, 1 - clamp(x - 1)], touch: [0, 0, 1, 0], ball, room: [-999, -999, -998, -998],
    axis: [Math.cos(0.45), Math.sin(0.45)], day: (() => { const d = [-0.78, -0.52, -0.1], l = Math.hypot(...d); return d.map((c) => c / l); })(),
    paper: blend(PAPER, x), ink: blend(INK, x), warm: blend(WARM, x), glow: blend(GLOW, x),
  });
  const m = weave(W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.points);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.order);
  gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
  document.documentElement.style.setProperty('--ink', x > 2.5 ? '#f4ecdf' : '#1d155c');
};
(async () => {
  const flat = { flip: false };
  const names = { personTone: 'person.webp', personSoft: 'person-soft.webp', mountTone: 'mountain.webp', mountSoft: 'mountain-soft.webp', land: 'land.webp', albedo: 'albedo.webp', lights: 'lights.webp' };
  await Promise.all([
    field('data/person.bin', 240, 240, 64).then((t) => { maps.fieldA = t; }),
    field('data/mountain.bin', 285, 210, 32).then((t) => { maps.fieldB = t; }),
    ...Object.entries(names).map(([k, f]) => kit.load('data/' + f, flat).then((t) => { maps[k] = t; })),
  ]);
  maps.grain = speck();
  window.stage = createStage({ draw });
  await document.fonts.ready;
  requestAnimationFrame(() => { window.__ready = true; });
})();
