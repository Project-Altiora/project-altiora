const HUE = { pink: '#F7A8A4', ember: '#FF6B3D', brick: '#F96233', glow: '#FF7C50', cream: '#FFF3DC', sand: '#FFD39B', honey: '#FFB56B', wine: '#5B0F38', rose: '#A02450', plum: '#2C0A2A', night: '#170A2E', deep: '#0D0620', blue: '#2433C4', navy: '#171C70', cloud: '#F9C4B4', blush: '#F08E88', dusk: '#6B1746', swell: '#701846', tide: '#2D1560', violet: '#2A1450', indigo: '#21103F' };
for (const k of Object.keys(HUE)) HUE[k] = hex(HUE[k]);
const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const chance = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const WORD = ['o', 'A', 'pal', 'i', 'l', 'r', 'a', 't'];
const TIME = [2.2, 2.3, 2.4];
const FOLK = { S: 270, X: 700, gap: 36, D: 262 }, HEAD = FOLK.X + FOLK.gap + FOLK.D / 2;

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
const dive = (t, tc, n, first, second) => {
  if (t < tc) return first * Math.pow(t / tc, n);
  const s = clamp((t - tc) / (1 - tc)), k = (1 - tc) / tc, m = first * n * k / second, c = first * n * (n - 1) * k * k / second, s2 = s * s, s3 = s2 * s, s4 = s3 * s, s5 = s4 * s;
  return first + second * (m * (s - 6 * s3 + 8 * s4 - 3 * s5) + c * (s2 - 3 * s3 + 3 * s4 - s5) / 2 + 10 * s3 - 15 * s4 + 6 * s5);
};
const LEGS = [
  { go: (t) => 0.5 * swell(t, 0, 0.8, 2, 1.9) + 0.5 * swell(t, 0.28, 1, 2.2, 3), lens: (t) => swell(t, 0, 1, 2.2, 3) },
  { tc: 0.44, n: 3, lens: (t) => swell(t, 0.1, 1, 3, 3), gaze: (t) => swell(t, 0, 0.86, 2.3, 2.6) },
  { tc: 0.5, n: 2.3, lens: (t) => swell(t, 0, 0.9, 2, 3), gaze: (t) => swell(t, 0.1, 0.9, 3, 3) },
];
const breath = (t) => (t <= 0 || t > 1.5 ? 0 : Math.pow(Math.sin(Math.PI * t / 1.5), 2) * Math.exp(-0.8 * t));

