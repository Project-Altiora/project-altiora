/* Rocks made from nothing but numbers. shapes() builds a handful of stones; scatter() decides where thousands of copies lie.
   Nothing here touches the graphics card: mountain.js uploads each stone once and has the card draw all its copies together (instancing). */
(root => {
  const TABLE = new Float32Array(65536); { let s = 20261230; for (let i = 0; i < 65536; i++) { s = Math.imul(s ^ (s >>> 15), 2246822519) + 3266489917 | 0; let q = s; q ^= q >>> 13; q = Math.imul(q, 1274126177); TABLE[i] = ((q ^ (q >>> 16)) >>> 0) / 4294967296; } }
  const hash = (a, b = 0, c = 0) => TABLE[(Math.imul(Math.floor(a), 73856093) ^ Math.imul(Math.floor(b), 19349663) ^ Math.imul(Math.floor(c), 83492791)) & 65535];
  const ease = t => t * t * (3 - 2 * t), step = (x, a, b) => ease(Math.max(0, Math.min(1, (x - a) / (b - a)))), mix = (a, b, t) => a + (b - a) * t;
  const noise = (x, y, z = 0) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k), f = c => mix(mix(hash(i, j, c), hash(i + 1, j, c), u), mix(hash(i, j + 1, c), hash(i + 1, j + 1, c), u), v); return mix(f(k), f(k + 1), w); };
  const fbm = (x, y, z) => noise(x, y, z) * .55 + noise(x * 2.1 + 7, y * 2.1, z * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 3, z * 4.3) * .15;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  /* a ball of triangles, split again and again. Each level keeps the points of the one before, so one set of points serves every level of detail */
  function ball(levels) {
    const g = (1 + Math.sqrt(5)) / 2, P = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(unit);
    let F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1]; const all = [];
    for (let l = 1; l <= levels; l++) { const seen = new Map(), half = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; if (!seen.has(k)) { seen.set(k, P.length); P.push(unit([P[a][0] + P[b][0], P[a][1] + P[b][1], P[a][2] + P[b][2]])); } return seen.get(k); }, G = []; for (let i = 0; i < F.length; i += 3) { const [a, b, c] = [F[i], F[i + 1], F[i + 2]], d = half(a, b), e = half(b, c), f = half(c, a); G.push(a, d, f, d, b, e, f, e, c, d, e, f); } F = G; all.push(F); }
    return { P, all };
  }

  /* boulders, layered slabs, standing crags, and blocks of ice. size across x, y, z; how many flat faces it broke along; how strongly the layers show */
  const KINDS = [...[0, 1, 2, 3].map(i => ({ s: [1.08, .80 - i * .05, .74 + i * .06], cuts: 9 + i, beds: 4.2, bed: .10, rough: .10 })), ...[0, 1, 2].map(i => ({ s: [1.55 - i * .12, .84, .62 + i * .06], cuts: 9 + i, beds: 6.5, bed: .20, rough: .08 })), ...[0, 1].map(i => ({ s: [1.05, .58 + i * .1, 1.42 - i * .18], cuts: 10 + i, beds: 5, bed: .17, rough: .13 })), ...[0, 1].map(i => ({ s: [.92, .78, .95 - i * .25], cuts: 9, beds: 2.4, bed: .045, rough: .035, ice: 1 }))];
  const ICE = KINDS.findIndex(k => k.ice), SINK = .44;

  function stone(kind, seed, sphere) {
    const cuts = Array.from({ length: kind.cuts }, (_, i) => { const z = 1 - 2 * (i + .5) / kind.cuts, a = i * 2.39996 + hash(seed, i, 1) * 1.5, r = Math.sqrt(1 - z * z); return [unit([Math.cos(a) * r + (hash(seed, i, 2) - .5) * .5, Math.sin(a) * r + (hash(seed, i, 3) - .5) * .5, z + (hash(seed, i, 4) - .5) * .5]), .46 + hash(seed, i, 5) * .38]; }), lie = unit([.30, .14, 1]), n = sphere.P.length, p = new Float32Array(n * 3), k = new Float32Array(n);
    sphere.P.forEach((d, i) => {
      let q = 0; for (const [c, far] of cuts) { const t = dot(d, c); if (t > 0) q += Math.pow(t / far, 34); } const r = Math.min(1.10, Math.pow(q, -1 / 34)), v = d.map((x, e) => x * r * kind.s[e]);
      const t = dot(v, lie) * kind.beds + noise(v[0] * 1.6 + seed, v[1] * 1.6, v[2] * 1.6) * .8 + 50, layer = Math.floor(t), f = t - layer, crack = 1 - step(Math.min(f, 1 - f), 0, .11), out = (hash(layer, seed, 9) - .5) * 2 * kind.bed - crack * kind.bed * .55;
      const ridge = 1 - Math.abs(noise(v[0] * 2.3 + seed * 3, v[1] * 2.3, v[2] * 2.3) * 2 - 1), bump = (ridge - .5) * kind.rough + (fbm(v[0] * 5 + seed, v[1] * 5, v[2] * 5) - .5) * kind.rough * 1.1;
      p[i * 3] = v[0] * (1 + out) + d[0] * bump; p[i * 3 + 1] = v[1] * (1 + out) + d[1] * bump; p[i * 3 + 2] = v[2] + d[2] * bump; k[i] = Math.max(.35, 1 - crack * .45 - Math.max(0, .45 - ridge) * .5);
    });
    const N = new Float32Array(n * 3), F = sphere.all.at(-1); for (let i = 0; i < F.length; i += 3) { const [a, b, c] = [F[i] * 3, F[i + 1] * 3, F[i + 2] * 3], m = cross([p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]], [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]); for (const q of [a, b, c]) for (let e = 0; e < 3; e++) N[q + e] += m[e]; } for (let i = 0; i < n; i++) N.set(unit([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]), i * 3);
    return { p, n: N, k };
  }
  /* every stone in one set of buffers. parts[kind][level] says which triangles to draw */
  function shapes(levels) {
    const sphere = ball(levels), v = sphere.P.length, P = new Float32Array(KINDS.length * v * 3), N = new Float32Array(P.length), K = new Float32Array(KINDS.length * v), I = new Uint32Array(KINDS.length * sphere.all.reduce((a, f) => a + f.length, 0)), parts = []; let at = 0;
    KINDS.forEach((kind, q) => { const s = stone(kind, q * 17 + 5, sphere); P.set(s.p, q * v * 3); N.set(s.n, q * v * 3); K.set(s.k, q * v); parts.push(sphere.all.map(F => { const from = at; for (const i of F) I[at++] = i + q * v; return { from, n: F.length }; })); });
    return { P, N, K, I, parts };
  }

  /* turn so that z points along `up` and x, as near as it can, along `along` */
  function facing(up, along) {
    const z = unit(up), y = unit(cross(z, along)), x = cross(y, z), t = x[0] + y[1] + z[2]; let q;
    if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
    return q;
  }

  /* the highest a stone's middle can be with its whole underside in the ground. o: x y z size, turn (4) */
  const turn = (o, x, y, z) => { const a = o[4], b = o[5], c = o[6], w = o[7], p = b * z - c * y + w * x, q = c * x - a * z + w * y, r = a * y - b * x + w * z; return [x + 2 * (b * r - c * q), y + 2 * (c * p - a * r), z + 2 * (a * q - b * p)]; };
  const UNDER = [...[-.78, 0, .78].flatMap(a => [-.78, 0, .78].map(b => [a, b, -.12])), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4), 0])]; /* the middle of the underside, and the tips all round */
  function settle(o, kind, ground) { const S = KINDS[kind].s, s = o[3]; let z = Infinity; for (const [a, b, c] of UNDER) { const v = turn(o, a * S[0] * s, b * S[1] * s, c * S[2] * s); z = Math.min(z, ground(o[0] + v[0], o[1] + v[1]) - v[2] - s * .04); } return z; }

  /* how far a stone stands out of the ground, as a share of its size */
  const tops = []; function shows(o, kind, ground) { if (!tops[kind]) { const p = stone(KINDS[kind], kind * 17 + 5, ball(2)).p; tops[kind] = []; for (let i = 0; i < p.length; i += 3) if (p[i + 2] > .1) tops[kind].push([p[i], p[i + 1], p[i + 2]]); } let most = 0; for (const [x, y, z] of tops[kind]) { const v = turn(o, x, y, z); most = Math.max(most, (o[2] + v[2] * o[3] - ground(o[0] + v[0] * o[3], o[1] + v[1] * o[3])) / o[3]); } return most; }

  /* Where they lie. ground(x,y) height, rock(x,y) 0 to 1 from the photo, sun(x,y,z) 0 to 1, route [[x,y,z]], camps [{c,X,up,look}].
     Each one is 12 numbers: x y z size, turn (4), snow on top, sun, kind, a number of its own. */
  function scatter({ ground, rock, sun, route, camps, box, ice = () => false, gap = 38, far = 760, most = 6000 }) {
    const out = [], near = (x, y) => { let m = 1e9; for (let i = 0; i < route.length - 1; i++) { const a = route[i], b = route[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < m) m = d; } return m; };
    const clear = (x, y, s) => { for (const o of camps) { const dx = x - o.c[0], dy = y - o.c[1]; if (Math.abs(dx) + Math.abs(dy) > 900) continue; const a = dx * o.X[0] + dy * o.X[1], b = dx * o.up[0] + dy * o.up[1]; if (Math.hypot(a / (104 + s), b / (66 + s)) < 1) return 0;
      /* nor on the ledge's corners: they stand out above the slope, so a stone's shadow would land a long way from it */ if (Math.abs(a) < 148 + s * .6 && Math.abs(b) < 100 + s * .6) return 0;
      /* and nothing tall between a camp and the place it is looked at from */ const e = [Math.sin(o.look * Math.PI / 180), Math.cos(o.look * Math.PI / 180)], t = dx * e[0] + dy * e[1], side = Math.abs(dx * e[1] - dy * e[0]); if (t > 0 && t < 400 && side < 70 + s + t * .10 && s > 9) return 9 / s; } return 1; };
    const put = (x, y, s, r, seed, kind) => {
      const keep = clear(x, y, s); if (!keep) return; s *= keep; const road = near(x, y); if (road < 17 + s * 1.05 || road > far) return;
      const h = ground(x, y), gx = (ground(x + 11, y) - ground(x - 11, y)) / 22, gy = (ground(x, y + 11) - ground(x, y - 11)) / 22, flat = unit([-gx, -gy, 1]), G = Math.hypot(gx, gy) || 1, steep = 1 - .65 * step(G, .5, 1.3), lean = (kind === 7 || kind === 8 ? .70 : .42) * steep, up = unit([flat[0] * (1 - lean), flat[1] * (1 - lean), flat[2] * (1 - lean) + lean]);
      const a = (hash(seed, 21) - .5) * (kind > 3 && kind < ICE ? 1.0 : 6.283), lx = gy / G, ly = -gx / G, along = [lx * Math.cos(a) - ly * Math.sin(a), lx * Math.sin(a) + ly * Math.cos(a), .001], q = facing(up, along);
      /* set it down: no corner of its underside may hang over empty air. If it would have to go too deep, it doesn't belong here */
      const ox = x - flat[0] * s * SINK, oy = y - flat[1] * s * SINK, oz = h - flat[2] * s * SINK, down = Math.max(0, oz - settle([ox, oy, oz, s, ...q], kind, ground));
      if (down > s * .42 || shows([ox, oy, oz - down, s, ...q], kind, ground) < .12) return;
      out.push([ox, oy, oz - down, s, ...q, Math.max(0, Math.min(1, (r > .2 ? .62 : .40) + (hash(seed, 22) - .5) * .5)), sun(x, y, h + s * .5), kind >= ICE ? 1 : 0, hash(seed, 23), kind, flat[2]]);
    };
    const [x0, y0, x1, y1] = box; let seed = 1;
    for (let j = Math.floor(y0 / gap); j * gap < y1; j++) for (let i = Math.floor(x0 / gap); i * gap < x1; i++) {
      seed = i * 7919 + j * 104729; const x = (i + hash(i, j, 1)) * gap, y = (j + hash(i, j, 2)) * gap; if (near(x, y) > far) continue;
      const r = rock(x, y), knot = noise(x / 120, y / 120), u = hash(i, j, 3), pick = hash(i, j, 4), chance = r > .5 ? .62 + knot * .38 : r > .2 ? .55 * knot + .10 : knot > .70 ? .10 : .012; if (u > chance) continue;
      const big = Math.pow(hash(i, j, 5), 3.2), s = r > .5 ? 11 + 46 * big * (.5 + knot) + (big > .6 && r > .8 ? 24 : 0) : r > .2 ? 7 + 24 * big : 6 + 16 * big, kind = r < .10 && pick > .45 && ice(x, y) ? ICE + (pick > .72 ? 1 : 0) : r > .5 && pick > .66 ? 7 + (pick > .83 ? 1 : 0) : pick < .46 || r > .5 && pick < .56 ? 4 + Math.floor(pick * 17) % 3 : Math.floor(pick * 23) % 4;
      put(x, y, s, r, seed, kind); /* smaller pieces that broke off it, lying round its foot */ const bits = s > 16 ? 2 + Math.floor(hash(i, j, 6) * 3) : r > .5 && u < .3 ? 1 : 0; for (let b = 0; b < bits; b++) { const a = hash(seed, b, 7) * 6.283, d = s * (1.05 + hash(seed, b, 8) * .9); put(x + Math.cos(a) * d, y + Math.sin(a) * d, s * (.16 + hash(seed, b, 9) * .26) + 2, r, seed + b * 31 + 1, kind >= ICE ? kind : Math.floor(hash(seed, b, 10) * 6.99)); }
    }
    /* a few stones round the edge of every camp */
    camps.forEach((o, n) => { for (let b = 0; b < 48; b++) { const t = hash(n, b, 31) * 6.283, k = 1.06 + hash(n, b, 32) * .80, s = 8 + 11 * Math.pow(hash(n, b, 33), 2), a = Math.cos(t) * (104 + s) * k, c = Math.sin(t) * (66 + s) * k, x = o.c[0] + o.X[0] * a + o.up[0] * c, y = o.c[1] + o.X[1] * a + o.up[1] * c; put(x, y, s, .3, 90000 + n * 100 + b, Math.floor(hash(n, b, 34) * 6.99)); } });
    if (out.length > most) { const cut = most / out.length; return out.filter((o, i) => o[3] > 30 || hash(i, 77) < cut); } return out;
  }
  const api = { shapes, scatter, settle, shows, KINDS, ICE, SINK, noise }; root.ClimbRocks = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
