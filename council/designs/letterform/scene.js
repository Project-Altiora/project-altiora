const HUE = { pink: '#F7A8A4', ember: '#FF6B3D', brick: '#F96233', glow: '#FF7C50', cream: '#FFF3DC', sand: '#FFD39B', honey: '#FFB56B', wine: '#5B0F38', rose: '#A02450', plum: '#2C0A2A', night: '#170A2E', deep: '#0D0620', blue: '#2433C4', navy: '#171C70', cloud: '#F9C4B4', blush: '#F08E88', dusk: '#6B1746' };
for (const k of Object.keys(HUE)) HUE[k] = hex(HUE[k]);
const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const WORD = ['o', 'A', 'i', 'l', 'r', 'a', 't'];
const TIME = [1.9, 2.4, 2.5];
const HEAD = 897;

const clock = (() => {
  const made = {};
  return (x, T) => {
    const w = 8.4, k = 0.42 * T, table = made[T] || (made[T] = Array.from({ length: 401 }, (_, i) => { const t = i / 250; return 1 + (-1 + (k - w) * t + (2 * w * k - w * w) / 2 * t * t) * Math.exp(-w * t); }));
    if (x <= 0) return 0;
    let a = 0, b = 400;
    if (x >= table[b]) return b / 250;
    while (b - a > 1) { const m = (a + b) >> 1; if (table[m] <= x) a = m; else b = m; }
    return (a + (x - table[a]) / (table[b] - table[a])) / 250;
  };
})();
const swell = (t, a, b, p = 2, q = 3) => { t = clamp((t - a) / (b - a)); let sum = 0, all = 0; for (let i = 0; i < 48; i++) { const s = (i + 0.5) / 48, v = Math.pow(s, p - 1) * Math.pow(1 - s, q - 1); all += v; sum += v * clamp(t * 48 - i); } return sum / all; };
const DIRECT = [
  (t) => { const e = swell(t, 0, 1, 2.2, 3); return { near: e, far: e, lens: e }; },
  (t) => ({ near: swell(t, 0, 0.44, 2, 1.6), far: swell(t, 0.17, 1, 3.4, 3.2), lens: swell(t, 0.1, 1, 3, 3), gaze: swell(t, 0.2, 0.96, 3, 3) }),
  (t) => ({ near: swell(t, 0, 0.52, 2, 1.6), far: swell(t, 0.2, 1, 3, 3.4), lens: swell(t, 0, 0.9, 2, 3), gaze: swell(t, 0.1, 0.9, 3, 3) }),
];
const nod = (t) => (t <= 0 || t > 1.5 ? 0 : Math.exp(-1.7 * t) * Math.pow(Math.sin(Math.PI * t / 0.5), 2) * (t < 1 ? 1 : 1 - ease((t - 1) / 0.5)));

