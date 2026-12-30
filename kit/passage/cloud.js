const CLOUD = { body: '#fffaf0', ink: '#1d155c', warm: '#e8452f' };
function* cumulus(g, { width, height, base, towers, floor, unit = 1, seed = 7, warm = 0.14 }) {
  let n = seed;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, among = (a, b) => a + (b - a) * rnd(), PI = Math.PI;
  const cut = (q, a = 0.06, b = 0.8) => Math.max(a, Math.min(b, q));
  const ribbon = (count, at, t, peak, colour = CLOUD.ink) => {
    const l = [], r = [];
    for (let i = 0; i <= count; i++) { const q = i / count, w = t * Math.sin(PI * (q < peak ? 0.5 * q / peak : 0.5 + 0.5 * (q - peak) / (1 - peak))) ** 0.9 / 2 + 0.1, [x, y, u, v] = at(q); l.push([x + u * w, y + v * w]); r.push([x - u * w, y - v * w]); }
    g.beginPath(); for (const p of l) g.lineTo(...p); for (const p of r.reverse()) g.lineTo(...p);
    g.fillStyle = colour; g.fill();
  };
  const arc = (x, y, r, sq, a, b, t, peak = 0.5, colour) => ribbon(Math.max(8, Math.ceil(Math.abs(b - a) * r / 8)), (q) => { const m = a + (b - a) * q, u = Math.cos(m), v = Math.sin(m); return [x + r * u, y + r * sq * v, u, v]; }, t, peak, colour);
  const head = (x, y, r, dark, flat) => {
    const p = 5.8 * unit, sq = flat || among(0.84, 0.96), count = Math.round(r * dark / p), wob = Array.from({ length: count + 1 }, () => [among(0.75, 1.15), among(-0.10, 0.10)]), tilt = among(-0.12, 0.10) * PI, hot = rnd() < warm;
    g.beginPath(); g.ellipse(x, y, r, r * sq, 0, 0, 7); g.rect(x - r, y, r * 2, r * 0.9); g.fillStyle = CLOUD.body; g.fill();
    for (let i = 1; i <= count; i++) {
      const q = i / (count + 1), up = (0.62 - 0.5 * q) * PI * wob[i][0];
      arc(x - i * p * 0.10, y - i * p * 0.04, r - i * p, sq, tilt + wob[i][1] - up, tilt + wob[i][1] + 0.42 * PI, p * (0.80 - 0.58 * q), 0.62, hot && i > count * 0.45 ? CLOUD.warm : undefined);
    }
    arc(x, y, r, sq, -1.05 * PI, 0.14 * PI, (1.8 + dark * 1.5) * unit, 0.62 + dark * 0.2);
  };
  const all = [];
  for (const [cx, w, h] of towers) {
    const rows = Math.max(2, Math.round(h / (40 * unit)));
    for (let i = 0; i < rows; i++) {
      const v = (i + 0.5) / rows, half = w * Math.pow(1 - Math.pow(1 - v, 1.9), 0.62) * 0.92, r0 = (28 + 40 * v) * (0.8 + h / unit / 620) * unit, m = Math.max(1, Math.round(half * 2 / (r0 * 1.02)));
      for (let j = 0; j < m; j++) { const q = m > 1 ? j / (m - 1) * 2 - 1 : among(-0.2, 0.2), r = r0 * 2 ** among(-0.75, 0.55) * (1 - 0.2 * q * q); all.push([cx + q * (half - r * 0.4) + among(-9, 9) * unit, base - h * (1 - v) + (30 * q * q + among(-9, 9)) * unit, r, cut(0.10 + 0.30 * v + 0.46 * (q + 0.35) * (0.5 + 0.5 * v))]); }
    }
  }
  const many = Math.round(width / (64 * unit));
  for (let i = 0; i <= many; i++) {
    const x = (i + among(-0.4, 0.4)) * width / many, near = towers.reduce((m, q) => { const d = (x - q[0]) / q[1]; return Math.abs(d) < Math.abs(m) ? d : m; }, 9), low = i % 2;
    all.push([x, base + (low ? among(26, 46) : among(-4, 14)) * unit, (low ? among(70, 128) : among(30, 74)) * unit, cut((low ? 0.2 : 0.3) + 0.34 * Math.max(-1, Math.min(1, near * 1.4))), low ? among(0.36, 0.5) : 0]);
  }
  all.sort((a, b) => a[1] + a[2] * 0.2 - b[1] - b[2] * 0.2);
  for (const [x, y, r, d, flat] of all) { head(x, y, r, d, flat); yield; }
  const from = base + 42 * unit;
  g.fillStyle = CLOUD.body; g.fillRect(0, from, width, floor - from);
  for (let i = 0; i <= width / (150 * unit); i++) { const x = (i + among(-0.3, 0.3)) * 150 * unit, r = among(80, 190) * unit; g.beginPath(); g.ellipse(x, floor, r, r * among(0.1, 0.2), 0, 0, 7); g.fill(); }
  for (let y = from, i = 0; y < floor + 18 * unit; i++) {
    const deep = (y - from) / (floor - from);
    for (let x = among(0, 200) * unit; x < width + 200 * unit;) { const len = among(120, 520) * unit * (1 - 0.35 * deep), a = x, t = among(1.6, 4.6) * unit * (1 - deep * 0.55), h = among(-5, 5) * unit, y0 = y + among(-1.5, 1.5) * unit; ribbon(18, (q) => [a + len * q, y0 + h * Math.sin(PI * q), 0, 1], t, among(0.3, 0.7), rnd() < warm * 0.5 ? CLOUD.warm : undefined); x += len + among(20, 150) * unit * (1 + deep * 2); }
    y += (7 + 9 * deep) * unit;
    yield;
  }
}
