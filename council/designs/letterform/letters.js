const lerp = (a, b, t) => a + (b - a) * t;
const line = (a, b, n = 1) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), b[0] - a[0], b[1] - a[1]]; });
const curve = (a, b, c, d, n = 40) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n, u = 1 - t, at = (k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k], by = (k) => 3 * u * u * (b[k] - a[k]) + 6 * u * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
  let dx = by(0), dy = by(1);
  if (Math.hypot(dx, dy) < 1e-6) { dx = t < 0.5 ? c[0] - a[0] : d[0] - b[0]; dy = t < 0.5 ? c[1] - a[1] : d[1] - b[1]; }
  return [at(0), at(1), dx, dy];
});
const flip = (path) => path.slice().reverse().map(([x, y, dx, dy]) => [x, y, -dx, -dy]);

function oval(cx, y0, y1, rx, kx, ky, n = 48) {
  const m = (y0 + y1) / 2, c = (y1 - y0) / 2, R = cx + rx, L = cx - rx;
  return [
    curve([R, m], [R, m + c * ky], [cx + rx * kx, y1], [cx, y1], n), curve([cx, y1], [cx - rx * kx, y1], [L, m + c * ky], [L, m], n),
    curve([L, m], [L, m - c * ky], [cx - rx * kx, y0], [cx, y0], n), curve([cx, y0], [cx + rx * kx, y0], [R, m - c * ky], [R, m], n),
  ];
}
const slab = (x0, y0, x1, y1) => ({ left: [line([x0, y0], [x0, y1])], right: [line([x1, y0], [x1, y1])] });
const beam = (a, b, c, d) => ({ left: [line(a, b)], right: [line(d, c)] });
const ring = (outer, inner) => ({ left: outer, right: inner, loop: true });
const disc = (cx, cy, r, n = 48) => {
  const k = 0.5523, up = [curve([cx - r, cy], [cx - r, cy + r * k], [cx - r * k, cy + r], [cx, cy + r], n), curve([cx, cy + r], [cx + r * k, cy + r], [cx + r, cy + r * k], [cx + r, cy], n)], low = [curve([cx - r, cy], [cx - r, cy - r * k], [cx - r * k, cy - r], [cx, cy - r], n), curve([cx, cy - r], [cx + r * k, cy - r], [cx + r, cy - r * k], [cx + r, cy], n)];
  return { left: up, right: low };
};

const dash = (w, h, n = 32) => {
  const r = h / 2, k = 0.5523 * r;
  return { left: [curve([0, r], [0, r + k], [r - k, h], [r, h], n), line([r, h], [w - r, h]), curve([w - r, h], [w - r + k, h], [w, r + k], [w, r], n)], right: [curve([0, r], [0, r - k], [r - k, 0], [r, 0], n), line([r, 0], [w - r, 0]), curve([w - r, 0], [w - r + k, 0], [w, r - k], [w, r], n)] };
};

const somebody = (S, X, gap, D) => [slab(115 - S / 2, 0, 115 + S / 2, X), { ...disc(115, X + gap + D / 2, D / 2), dot: true }];

function drawWord(o) {
  const { S, h, ov, X, asc } = o, glyphs = {}, at = {}, holes = {};
  let x = 0;
  const put = (name, width, parts, gap) => { glyphs[name] = parts; at[name] = [x, width]; x += width + gap; };
  {
    const { HA, aw, ax, AT, At, bar, tip = 0 } = o, L = (y) => lerp(0, ax - tip, y / HA), R = (y) => lerp(aw, ax + tip, y / HA), li = (y) => L(y) + At, ri = (y) => R(y) - AT, yi = HA * (aw - AT - At) / (aw - 2 * tip);
    put('A', aw, [
      { left: [line([0, 0], [li(yi) - At, yi])], right: [line([At, 0], [li(yi), yi])] },
      { left: [line([aw - AT, 0], [ri(yi), yi]), line([ri(yi), yi], [L(yi), yi]), line([L(yi), yi], [ax - tip, HA])], right: [line([aw, 0], [R(yi), yi]), line([R(yi), yi], [R(yi) - 0.01, yi + 0.01]), line([R(yi), yi], [ax + tip, HA])] },
      beam([li(bar + h) - 2, bar + h], [ri(bar + h) + 2, bar + h], [ri(bar) + 2, bar], [li(bar) - 2, bar]),
    ], o.sp.Al);
    holes.A = [{ left: [line([At, 0], [li(bar), bar])], right: [line([aw - AT, 0], [ri(bar), bar])] }, { left: [line([li(bar + h), bar + h], [li(yi), yi])], right: [line([ri(bar + h), bar + h], [li(yi), yi])] }];
  }
  put('l', S, [slab(0, 0, S, asc)], o.sp.lt);
  {
    const { tl: l, tr: r, tc: c, tt, cut } = o, R = l + S + r, s = l + S;
    put('t', R, [
      { right: [line([l, tt - cut], [l, c]), curve([l, c], [l, c * 0.3], [l + S * 0.4, -ov], [l + S * 0.92, -ov], 40), curve([l + S * 0.92, -ov], [s + r * 0.72, -ov], [R, c * 0.14], [R, c * 0.5], 40)],
        left: [line([s, tt], [s, c * 0.82]), curve([s, c * 0.82], [s, c * 0.3], [s + r * 0.1, h - ov], [s + r * 0.42, h - ov], 40), curve([s + r * 0.42, h - ov], [s + r * 0.74, h - ov], [R - h, c * 0.22], [R - h, c * 0.5], 40)] },
      slab(0, X - h, l + 2, X), slab(s - 2, X - h, R - h * 0.3, X),
    ], o.sp.ti);
  }
  put('i', S, [slab(0, 0, S, X), { ...disc(S / 2, X + o.gap + o.D / 2, o.D / 2), dot: true }], o.sp.io);
  {
    const eye = oval(o.oW / 2, h - ov, X + ov - h, o.inn / 2, o.ki, o.kiv);
    put('o', o.oW, [ring(oval(o.oW / 2, -ov, X + ov, o.oW / 2, o.k, o.kv), eye)], o.sp.or);
    holes.o = [{ left: [flip(eye[2]), flip(eye[1])], right: [eye[3], eye[0]] }];
  }
  {
    const { rr: r, rt: th } = o, y0 = X * o.ry;
    put('r', S + r, [slab(0, 0, S, X), {
      left: [curve([S - 2, y0], [S + r * 0.06, lerp(y0, X + ov, 0.72)], [S + r * 0.42, X + ov], [S + r, X + ov], 40)],
      right: [curve([S - 2, y0 - h * 1.2], [S + r * 0.16, lerp(y0, X + ov - th, 0.55)], [S + r * 0.5, X + ov - th], [S + r, X + ov - th], 40)],
    }], o.sp.ra);
  }
  put('a', o.aW, [ring(oval(o.aC, -ov, X + ov, o.aC, o.k, o.kv), oval(o.aI, h - ov, X + ov - h, o.inn / 2, o.ki, o.kiv)), slab(o.aW - S, 0, o.aW, X)], 0);
  return { glyphs, at, holes, width: x, X, top: o.HA, S, D: o.D, gap: o.gap, bar: o.bar };
}