function createScene(canvas) {
  const world = createWorld(canvas), { kit, gl, P } = world, { max, min, atan } = Math;
  let L = null;

  const layout = (w, h) => {
    if (L && L.w === w && L.h === h) return L;
    if (L) for (const k of L.own) world.drop(L.mesh[k]);
    const tall = h > w, m = tall ? max(10, w * 0.03) : max(24, w * 0.024), room = tall ? 0.48 * h : 0.56 * h;
    const ratio = (w - 2 * m) / room, grow = clamp((3829 / ratio - 1190) / 2380, -0.1, 1.7), type = drawWord(between(grow));
    const q0 = min((w - 2 * m) / type.width, room * 1.02 / type.top), left = (w - q0 * type.width) / 2, base = tall ? 0.645 * h : 0.735 * h, f0 = tall ? 0.95 * h : 0.74 * w, px0 = w / 2;
    const depth = { A: 6, l: 0.36, t: 0.2, i: 1, o: 40, r: 0.3, a: 0.23 };
    const summit = tall ? { HA: 1190, aw: 1120, ax: 500, AT: 350, At: 70, bar: 470, h: 46 } : { HA: 1190, aw: 1640, ax: 760, AT: 470, At: 84, bar: 500, h: 52 };
    const stops = { i: drawWord(between(0)), A: drawWord({ ...between(0), ...summit }), o: drawWord({ ...between(0), oW: 788, inn: 272, X: 760, h: 34, k: 0.5523, kv: 0.5523, ki: 0.56, kiv: 0.56 }) };
    const meshes = {}, put = {}, own = [];
    const add = (k, a, b) => { meshes[k] = world.upload(mesh(a, b)); own.push(k); };
    for (const k of WORD) {
      add(k, type.glyphs[k], (stops[k] || type).glyphs[k]);
      const z = depth[k];
      put[k] = { x: (left + type.at[k][0] * q0 - px0) * z / f0, y: 0, z, s: q0 * z / f0, deep: 0.13 * z, u: type.at[k][0] };
    }
    add('door', type.holes.A, stops.A.holes.A);
    add('eye', type.holes.o, stops.o.holes.o);
    { const only = (g) => g.filter((p) => p.dot); add('sun', only(type.glyphs.i), only(stops.i.glyphs.i)); }
    const point = (k, u, v) => [put[k].x + u * put[k].s, v * put[k].s, put[k].z];
    const rests = [];
    rests[0] = { f: f0, px: px0, py: base, pitch: 0, C: [0, 0.0006, 0] };
    {
      const lens = { f: f0, px: tall ? w * 0.4 : w * 0.56, py: tall ? h * 0.93 : h * 0.86, pitch: 0, w, h }, d = tall ? min(w * 0.56, h * 0.27) : h * 0.46, x = tall ? w * 0.55 : w * 0.735, top = tall ? h * 0.515 : h * 0.118;
      rests[1] = { ...lens, C: solve(lens, [[point('i', 115, HEAD), 'x', x], [point('i', 115, HEAD + 131), 'y', top], [point('i', 115, HEAD - 131), 'y', top + d]]) };
    }
    {
      const hy = tall ? h * 0.965 : h * 0.955, py = tall ? h * 0.72 : h * 0.64, f = tall ? f0 * 0.9 : f0 * 0.8, lens = { f, px: tall ? w * 0.34 : w * 0.46, py, pitch: atan((hy - py) / f), w, h };
      rests[2] = { ...lens, C: solve(lens, [[point('A', summit.ax, 1190), 'x', tall ? w * 0.56 : w * 0.655], [point('A', summit.ax, 1190), 'y', tall ? h * 0.565 : h * 0.262], [point('A', summit.ax, 0), 'y', tall ? h * 1.07 : h * 1.06]]) };
    }
    {
      const lens = { f: f0, px: tall ? w * 0.5 : w * 0.6, py: tall ? h * 0.855 : h * 0.805, pitch: 0, w, h };
      rests[3] = { ...lens, C: solve(lens, [[point('o', 394, 0), 'x', tall ? w * 0.5 : w * 0.715], [point('o', 394, -14), 'y', tall ? h * 0.895 : h * 0.86], [point('o', 394, 774), 'y', tall ? h * 0.485 : h * 0.125]]) };
    }
    const sun = point('i', 115, HEAD), door = point('A', summit.At + (summit.aw - summit.AT - summit.At) * 0.5, 0);
    const gates = [rests[1].C, sun, [door[0], rests[2].C[1] * 1.1, put.A.z + put.A.deep * 1.6]];
    const sA = put.A.s * (tall ? 0.15 : 0.13), so = put.o.s * 0.2;
    put.top = { x: put.A.x + summit.ax * put.A.s - 115 * sA, y: 1190 * put.A.s - 60 * sA, z: put.A.z - 0.02, s: sA, deep: 0.13 * sA / put.i.s, u: 0 };
    put.gate = { x: 0, y: 0, z: put.o.z, s: so, deep: 0.13 * so / put.i.s, u: 0 };
    meshes.top = meshes.gate = meshes.i;
    L = { w, h, tall, type, mesh: meshes, own, put, rests, gates, marks: [null, point('A', summit.ax, 1190), point('o', 394, 0)], base, q0, f0, left, point, summit };
    const root = document.documentElement.style;
    root.setProperty('--axis', (left + (type.at.o[0] + 345) * q0).toFixed(1) + 'px');
    root.setProperty('--line', (base - (type.X + 14) * q0).toFixed(1) + 'px');
    return L;
  };

  const camera = (x) => {
    const n = min(2, Math.floor(x)), move = DIRECT[n](clock(x - n, TIME[n])), a = L.rests[n], b = L.rests[n + 1], G = L.gates[n];
    const C = a.C.map((v, i) => v + (G[i] - v) * move.near + (b.C[i] - G[i]) * move.far), at = (k) => lerp(a[k], b[k], move.lens), f = at('f'), px = at('px');
    let yaw = 0;
    if (move.gaze !== undefined) {
      const T = L.marks[n], across = (r) => r.px + r.f * (T[0] - r.C[0]) / (T[2] - r.C[2]), sx = lerp(across(a), across(b), move.gaze);
      yaw = Math.atan2(T[0] - C[0], T[2] - C[2]) - atan((sx - px) / f);
    }
    return view({ C, f, px, py: at('py'), yaw, pitch: at('pitch'), w: L.w, h: L.h });
  };

  let V = null, x = 0, shown = '', bow = 0;
  const form = (k) => (k === 'A' ? ease((x - 1) / 0.9) : k === 'i' ? ease(x / 0.9) : k === 'o' ? ease(x - 1.2) : k === 'top' || k === 'gate' ? 1 : 0);
  const values = (k, pal, extra) => {
    const p = L.put[k], lean = p.lean || 0;
    return { cam: V.m, at: [p.x, p.y, p.z], size: [p.s, p.deep, form(k)], mirror: 1, dry: -9, pose: [Math.cos(lean), Math.sin(lean), -10 * bow, -44 * bow], lamp: pal.lamp || [L.put.i.u + 115 - p.u, 900], face: pal.face, lit: pal.lit, shade: pal.shade, sun: pal.sun, ...extra };
  };
  const tone = (pal, k) => (pal.own && pal.own[k] ? { ...pal, ...pal.own[k] } : pal);
  const ground = (pal) => {
    gl.disable(gl.DEPTH_TEST);
    kit.set(P.ground, { d0: V.d0, dx: V.dx, dy: V.dy, px: [L.w, L.h], sky: pal.sky, low: pal.low || pal.sky, sea: pal.sea, edge: pal.edge || [0, 0] });
    kit.fill();
  };
  const echo = (list, pal, cut = [40, 1.05, 0.09, 12]) => {
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
    for (const k of list) { const own = tone(pal, k); world.draw(P.mirror, L.mesh[k].mirror, values(k, own, { mirror: -1, face: own.echo, sun: own.echosun || own.echo, cut })); }
    gl.disable(gl.BLEND);
  };
  const solid = (list, pal) => {
    gl.enable(gl.DEPTH_TEST);
    for (const k of list) {
      const own = tone(pal, k), v = values(k, own);
      gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); world.draw(P.wall, L.mesh[k].wall, v); gl.disable(gl.CULL_FACE);
      gl.depthFunc(gl.ALWAYS); world.draw(P.face, L.mesh[k].face, v); gl.depthFunc(gl.LEQUAL);
    }
  };
  const mark = (part, k, z, ref, depth) => {
    depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
    gl.colorMask(false, false, false, false); gl.depthMask(false); gl.stencilFunc(gl.EQUAL, ref, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    world.draw(P.face, part, values(k, { face: [0, 0, 0], sun: [0, 0, 0] }, { at: [L.put[k].x, L.put[k].y, z] }));
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthMask(true); gl.colorMask(true, true, true, true);
  };
  const path = (pal) => {
    const C = V.C, o = L.put.o, foot = [o.x + 394 * o.s, 0, o.z], list = [], reach = foot[2] - C[2], eye = 110 * o.s / reach, body = 115 * L.put.gate.s / reach, step = L.tall ? 0.5 : 0.72;
    for (let j = 0; j < 70; j++) {
      const z = foot[2] - 0.6 - j * step, d = z - C[2];
      if (d < 0.25) break;
      const k = 1 - d / reach, cx = lerp(C[0], foot[0], d / reach), rough = 0.72 + 0.56 * (((j * 7919) % 13) / 12), wide = eye * d * (0.9 + 2.1 * k * k) * rough, gap = body * d * (1 + 1.5 * k * k), zz = z + step * (0.34 + 0.16 * k);
      const push = (a, b) => { const e = (zz - C[2]) / d; list.push([[cx + a, 0, z], [cx + b, 0, z], [cx + (zz - z) * (foot[0] - C[0]) / reach + a * e, 0, zz], [cx + (zz - z) * (foot[0] - C[0]) / reach + b * e, 0, zz]]); };
      push(-wide, -gap); push(gap, wide * (0.8 + 0.4 * (((j * 104729) % 11) / 10)));
    }
    gl.disable(gl.DEPTH_TEST);
    world.quads(list, { cam: V.m, face: pal.path });
  };

  const paint = (s) => {
    const [W, H] = world.fit(s);
    layout(s.width, s.height);
    x = s.x;
    V = camera(x);
    bow = nod(s.since) * (1 - clamp(Math.abs(x - Math.round(x)) * 20));
    {
      const o = L.put.o, full = L.put.i.s * 40, size = lerp(L.tall ? 0.6 : 0.68, 1, swell(x - 2, 0.1, 0.95, 2, 2)), k = x < 1.3 ? 1 : size, was = o.x0 === undefined ? (o.x0 = o.x) : o.x0;
      o.s = full * k; o.deep = 5.2 * k; o.x = was + 394 * full * (1 - k);
      const g = L.put.gate; g.s = o.s * 0.2; g.deep = 0.13 * g.s / L.put.i.s; g.x = o.x + 394 * o.s - 115 * g.s; g.y = 20 * o.s; g.z = o.z;
      const top = L.put.top, from = V.project([top.x, top.y, top.z]), to = V.project([top.x, top.y + top.s * 700, top.z]);
      top.lean = Math.atan2(to[0] - from[0], from[1] - to[1]);
    }
    const z = V.C[2], inNoon = z > L.put.i.z - 0.004, inNight = z > L.put.A.z + L.put.A.deep, hazeA = ease(x / 0.95), hazeO = ease(x / 0.7);
    const dawn = { sky: HUE.pink, low: HUE.ember, sea: HUE.wine, face: HUE.plum, lit: HUE.sand, shade: HUE.rose, sun: HUE.cream, echo: HUE.night, edge: [lerp(0.022, 1.6, clamp(x)), clamp(x * 4)], own: { A: { face: blend(HUE.plum, HUE.brick, hazeA), lit: blend(HUE.sand, HUE.glow, hazeA), shade: blend(HUE.rose, HUE.brick, hazeA), echo: blend(HUE.night, HUE.dusk, hazeA) }, o: { face: blend(HUE.plum, HUE.ember, hazeO), lit: blend(HUE.sand, HUE.ember, hazeO), shade: blend(HUE.rose, HUE.ember, hazeO), echo: blend(HUE.night, HUE.wine, hazeO) } } };
    const noon = { sky: HUE.cream, sea: HUE.cloud, face: HUE.blue, lit: HUE.ember, shade: HUE.navy, sun: HUE.ember, echo: HUE.blush, own: { top: { face: HUE.plum, sun: HUE.ember, lit: HUE.rose, shade: HUE.rose } } };
    const night = { sky: HUE.night, sea: HUE.deep, face: HUE.ember, lit: HUE.honey, shade: HUE.rose, sun: HUE.cream, echo: HUE.dusk, path: HUE.honey, lamp: [394, 380], own: { gate: { face: HUE.plum, sun: HUE.ember, lit: HUE.rose, shade: HUE.rose, echo: HUE.plum } } };
    gl.viewport(0, 0, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.STENCIL_TEST); gl.clearStencil(0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    let ref = 0;
    if (x > 1 && !inNoon) mark(L.mesh.sun.face, 'i', L.put.i.z, 0, false);
    if (!inNoon) {
      gl.stencilFunc(gl.EQUAL, 0, 255);
      ground(dawn); echo(WORD, dawn); solid(WORD, dawn);
      ref = 1;
    }
    if (x > 1 && !inNight) {
      gl.stencilFunc(gl.EQUAL, ref, 255);
      ground(noon); gl.clear(gl.DEPTH_BUFFER_BIT);
      echo(['A'], noon); solid(['A', 'top'], noon);
      mark(L.mesh.door.face, 'A', L.put.A.z + L.put.A.deep, ref, true);
      ref += 1;
    }
    if (x > 1.3) {
      gl.stencilFunc(gl.EQUAL, inNight ? 0 : ref, 255);
      ground(night); echo(['o'], night, [40, 1.02, 0.03, 40]); path(night); solid(['o'], night);
      world.draw(P.face, L.mesh.eye.face, values('o', { ...night, face: HUE.cream }, { at: [L.put.o.x, L.put.o.y, L.put.o.z + L.put.o.deep] }));
      solid(['gate'], night);
    }
    gl.disable(gl.STENCIL_TEST);
    const ink = inNight ? '#FFF3DC' : '#2C0A2A';
    if (ink !== shown) { shown = ink; document.documentElement.style.setProperty('--ink', ink); }
  };
  return { paint, layout, get L() { return L; } };
}
