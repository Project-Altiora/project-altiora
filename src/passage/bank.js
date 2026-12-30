const CLOUD = { body: '#fffaf0', ink: '#1d155c', warm: '#e8452f', air: '#cfd9fb' };
function* paintBank(g, { width, height, heads, under, unit, seed = 11 }) {
  let n = seed;
  const { PI, cos, sin, max, min, round, ceil, abs } = Math, rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, among = (a, b) => a + (b - a) * rnd(), cut = (v, a = .06, b = .8) => max(a, min(b, v));
  const line = (count, at, thick, peak, colour = CLOUD.ink) => {
    const back = [];
    g.beginPath();
    for (let i = 0; i <= count; i++) {
      const q = i / count, w = thick * sin(PI * (q < peak ? .5 * q / peak : .5 + .5 * (q - peak) / (1 - peak))) ** .9 / 2 + .1, [x, y, u, v] = at(q);
      g.lineTo(x + u * w, y + v * w);
      back.push([x - u * w, y - v * w]);
    }
    while (back.length) g.lineTo(...back.pop());
    g.fillStyle = colour;
    g.fill();
  };
  const arc = (x, y, r, flat, a, b, thick, peak, colour) => line(max(8, ceil(abs(b - a) * r / 9)), (q) => { const m = a + (b - a) * q, u = cos(m), v = sin(m); return [x + r * u, y + r * flat * v, u, v]; }, thick, peak, colour);
  const oval = (x, y, r, flat, colour) => { g.beginPath(); g.ellipse(x, y, r, r * flat, 0, 0, 7); g.fillStyle = colour; g.fill(); };
  const puff = ([x, y, r, dark, flat]) => {
    const p = 4.4, count = min(round(2 + 2 * unit), round(r * dark / p / 2.2)), hot = rnd() < .14, shade = r * cut(dark * .62, 0, .4);
    oval(x, y, r, flat, CLOUD.body);
    g.fillRect(x - r * .62, y, r * 1.24, r * .96);
    if (dark > .2) {
      g.save();
      g.beginPath();
      g.ellipse(x, y, r, r * flat, 0, 0, 7);
      g.clip();
      g.fillStyle = CLOUD.air;
      g.fill();
      oval(x - shade, y - shade * .42, r * 1.02, flat, CLOUD.body);
      g.restore();
    }
    for (let i = 1; i <= count; i++) {
      const q = i / (count + 1), up = (.56 - .5 * q) * PI * among(.75, 1.1);
      arc(x - i * p * .1, y - i * p * .04, r - i * p, flat, -up + among(-.1, .1), .4 * PI, p * (.5 - .3 * q), .62, hot ? CLOUD.warm : undefined);
    }
    arc(x, y, r, flat, -1.24 * PI, .24 * PI, (1.8 + dark * .8) * unit ** .3, .6 + dark * .16);
  };
  function* range(base, floor, towers, last) {
    const all = [], many = round(width / (64 * unit)), from = base + 42 * unit;
    for (const [cx, wide, high] of towers) {
      const rows = max(2, round(high / (40 * unit)));
      for (let i = 0; i < rows; i++) {
        const v = (i + .5) / rows, half = wide * (1 - (1 - v) ** 1.9) ** .62 * .92, big = (28 + 40 * v) * (.8 + high / unit / 620) * unit, m = max(1, round(half * 2 / (big * 1.02)));
        for (let j = 0; j < m; j++) { const q = m > 1 ? j / (m - 1) * 2 - 1 : among(-.2, .2), r = big * 2 ** among(-.75, .55) * (1 - .2 * q * q); all.push([cx + q * (half - r * .4) + among(-9, 9) * unit, base - high * (1 - v) + (30 * q * q + among(-9, 9)) * unit, r, cut(.1 + .3 * v + .46 * (q + .35) * (.5 + .5 * v)), among(.84, .96)]); }
      }
    }
    for (let i = 0; i <= many; i++) {
      const x = (i + among(-.4, .4)) * width / many, low = i % 2, near = towers.reduce((m, t) => { const d = (x - t[0]) / t[1]; return abs(d) < abs(m) ? d : m; }, 9);
      all.push([x, base + (low ? among(26, 46) : among(-4, 14)) * unit, (low ? among(70, 128) : among(30, 74)) * unit, cut((low ? .2 : .3) + .34 * cut(near * 1.4, -1, 1)), low ? among(.36, .5) : among(.84, .96)]);
    }
    all.sort((a, b) => a[1] + a[2] * .2 - b[1] - b[2] * .2);
    for (let i = 0; i < all.length; i++) { puff(all[i]); if (i % 4 === 3) yield; }
    g.fillStyle = CLOUD.air;
    g.fillRect(0, from, width, floor - from);
    for (let y = from, k = 0; y < floor; y += among(12, 24 + 60 * (y - from) / (floor - from)) * unit, k++) {
      const deep = min(1, (y - from) / (floor - from));
      for (let x = among(-240, k ? 420 : 0) * unit; x < width;) {
        const long = among(160, 620) * unit * (1 - .3 * deep), a = x, bow = among(-5, 5) * unit, at = y + among(-1.5, 1.5) * unit;
        line(18, (q) => [a + long * q, at + bow * sin(PI * q), 0, 1], (k ? among(1, 2.2) : among(2.4, 4)) * unit * (1 - .4 * deep), among(.3, .7), rnd() < .07 ? CLOUD.warm : undefined);
        x += long + among(60, 260) * unit * (1 + (k ? 1.6 : 0) + deep * 2.4);
      }
      yield;
    }
    if (last) {
      for (let x = -40 * unit; x < width + 120 * unit; x += among(90, 210) * unit) {
        const r = among(110, 210) * unit, flat = min(under * .92 / r, among(.18, .42));
        oval(x, floor, r, flat, CLOUD.air);
        arc(x, floor, r, flat, -.04 * PI, 1.04 * PI, among(2.2, 3.6) * unit, among(.3, .7));
        g.fillStyle = CLOUD.air;
        g.fillRect(x - r, floor - 3 * unit, r * 2, 3 * unit);
      }
    }
  }
  const flatlands = height - under, gap = heads * .86, count = max(2, round((flatlands - heads) / gap)), step = (flatlands - heads) / count;
  for (let i = 0; i < count; i++) {
    const base = heads + i * step, some = max(1, round(width / unit / 420 + .3)), towers = Array.from({ length: some }, (_, k) => [((k + (i % 2 ? .25 : .75) + among(-.14, .14)) / some) * width, among(170, 330) * unit, heads * among(.55, .9)]);
    yield* range(base, base + step + (i < count - 1 ? 40 * unit : 0), towers, i === count - 1);
  }
}