function createScene(canvas) {
  const world = createWorld(canvas), { kit, gl, P } = world, { max, min, atan } = Math;
  let L = null;

  const layout = (w, h, rtl) => {
    if (L && L.w === w && L.h === h && L.rtl === rtl) return L;
    if (L) for (const k of L.own) world.drop(L.mesh[k]);
    const tall = h > w, low = !tall && h < 480, m = tall ? max(10, w * 0.03) : max(24, w * 0.024), room = tall ? 0.48 * h : 0.56 * h, side = (v) => (rtl ? 1 - v : v) * w, dir = rtl ? -1 : 1;
    const ratio = (w - 2 * m) / room, grow = clamp((3829 / ratio - 1190) / 2380, -0.1, 1.7), type = drawWord(between(grow));
    const q0 = min((w - 2 * m) / type.width, room * 1.02 / type.top), left = (w - q0 * type.width) / 2, base = h * (tall ? 0.645 : low ? 0.81 : 0.735), f0 = tall ? 0.95 * h : 0.74 * w, px0 = w / 2;
    const depth = { A: 6, l: 0.36, t: 0.2, i: 1, o: 40, r: 0.3, a: 0.23 };
    const summit = tall ? { HA: 1190, aw: 1120, ax: 500, AT: 350, At: 70, bar: 470, h: 46, tip: 16 } : { HA: 1190, aw: 1640, ax: 760, AT: 470, At: 84, bar: 500, h: 52, tip: 15 };
    const stopA = drawWord({ ...between(0), ...summit }), stopO = drawWord({ ...between(0), oW: 788, inn: 404, X: 760, h: 34, k: 0.5523, kv: 0.5523, ki: 0.6, kiv: 0.66 });
    const meshes = {}, put = {}, own = [], add = (k, a, b) => { meshes[k] = world.upload(mesh(a, b)); own.push(k); };
    const folk = somebody(FOLK.S, FOLK.X, FOLK.gap, FOLK.D), plain = somebody(230, 700, 58, 262), sun = (g) => g.filter((p) => p.dot);
    for (const k of WORD) {
      if (k === 'pal') continue;
      add(k, type.glyphs[k], k === 'A' ? stopA.glyphs.A : k === 'i' ? folk : type.glyphs[k]);
      const z = depth[k];
      put[k] = { x: (left + type.at[k][0] * q0 - px0) * z / f0, y: 0, z, s: q0 * z / f0, deep: (k === 'i' ? 0.07 : 0.13) * z, u: type.at[k][0] };
    }
    meshes.pal = meshes.i;
    add('door', type.holes.A, stopA.holes.A);
    add('sun', sun(type.glyphs.i), sun(folk));
    add('moon', stopO.glyphs.o, stopO.glyphs.o);
    add('eye', stopO.holes.o, stopO.holes.o);
    add('small', plain, plain);
    const taller = (k) => plain.map((p) => ({ ...p, left: p.left.map((q) => q.map((v) => [v[0], v[1] * k, v[2], v[3] * k])), right: p.right.map((q) => q.map((v) => [v[0], v[1] * k, v[2], v[3] * k])) }));
    add('cloud', [dash(200, 200)], [dash(4200, 200)]);
    const point = (k, u, v) => [put[k].x + u * put[k].s, v * put[k].s, put[k].z];
    const rests = [{ f: f0, px: px0, py: base, pitch: 0, C: [0, 0.0006, 0] }], one = put.i;

    const lean = tall ? 0.11 : 0.13, crown = [115 + dir * HEAD * Math.sin(lean), HEAD * Math.cos(lean)];
    const face = tall ? { y: 0.645, d: min(w * 0.47, h * 0.235), px: 0.12, py: 0.945, size: 0.88 } : { y: 0.345, d: min(h * 0.375, w * 0.25), px: 0.57, py: 0.865, size: 0.88 };
    { const span = face.d * 0.93, wide = face.d * 1.87; face.x = (tall ? (w - wide) / 2 + face.d / 2 : w * 0.968 - wide + face.d / 2) / w; face.to = face.x + span / w; }
    {
      const lens = { f: f0, px: side(face.px), py: h * face.py, pitch: 0, w, h };
      rests[1] = { ...lens, C: solve(lens, [[point('i', crown[0], 0), 'x', side(face.x)], [point('i', 0, crown[1] + 131), 'y', h * face.y - face.d / 2], [point('i', 0, crown[1] - 131), 'y', h * face.y + face.d / 2]]) };
      const near = 1 - rests[1].C[2], z = face.size * (1 - near) / (face.size - near), s = one.s * z, there = aim(view(rests[1]), side(face.to), h * face.y, z)[0];
      put.pal = { y: 0, z, s, deep: 0.07 * z, u: one.u, from: one.x * z, to: there - (115 - dir * HEAD * Math.sin(lean)) * s, x: 0 };
    }
    {
      const hy = tall ? h * 0.965 : h * 0.955, py = tall ? h * 0.72 : h * 0.64, f = tall ? f0 * 0.9 : f0 * 0.8, lens = { f, px: side(tall ? 0.34 : 0.46), py, pitch: atan((hy - py) / f), w, h }, peak = [point('A', summit.ax, 1190), point('A', summit.ax, 0)];
      rests[2] = { ...lens, C: solve(lens, [[peak[0], 'x', side(tall ? 0.56 : 0.655)], [peak[0], 'y', h * (tall ? 0.6 : 0.265)], [peak[1], 'y', h * (tall ? 1.07 : 1.06)]]) };
    }
    const V2 = view(rests[2]);
    {
      const A = put.A, spot = (u, v, back) => V2.project([A.x + u * A.s, v * A.s, A.z + back * A.deep]), li = (v) => (summit.ax - summit.tip) * v / 1190 + summit.At, ri = (v) => summit.aw + (summit.ax + summit.tip - summit.aw) * v / 1190 - summit.AT;
      const lines = [0, 1].map((b) => { const make = (e) => { const p = spot(e(0), 0, b), q = spot(e(summit.bar), summit.bar, b), k = (q[0] - p[0]) / (q[1] - p[1]); return { at: (y) => p[0] + k * (y - p[1]), n: Math.hypot(1, k) }; }; return [make(li), make(ri)]; });
      const roof = max(spot(li(summit.bar), summit.bar, 0)[1], spot(li(summit.bar), summit.bar, 1)[1]), gap = h * 0.012, foot = V2.project([A.x, 0, 40])[1];
      let r = h * 0.4, cx = 0;
      for (; r > 8; r -= 0.5) {
        const y = foot - r, lo = max(...lines.map((l) => l[0].at(y) + (r + gap) * l[0].n)), hi = min(...lines.map((l) => l[1].at(y) - (r + gap) * l[1].n));
        cx = (lo + hi) / 2;
        if (lo <= hi && y - r > roof + gap) break;
      }
      const spotted = aim(V2, cx, foot, 40), far = V2.project([spotted[0], 0, 40])[2];
      put.moon = { cx: spotted[0], y: 0, z: 40, u: 0, full: one.s * 40, small: 2 * r * far / V2.f / 788 };
    }
    {
      const o = put.moon, lens = { f: f0, px: side(tall ? 0.5 : 0.6), py: h * (tall ? 0.855 : 0.805), pitch: 0, w, h }, at = (v) => [o.cx, v * o.full, 40];
      rests[3] = { ...lens, C: solve(lens, [[at(0), 'x', side(tall ? 0.5 : 0.715)], [at(-14), 'y', h * (tall ? 0.915 : 0.86)], [at(774), 'y', h * (tall ? 0.548 : low ? 0.2 : 0.125)]]) };
    }
    const glow = point('i', crown[0], crown[1]), way = point('A', summit.At + (summit.aw - summit.AT - summit.At) * 0.5, 0), t = put.t;
    const gates = [tall ? [t.x + 640 * t.s, null, t.z + t.deep / 2] : [t.x + 455 * t.s, (type.X + 150) * t.s, t.z + t.deep / 2], glow, [way[0], rests[2].C[1] * 1.1, put.A.z + put.A.deep * 1.6]];
    const sA = put.A.s * (tall ? 0.17 : 0.14);
    put.top = { x: put.A.x + summit.ax * put.A.s - 115 * sA, y: 1190 * put.A.s, z: put.A.z, s: sA, deep: 0.03 * sA / one.s, u: 0 };
    { const e = Math.atan2(1190 * put.A.s - rests[2].C[1], put.A.z - rests[2].C[2]), k = Math.cos(e - rests[2].pitch) / Math.cos(e); add('high', taller(k), taller(k)); }
    const cloud = (sx, sy, z, len, high, tone) => { const p = aim(V2, side(sx), sy * h, z), k = V2.project(p)[2] / V2.f; return { c: p, s: high * h * k / 200, len: len * w * k, tone }; };
    const pass = (z, dx, dy, len, high, tone) => { const G = glow, e = rests[2].C, u = (z - G[2]) / (e[2] - G[2]), k = u * u * (3 - 2 * u); return { c: [lerp(G[0], e[0], k) + dx * dir, lerp(G[1], e[1], k) + dy, z], s: high / 200, len, tone }; };
    const clouds = tall
      ? { back: [cloud(0.96, 0.71, 9, 0.6, 0.034, 'cloud'), cloud(0.02, 0.86, 13, 0.5, 0.02, 'cloud')], front: [cloud(1.02, 0.9, 5, 0.6, 0.045, 'pink'), pass(2, -0.2, 0.17, 0.4, 0.06, 'cloud'), pass(1.72, 0.26, 0.1, 0.36, 0.05, 'pink'), pass(1.45, 0.13, 0.05, 0.2, 0.03, 'cloud'), pass(1.62, -0.1, 0.21, 0.34, 0.045, 'pink'), pass(1.85, 0.16, 0.36, 0.5, 0.07, 'cloud')] }
      : { back: [cloud(0.92, 0.47, 9, 0.4, 0.056, 'cloud'), cloud(0.12, 0.885, 14, 0.2, 0.024, 'cloud')], front: [cloud(1.04, 0.778, 4.9, 0.44, 0.07, 'pink'), pass(1.95, -0.52, 0.13, 0.5, 0.07, 'pink'), pass(1.7, 0.5, 0.2, 0.6, 0.075, 'pink'), pass(1.5, 0.42, 0.07, 0.36, 0.042, 'cloud')] };
    const V3 = view(rests[3]), late = (sx, sy, z, len, high, tone) => { const p = aim(V3, side(sx), sy * h, z), k = V3.project(p)[2] / V3.f; return { c: p, s: high * h * k / 200, len: len * w * k, tone, slip: 0 }; };
    const race = (z, dx, dy, len, high, tone) => { const G = gates[2], e = rests[3].C, u = (z - G[2]) / (e[2] - G[2]), k = u * u * (3 - 2 * u); return { c: [lerp(G[0], e[0], k) + dx * dir, lerp(G[1], e[1], k) + dy, z], s: high / 200, len, tone, slip: 0 }; };
    const dark = tall
      ? { back: [late(0.98, 0.635, 70, 0.5, 0.03, 'violet'), late(0.02, 0.76, 60, 0.42, 0.024, 'violet')], front: [race(19, 1.7, 4.2, 2.4, 0.5, 'indigo'), race(13.5, -1.6, 3.4, 2.2, 0.42, 'violet'), race(10.4, 1.1, 1.7, 1.5, 0.28, 'violet')] }
      : { back: [late(1, 0.3, 70, 0.34, 0.05, 'violet'), late(0.54, 0.66, 60, 0.17, 0.03, 'violet')], front: [race(18, 6.2, 4.4, 5, 0.75, 'indigo'), race(12.6, 3.4, 2.1, 3, 0.45, 'violet'), race(10.2, -2.7, 1.5, 2.2, 0.36, 'violet')] };
    {
      const eye = view(rests[1]), orb = eye.project(glow), R = 131 * one.s * eye.f / orb[2] * 1.04;
      for (const c of [...clouds.back, ...clouds.front]) {
        const q = eye.project(c.c), k = eye.f / q[2], reach = c.len * k / 2, close = R + 100 * c.s * k;
        c.slip = Math.abs(q[1] - orb[1]) < close && Math.abs(q[0] - orb[0]) < R + reach ? (q[0] < orb[0] ? orb[0] - R - reach - q[0] : orb[0] + R + reach - q[0]) / k : 0;
      }
    }
    const rows = (from, k, count, each, mid, wide) => { const list = []; let n = 1; for (let j = 0; j < count; j++) { const z = from * Math.pow(k, j); for (let e = 0; e < each; e++) { const x = mid + (chance(n++) - 0.5) * 2 * wide * z, half = z * (0.01 + 0.045 * chance(n++) * chance(n++)), dz = z * 0.017 * (0.6 + chance(n++)); list.push([[x - half, 0, z], [x + half, 0, z], [x - half, 0, z + dz], [x + half, 0, z + dz]]); } } return list; };
    meshes.sea = world.lay(rows(1.3, 1.1, 28, 6, 0, 1.2)); own.push('sea');
    meshes.deep = world.lay(rows(7.6, 1.062, 28, 6, put.moon.cx * 0.5, 0.8)); own.push('deep');
    L = { w, h, rtl, tall, dir, type, mesh: meshes, own, put, rests, gates, clouds, dark, lean, marks: [null, point('A', summit.ax, 1190), [put.moon.cx, 0, 40]], base, q0, f0, left };
    const root = document.documentElement.style;
    root.setProperty('--axis', (left + (type.at.o[0] + 345) * q0).toFixed(1) + 'px');
    root.setProperty('--rise', (h - base + (type.X + 14) * q0).toFixed(1) + 'px');
    return L;
  };

  const place = (n, t) => {
    const a = L.rests[n].C, b = L.rests[n + 1].C, G = L.gates[n], leg = LEGS[n];
    if (leg.go) {
      const u = leg.go(t), g = (G[2] - a[2]) / (b[2] - a[2]), hump = u * (1 - u) / (g * (1 - g));
      return a.map((v, i) => lerp(v, b[i], u) + (i < 2 && G[i] !== null ? hump * (G[i] - lerp(v, b[i], g)) : 0));
    }
    const first = G[2] - a[2], second = b[2] - G[2], z = dive(t, leg.tc, leg.n, first, second);
    if (z < first) { const u = 1 - z / first; return [lerp(G[0], a[0], u * u), lerp(G[1], a[1], u * u), a[2] + z]; }
    const u = (z - first) / second, k = u * u * (3 - 2 * u);
    return [lerp(G[0], b[0], k), lerp(G[1], b[1], k), a[2] + z];
  };
  const camera = (x) => {
    const n = min(2, Math.floor(x)), t = clamp(clock(x - n, TIME[n])), leg = LEGS[n], a = L.rests[n], b = L.rests[n + 1], C = place(n, t), k = leg.lens(t), at = (e) => lerp(a[e], b[e], k), f = at('f'), px = at('px');
    let yaw = 0;
    if (leg.gaze) {
      const T = L.marks[n], across = (r) => r.px + r.f * (T[0] - r.C[0]) / (T[2] - r.C[2]), sx = lerp(across(a), across(b), leg.gaze(t));
      yaw = Math.atan2(T[0] - C[0], T[2] - C[2]) - atan((sx - px) / f);
    }
    const reach = [0.007, 0.01, 0.07, 0.7], m = Math.floor(min(x, 2.999)), far = lerp(reach[m], reach[m + 1], x - m);
    C[0] += look.x * far; C[1] = max(0.0004, C[1] - look.y * far * 0.3);
    return view({ C, f, px, py: at('py'), yaw, pitch: at('pitch'), w: L.w, h: L.h });
  };

  let V = null, x = 0, shown = '', air = '', bow = 0, last = 0, want = [0, 0], birth = null, before = 0, pace = 14, grade = 0;
  const look = { x: 0, y: 0 }, STILL = [1, 0, 0, 0];
  const values = (k, pal, extra) => {
    const p = L.put[k], lean = p.lean || 0;
    return { cam: V.m, at: [p.x, p.y, p.z], size: [p.s, p.deep, k === 'A' ? ease((x - 1) / 0.9) : k === 'i' || k === 'pal' ? ease(x / 0.85) : 0], mirror: 1, dry: pal.dry === undefined ? -9 : pal.dry, pose: [Math.cos(lean), Math.sin(lean), 0, -40 * bow], lamp: pal.lamp || [L.put.i.u + 115 - p.u, 900], face: pal.face, lit: pal.lit, shade: pal.shade, sun: pal.sun, ...extra };
  };
  const tone = (pal, k) => (pal.own && pal.own[k] ? { ...pal, ...pal.own[k] } : pal);
  const shape = (k) => L.mesh[k === 'top' ? 'high' : k === 'gate' ? 'small' : k];
  const ground = (pal, part) => {
    gl.disable(gl.DEPTH_TEST);
    kit.set(P.ground, { d0: V.d0, dx: V.dx, dy: V.dy, px: [L.w, L.h], sky: pal.sky, low: pal.low || pal.sky, sea: pal.sea, edge: pal.edge || [0, 0] });
    kit.fill();
    if (part) world.draw(P.flat, L.mesh[part].flat, { cam: V.m, face: pal.tide });
  };
  const echo = (list, pal, cut = [40, 1.05, 0.09, 12]) => {
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE);
    for (const k of list) { const own = tone(pal, k); world.draw(P.mirror, shape(k).mirror, values(k, own, { mirror: -1, face: own.echo, sun: own.echo, cut })); }
    gl.disable(gl.BLEND);
  };
  const solid = (list, pal) => {
    gl.enable(gl.DEPTH_TEST);
    for (const k of list) {
      const own = tone(pal, k), v = values(k, own);
      gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); world.draw(P.wall, shape(k).wall, v); gl.disable(gl.CULL_FACE);
      gl.depthFunc(gl.ALWAYS); world.draw(P.face, shape(k).face, v); gl.depthFunc(gl.LEQUAL);
    }
  };
  const drift = (list) => {
    gl.disable(gl.DEPTH_TEST);
    for (const c of list) {
      const form = (c.len / c.s - 200) / 4000, off = c.slip * (1 - ease((x - 1.14) / 0.5));
      if (c.c[2] > V.C[2]) world.draw(P.face, L.mesh.cloud.face, { cam: V.m, at: [c.c[0] + off - c.len / 2, c.c[1] - 100 * c.s, c.c[2]], size: [c.s, 0, form], mirror: 1, dry: -9, pose: STILL, face: HUE[c.tone], sun: HUE[c.tone] });
    }
  };
  const mark = (part, k, z, ref, depth) => {
    depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
    gl.colorMask(false, false, false, false); gl.depthMask(false); gl.stencilFunc(gl.EQUAL, ref, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    world.draw(P.face, part, values(k, { face: [0, 0, 0], sun: [0, 0, 0] }, { at: [L.put[k].x, L.put[k].y, z] }));
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthMask(true); gl.colorMask(true, true, true, true);
  };
  const path = (pal) => {
    const C = V.C, o = L.put.moon, reach = o.z - C[2], eye = 170 * o.s / reach, body = 115 * L.put.gate.s / reach, step = L.tall ? 0.5 : 0.72, list = [];
    for (let j = 0; j < 72; j++) {
      const z = o.z - 0.6 - j * step, d = z - C[2];
      if (d < 0.25) break;
      const k = 1 - d / reach, cx = lerp(C[0], o.cx, d / reach), wide = eye * d * (0.8 + 1.3 * k * k) * (0.72 + 0.56 * (((j * 7919) % 13) / 12)), gap = body * d * (1 + 1.5 * k * k), end = z + step * (0.34 + 0.16 * k), e = (end - C[2]) / d, slip = (end - z) * (o.cx - C[0]) / reach;
      const push = (a, b) => list.push([[cx + a, 0, z], [cx + b, 0, z], [cx + slip + a * e, 0, end], [cx + slip + b * e, 0, end]]);
      push(-wide, -gap); push(gap, wide * (0.8 + 0.4 * (((j * 104729) % 11) / 10)));
    }
    gl.disable(gl.DEPTH_TEST);
    world.quads(list, { cam: V.m, face: pal.path });
  };

  const paint = (s) => {
    layout(s.width, s.height, document.documentElement.dir === 'rtl');
    const now = performance.now(), dt = clamp(s.t - last, 0, 0.05), soft = 1 - Math.exp(-7 * dt), hello = s.t < 1.9 ? 1 - swell(s.t, 0.1, 1.9, 2, 4) : 0;
    if (birth === null) birth = now / 1000 - s.t;
    last = s.t; x = s.x;
    look.x += (want[0] - look.x) * soft; look.y += (want[1] - look.y) * soft;
    const busy = Math.abs(want[0] - look.x) + Math.abs(want[1] - look.y) > 0.004 || hello > 0, held = look.x, live = Math.abs(now / 1000 - s.t - birth) < 1, moving = live && (busy || Math.abs(s.v) > 0.01);
    if (moving && now - before < 250) { pace = lerp(pace, now - before, 0.12); if (pace > 23 && grade < 2) { grade++; pace = 14; } }
    before = now;
    const [W, H] = world.fit(s, moving ? grade : 0);
    if (hello && x < 1) look.x -= hello * 3.4 * (1 - x);
    V = camera(x);
    look.x = held;
    const p = L.put, step = ease((x - 0.3) / 0.62), bend = ease((x - 0.42) / 0.55);
    bow = breath(s.since) * (1 - clamp(Math.abs(x - 1) * 20));
    p.i.lean = -L.dir * L.lean * bend * (1 + 0.16 * bow) - 0.03 * look.x * bend; p.pal.lean = L.dir * L.lean * bend * (1 + 0.1 * bow) - 0.03 * look.x * bend;
    p.pal.x = lerp(p.pal.from, p.pal.to, step);
    {
      const o = p.moon; o.s = lerp(o.small, o.full, swell(x - 2, 0.05, 0.95, 2, 2)); o.deep = 2.7 * o.s / o.full; o.x = o.cx - 394 * o.s;
      const g = o.s * 0.2; p.gate = { x: o.cx - 115 * g, y: 20 * o.s, z: o.z, s: g, deep: 0.13 * g / p.i.s, u: 0 };
      const top = p.top, from = V.project([top.x, top.y, top.z]), to = V.project([top.x, top.y + top.s * 700, top.z]);
      top.lean = Math.atan2(to[0] - from[0], from[1] - to[1]);
    }
    const z = V.C[2], inNoon = z > p.i.z - 0.004, inNight = z > p.A.z + p.A.deep, hazeA = ease(x / 0.95), hazeO = ease(x / 0.62), here = WORD.filter((k) => (k !== 'o' || hazeO < 1) && (k !== 'pal' || step > 0) && p[k].z + p[k].deep > z);
    const veil = L.tall && L.rtl ? [HUE.ember, HUE.ember] : [HUE.brick, HUE.glow], dawn = { sky: HUE.pink, low: HUE.ember, sea: HUE.wine, tide: HUE.swell, face: HUE.plum, lit: HUE.sand, shade: HUE.rose, sun: HUE.cream, echo: HUE.night, edge: [lerp(0.022, 1.6, clamp(x)), clamp(x * 4)], own: { pal: { face: HUE.rose, sun: HUE.sand, lit: HUE.honey, shade: HUE.wine }, A: { face: blend(HUE.plum, veil[0], hazeA), lit: blend(HUE.sand, veil[1], hazeA), shade: blend(HUE.rose, veil[0], hazeA), echo: blend(HUE.night, HUE.dusk, hazeA) }, o: { face: blend(HUE.plum, HUE.ember, hazeO), lit: blend(HUE.sand, HUE.ember, hazeO), shade: blend(HUE.rose, HUE.ember, hazeO), echo: blend(HUE.night, HUE.wine, hazeO), dry: lerp(-20 * p.o.s, V.C[1], hazeO) } } };
    const noon = { sky: HUE.cream, sea: HUE.cloud, tide: HUE.cream, face: HUE.blue, lit: HUE.ember, shade: HUE.navy, sun: HUE.ember, echo: HUE.blush, own: { top: { face: HUE.plum, sun: HUE.ember, lit: HUE.rose, shade: HUE.rose } } };
    const night = { sky: HUE.night, sea: HUE.deep, tide: HUE.tide, face: HUE.ember, lit: HUE.honey, shade: HUE.rose, sun: HUE.cream, echo: HUE.dusk, path: HUE.honey, lamp: [-L.dir * 700 + 394, 1250], own: { gate: { face: HUE.plum, sun: HUE.ember, lit: HUE.rose, shade: HUE.rose, echo: HUE.plum } } };
    gl.viewport(0, 0, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.STENCIL_TEST); gl.clearStencil(0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.STENCIL_TEST); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    let ref = 0;
    if (x > 1 && !inNoon) mark(L.mesh.sun.face, 'i', p.i.z, 0, false);
    if (!inNoon) {
      gl.stencilFunc(gl.EQUAL, 0, 255);
      ground(dawn, x > 0.4 ? 'sea' : null); echo(here, dawn); solid(here, dawn);
      ref = 1;
    }
    if (x > 1 && !inNight) {
      gl.stencilFunc(gl.EQUAL, ref, 255);
      ground(noon, 'sea'); gl.clear(gl.DEPTH_BUFFER_BIT);
      echo(['A'], noon); drift(L.clouds.back); solid(['A', 'top'], noon);
      mark(L.mesh.door.face, 'A', p.A.z + p.A.deep, ref, true);
    }
    if (x > 1.3) {
      gl.stencilFunc(gl.EQUAL, inNight ? 0 : ref + 1, 255);
      ground(night, 'deep'); drift(L.dark.back); gl.disable(gl.DEPTH_TEST); echo(['moon'], night, [40, 1.02, 0.03, 40]); path(night); solid(['moon'], night);
      world.draw(P.face, L.mesh.eye.face, values('moon', { ...night, face: HUE.cream }, { at: [p.moon.x, p.moon.y, p.moon.z + p.moon.deep] }));
      solid(['gate'], night); drift(L.dark.front);
    }
    if (x > 1 && !inNight) { gl.stencilFunc(gl.LEQUAL, ref, 255); drift(L.clouds.front); }
    gl.disable(gl.STENCIL_TEST);
    const ink = z > p.A.z - 0.25 * p.A.deep ? '#FFF3DC' : '#2C0A2A';
    if (ink !== shown) { shown = ink; document.documentElement.style.setProperty('--ink', ink); }
    const tint = inNight ? '#170A2E' : inNoon ? '#FFF3DC' : x > 0.3 ? '#FF6B3D' : '#F7A8A4';
    if (tint !== air) { air = tint; document.body.style.background = air; document.querySelector('meta[name=theme-color]').content = air; }
    return busy;
  };
  return { paint, layout, place, watch: (a, b) => { want = [clamp(a) * 2 - 1, clamp(b) * 2 - 1]; }, get L() { return L; } };
}