const WIDE = { S: 230, h: 38, ov: 14, X: 700, HA: 1190, asc: 1120, tt: 950, cut: 96, tl: 62, tr: 175, tc: 300, oW: 690, inn: 230, D: 262, gap: 66, aw: 900, ax: 392, AT: 292, At: 60, bar: 330, rr: 210, ry: 0.62, rt: 215, aW: 690, aC: 318, aI: 345, k: 0.57, kv: 0.57, ki: 0.62, kiv: 0.6 };
const TALL = { S: 230, h: 44, ov: 20, X: 2135, HA: 3570, asc: 3416, tt: 2898, cut: 96, tl: 62, tr: 175, tc: 420, oW: 690, inn: 230, D: 262, gap: 80, aw: 900, ax: 392, AT: 292, At: 60, bar: 1006, rr: 210, ry: 0.74, rt: 520, aW: 690, aC: 318, aI: 345, k: 0.66, kv: 0.84, ki: 0.7, kiv: 0.84 };
const SPACE = { Al: 14, lt: 26, ti: 26, io: 44, or: 46, ra: 26 };
const between = (t) => { const o = { sp: SPACE }; for (const k of Object.keys(WIDE)) o[k] = lerp(WIDE[k], TALL[k], t); return o; };

function mesh(first, second) {
  const face = [], wall = [];
  first.forEach((part, p) => {
    const twin = second[p], join = (paths) => paths.flat();
    const L = join(part.left), R = join(part.right), L2 = join(twin.left), R2 = join(twin.right), tag = part.dot ? 1 : 0;
    const node = (a, b, to, deep, kind, s) => { const n1 = Math.hypot(a[2], a[3]) || 1, n2 = Math.hypot(b[2], b[3]) || 1; to.push(a[0], a[1], b[0], b[1], -a[3] / n1 * s, a[2] / n1 * s, -b[3] / n2 * s, b[2] / n2 * s, deep, kind); };
    for (let i = 0; i + 1 < L.length; i++) {
      node(L[i], L2[i], face, 0, tag, 1); node(R[i], R2[i], face, 0, tag, 1); node(L[i + 1], L2[i + 1], face, 0, tag, 1);
      node(R[i], R2[i], face, 0, tag, 1); node(R[i + 1], R2[i + 1], face, 0, tag, 1); node(L[i + 1], L2[i + 1], face, 0, tag, 1);
    }
    const strip = (P, Q, s) => {
      let from = 0;
      for (const path of P) {
        if (!part.dot) for (let i = 0; i + 1 < path.length; i++) {
          const a = path[i], b = path[i + 1], c = Q[from + i], d = Q[from + i + 1];
          const quad = [[a, c, 0], [b, d, 0], [a, c, 1], [b, d, 0], [b, d, 1], [a, c, 1]];
          for (const q of s > 0 ? quad : quad.reverse()) node(q[0], q[1], wall, q[2], tag, s);
        }
        from += path.length;
      }
    };
    strip(part.left, L2, part.loop ? -1 : 1);
    strip(part.right, R2, part.loop ? 1 : -1);
    if (!part.loop) {
      const cap = (a, b, a2, b2, s) => strip([line([a[0], a[1]], [b[0], b[1]])], line([a2[0], a2[1]], [b2[0], b2[1]]), s);
      cap(L[0], R[0], L2[0], R2[0], -1);
      cap(L[L.length - 1], R[R.length - 1], L2[L2.length - 1], R2[R2.length - 1], 1);
    }
  });
  return { face: new Float32Array(face), wall: new Float32Array(wall) };
}
