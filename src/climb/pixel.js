/* Rare Finds, in 8 bits. One small climber and one tall pixel mountain, twelve ledges to the top and no ropes, drawn on a plain 2D canvas from the numbers and letters in this file.
   Every answer climbs on from the last: one ledge for a common one, four for the rarest. Three of the rarest is exactly the summit. */
window.ClimbPixel = (() => {
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const INK = { K: '#2b1220', R: '#d23a2c', r: '#8f2430', Y: '#f2b544', y: '#f2b544', N: '#3d4a78', S: '#f0bd97', B: '#2b1220', H: '#238a86', h: '#f5dc9e', G: '#f5dc9e', T: '#6b3a30' };

  /* ---------- the climber, 12 by 15 ---------- */
  const head = ['....KKKK....', '...KHHHHK...', '..KHHHHHHK..', '..KhhhhhhK..', '..KTSSBSBK..', '..KTSSSSSK..'];
  const body = ['..KRRRRRK...', '..KRRrRRRK..', '..KRRrRRSK..', '..KRRRRRK...', '..KWWNNNK...', '...KNNNNK...'];
  const reach = ['....KKKK....', '...KHHHHKKK.', '..KHHHHHHKSK', '..KhhhhhhKRK', '..KTTTTTTKRK', '...KKKKKKRRK', '..KRRRRRRRK.', '.KRRRRRRRK..', 'KRRKRRRRRK..', 'KSK.KRRRK...', '.K..KWWNK...', '...KNNKNNK..', '...KNK.KyyK.', '..KyyK.KKK..', '..KKK.......'];
  const flip = a => a.map(r => [...r].reverse().join(''));
  const SPRITE = {
    stand: [...head, ...body, '...KNKKNK...', '..KyyKKyyK..', '..KKKK.KKKK.'],
    step: [...head, ...body, '...KNNNNK...', '...KyyyyK...', '...KKKKKK...'],
    reach, reach2: flip(reach),
    cheer: ['.K..KKKK..K.', 'KSKKHHHHKKSK', 'KRKHHHHHHKRK', 'KRKhhhhhhKRK', 'KRKSBSSBSKRK', '.KRKSSSSKRK.', '..KRRRRRRK..', '...KRRRRK...', '...KRRRRK...', '...KRRRRK...', '...KNNNNK...', '...KNNNNK...', '...KNKKNK...', '..KyyKKyyK..', '..KKKK.KKKK.'],
    sit: [...head, '..KRRRRRK...', '..KRRRRSKKK.', '..KNNNNNNyyK', '..KKKKKKKKK.'],
  };
  /* ---------- five-by-seven capitals, only the ones that get used ---------- */
  const FONT = { A: '01110100011000111111100011000110001', D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111', I: '111010010010010010111', L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001', O: '01110100011000110001100011000101110', R: '11110100011000111110101001001010001', S: '01111100001000001110000010000111110', T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110', X: '10001100010101000100010101000110001', 0: '01110100011001110101110011000101110', 1: '010110010010010010111', 3: '11110000010000101110000010000111110', 6: '01110100001000011110100011000101110', '+': '00000001000010011111001000010000000' };
  const wide = ch => FONT[ch].length / 7, textWidth = s => [...s].reduce((w, ch) => w + wide(ch) + 1, -1);

  /* ---------- small tools ---------- */
  const TABLE = Float32Array.from({ length: 65536 }, (_, i) => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); });
  const hash = (x, y) => TABLE[(Math.imul(Math.floor(x), 73856093) ^ Math.imul(Math.floor(y), 19349663)) & 65535], rnd = Math.random;
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], dither = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16;
  const DUSK = ['#1d1a3b', '#2c2757', '#43396e', '#5a4683', '#7a5a96', '#a273a1', '#cc909f', '#edb99b', '#f9dba8'].map(hex), DAWN = ['#3f58a8', '#5c74bd', '#7f97d3', '#a9b9e2', '#d6cfe4', '#f7dccb', '#fde6ae', '#fff3c4', '#fff3c4'].map(hex);
  const SNOW = ['#fff6ec', '#f1dbdf', '#d5bdd9', '#aba0d6', '#8380c0'].map(hex), ROCK = ['#9a6a58', '#734b45', '#523440', '#3a2536'].map(hex);
  const TOP = 12, COLOURS = ['#d23a2c', '#f2b544', '#5b8fd0'], ease = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);

  function create(canvas, { calm = false } = {}) {
    const ctx = canvas.getContext('2d'), make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
    let W = 0, H = 0, k = 2, box = null, map = null, land, dusk, dawn, far, clouds = [], cam = 0, tour = null, light = 0, raf = 0, last = 0, clock = 0, gone = false, trip = null, pop = null, slip = 0, wind = 0, cheer = 0, rest = 'stand', sky = false;
    const marks = [], bits = [], me = { level: 0, pose: 'stand', left: false, x: 0, y: 0 };

    const sprites = {}; for (const [n, rows] of Object.entries(SPRITE)) for (const m of [0, 1]) { const c = make(12, rows.length), g = c.getContext('2d'); (m ? flip(rows) : rows).forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = INK[ch]; g.fillRect(x, y, 1, 1); } })); sprites[n + (m ? '<' : '')] = c; }
    const write = (g, s, x, y, col) => { g.fillStyle = col; for (const ch of s) { const w = wide(ch), b = FONT[ch]; for (let i = 0; i < b.length; i++) if (b[i] === '1') g.fillRect(x + i % w, y + (i / w | 0), 1, 1); x += w + 1; } };
    const rect = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };

    /* where everything goes, worked out from the part of the screen that the panel leaves free. y runs down the whole mountain; cam is how much of it is above the screen */
    function lay() {
      const { x, y, w, h } = box, vx = Math.round(x / k), vw = Math.round(w / k), top = Math.round(y / k), low = Math.round((y + h) / k), c = vx + (vw >> 1) + 4, s = Math.min(1.6, Math.max(.86, vw / 190)), gap = Math.min(34, Math.max(21, Math.round((low - top) / 4.9)));
      const peak = top + 27, foot = peak + TOP * gap, base = foot - low + 9, X = v => Math.round(c + v * s), side = i => i % 2 ? 1 : -1, ys = Array.from({ length: TOP + 1 }, (_, i) => foot - gap * i);
      const stop = ys.map((_, i) => X(i === 0 ? -44 : i === TOP ? 0 : side(i) * (i > 9 ? 8 : 11 + (i * 5) % 7)));
      const ledge = ys.map((_, i) => i === 0 ? null : i === TOP ? [X(0) - 17, X(0) + 9] : side(i) > 0 ? [stop[i] - 18, stop[i] + 8] : [stop[i] - 8, stop[i] + 18]);
      /* the line he takes from each ledge to the next: wherever the holds are, never straight up */
      const line = ys.slice(0, TOP).map((y, i) => { const a = i ? stop[i] : X(6), b = stop[i + 1], at = t => [Math.round(a + (b - a) * t + (hash(i, t * 9 + 61) - .5) * 13), Math.round(y - gap * t)]; return [...(i ? [] : [[stop[0], y]]), [a, y], at(.3), at(.65), [b, ys[i + 1]]]; });
      return { vx, vw, top, low, c, s, gap, peak, foot, base, X, side, ys, stop, ledge, line };
    }
    const signAt = (word, i) => { const m = map, w = textWidth(word) + 7, right = m.side(i) > 0 || i === TOP, x = right ? m.ledge[i][1] + (i === TOP ? 4 : 3) : m.ledge[i][0] - 4 - w; return { w, x: Math.max(m.vx + 13, Math.min(m.vx + m.vw - w - 2, x)), y: m.ys[i] - 13 }; };

    function paint() {
      map = lay(); const { c, s, gap, peak, foot, base, X, ys, line, ledge, vx, low } = map, tall = base + H, PAR = .45, skyH = H + Math.ceil(base * PAR), horizon = low - 12 + base * PAR;
      const heaven = (pal, sun) => { const o = make(W, skyH), g = o.getContext('2d'), im = g.createImageData(W, skyH), d = im.data; for (let y = 0; y < skyH; y++) for (let x = 0; x < W; x++) { const t = Math.min(.999, y / horizon) * (pal.length - 1), i = Math.min(pal.length - 1, (t | 0) + (t % 1 > dither(x, y) ? 1 : 0)), q = (y * W + x) * 4; d.set(pal[i], q); d[q + 3] = 255; } g.putImageData(im, 0, 0); const [cx, cy, r, a, b] = sun; for (const [R, col] of [[r + 3, b], [r, a]]) for (let j = -R; j <= R; j++) { const e = Math.round(Math.sqrt(R * R - j * j)); rect(g, cx - e, cy + j, e * 2, 1, col); } return o; };
      dusk = heaven(DUSK, [vx + 34, Math.round(horizon - 24), 10, '#fff0c8', '#fbd59b']); dawn = heaven(DAWN, [vx + 36, map.top + 34, 13, '#fffbe6', '#ffeeb0']);
      { const g = dusk.getContext('2d'); for (let i = 0; i < W * skyH / 300; i++) { const y = Math.floor(hash(i, 9) * hash(i, 19) * horizon * .95); g.globalAlpha = .3 + hash(i, 5) * .7; rect(g, Math.floor(hash(i, 3) * W), y, 1, 1, '#fff3d6'); } g.globalAlpha = 1; }
      /* two ranges a long way off, each on its own sheet so they drop away as he climbs */
      far = [['#a884ad', '#d3a9b6', 34, 26, 7, 14, .52], ['#77659f', '#b39cc4', 26, 19, 5, 3, .66]].map(([col, top, high, a, b, up, par], n) => { const h = 60 + Math.ceil(base * (1 - par)) + H - low, o = make(W, h), g = o.getContext('2d'); for (let x = 0; x < W; x++) { const y = Math.round(58 - up - noise(x / a + 3 + n * 40, 1) * high * s - noise(x / b, 5) * 7); rect(g, x, y, 1, h - y, col); for (let j = 0; j < 9; j++) if (noise(x / 4, (y + j) / 4) * 8 > j) rect(g, x, y + j, 1, 1, top); } return { o, par, y: foot - 56 }; });
      clouds = Array.from({ length: 9 }, (_, i) => { const w = 26 + Math.floor(hash(i, 41) * 34), o = make(w, 14), g = o.getContext('2d'); for (const [dy, col] of [[0, '#8d74a6'], [-1, '#f3cfd0']]) for (let b = 0; b < 6; b++) { const r = 2 + hash(i * 9 + b, 7) * 4.2 * (1 - Math.abs(b - 2.5) / 4), cx = w * (.14 + b * .144), cy = 11 - r * .5; for (let j = -Math.ceil(r); j <= r; j++) { const e = Math.sqrt(Math.max(0, r * r - j * j)) * 1.9; if (cy + j + dy < 13) rect(g, Math.round(cx - e), Math.round(cy + j + dy), Math.round(e * 2), 1, col); } } return { o, x: hash(i, 43) * (W + 60), y: peak + gap * (1.6 + i * 1.02), v: 1.2 + hash(i, 47) * 2.6 }; });

      /* everything solid */
      land = make(W, tall); const g = land.getContext('2d'), im = g.createImageData(W, tall), d = im.data, put = (x, y, col) => { const q = (y * W + x) * 4; d.set(col, q); d[q + 3] = 255; };
      const way = new Float32Array(tall).fill(-999); for (const l of line) for (let i = 1; i < l.length; i++) for (let y = l[i][1]; y <= l[i - 1][1]; y++) if (l[i][1] !== l[i - 1][1]) way[y] = l[i - 1][0] + (l[i][0] - l[i - 1][0]) * (l[i - 1][1] - y) / (l[i - 1][1] - l[i][1]);
      for (let y = peak - 1; y < tall; y++) {
        const h = y <= foot ? s * (15 + (y - peak) / gap * 6.7) : 1e4, L = c - h + (noise(y / 5, 11) - .5) * 11 * s + (noise(y / 17, 12) - .5) * 14 * s, R = c + h + (noise(y / 5, 23) - .5) * 11 * s + (noise(y / 17, 24) - .5) * 14 * s, spine = c + (noise(y / 15, 31) - .5) * 22 * s;
        for (let x = Math.max(0, Math.round(L)), e = Math.min(W - 1, Math.round(R)); x <= e; x++) {
          const p = dither(x, y); if (y > foot) { const u = noise(x / 14, y / 5 + 90) * 1.7 + (y - foot) * .05; put(x, y, SNOW[Math.min(3, (u + p * .8) | 0)]); continue; }
          const sun = x < spine, slant = sun ? x + y * .7 : x - y * .7 + 900; let rock = noise(slant / 6 + 9, y / 6 + 7) * .75 + noise(x / 3, y / 3) * .25; rock += .26 * Math.max(0, 1 - Math.pow(Math.abs(x - way[y]) / 15, 2));
          if (rock > .60 + (p - .5) * .06) put(x, y, ROCK[(sun ? 0 : 2) + (noise(x / 2.4, y / 1.7) + (p - .5) * .3 > .5 ? 1 : 0)]); else { const v = noise(slant / 9, y / 13 + 60); put(x, y, SNOW[sun ? v > .62 + (p - .5) * .2 ? 1 : 0 : v > .45 + (p - .5) * .3 ? 4 : 3]); }
        }
      }
      g.putImageData(im, 0, 0);
      /* small ledges to stand on, and chalk on the holds in between */
      for (let i = 1; i <= TOP; i++) { const [a, b] = ledge[i], y = ys[i]; for (let j = 0; j < 7; j++) { const l = a + j * 1.5 + hash(i, j) * 3 | 0, r = b - j * 1.3 - hash(i, j + 20) * 3 | 0; if (r > l) for (let x = l; x <= r; x++) rect(g, x, y + j, 1, 1, j === 0 || j === 1 && hash(x, i) > .3 ? '#fff8f0' : j === 1 ? '#d5bdd9' : j > 5 || x === l || x === r ? '#2b1220' : hash(x, y + j) > .6 ? '#734b45' : '#523440'); } for (let x = a + 2; x < b - 2; x++) if (hash(x, i + 3) > .80) rect(g, x, y + 2, 1, 1 + (hash(x, i + 9) * 2 | 0), '#fff8f0'); }
      for (let y = foot - 6, n = 0; y > peak + 8; y -= 6, n++) { const x = Math.round(way[y]) + (n % 2 ? 4 : -5); rect(g, x - 1, y, 4, 2, '#2b1220'); rect(g, x, y - 1, 3, 1, '#c9967c'); rect(g, x + (n % 2), y - 1, 2, 1, '#fff8f0'); }
      { const x = X(-68), y = foot; for (let j = 0; j < 12; j++) { rect(g, x + 10 - j, y - 12 + j, j * 2 + 1, 1, '#2b1220'); if (j > 1) rect(g, x + 11 - j, y - 12 + j, j * 2 - 1, 1, j % 5 === 4 ? '#8f2430' : '#d23a2c'); if (j > 5) rect(g, x + 15 - j, y - 12 + j, (j - 5) * 2 - 1, 1, '#2b1220'); } rect(g, x - 4, y, 30, 1, '#d5bdd9'); }
    }

    function size() {
      const r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1; if (!r.width || !box) return;
      k = Math.max(1, Math.floor(Math.min(box.h / 66, box.w / 164) * dpr) / dpr); W = Math.ceil(r.width / k); H = Math.ceil(r.height / k); canvas.width = W; canvas.height = H; paint(); if (trip) trip.way = route(trip.from, trip.level); place(); cam = aim(); draw();
    }
    /* the way from one ledge to another, hold by hold */
    function route(a, b) { const p = [[map.stop[a], map.ys[a]]]; for (let i = a; i < b; i++) p.push(...map.line[i].slice(1)); const run = [0]; for (let i = 1; i < p.length; i++) run.push(run[i - 1] + Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]) * 1.25); return { p, run, all: run[run.length - 1] }; }
    function along({ p, run }, d) { let i = 1; while (i < run.length - 1 && run[i] < d) i++; const t = Math.max(0, Math.min(1, (d - run[i - 1]) / (run[i] - run[i - 1] || 1))), a = p[i - 1], b = p[i]; return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, up: a[1] !== b[1], left: b[0] < a[0] }; }
    function place() { if (trip) return; me.x = map.stop[me.level]; me.y = map.ys[me.level]; me.left = me.level > 0 && me.level < TOP && map.side(me.level) > 0; me.pose = rest; }
    const aim = () => Math.max(0, Math.min(map.base, me.y - map.top - (map.low - map.top) * .70));

    function burst(x, y, n, cols, push = 1) { for (let i = 0; i < n && bits.length < 320; i++) { const a = rnd() * 6.283, v = (12 + rnd() * 34) * push; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 16, life: .7 + rnd() * .9, col: cols[i % cols.length], fall: 46, w: 1 }); } }
    const GOLD = ['#f5dc9e', '#fff8f0', '#f2b544'];

    function step(dt) {
      clock += dt; if (slip > 0) slip -= dt; if (cheer > 0) cheer -= dt;
      if (trip) { trip.t += dt; const t = Math.min(1, trip.t / trip.span), d = trip.way.all * t, n = Math.floor(d / 7), f = d / 7 - n; let p = along(trip.way, d); const beat = p.up ? n % 2 : Math.floor(clock * 9) % 2;
        if (p.up) { p = along(trip.way, (n + Math.min(1, ease(f) * 1.15)) * 7); if (n !== trip.hold) { trip.hold = n; for (let i = 0; i < 3; i++) bits.push({ x: me.x + (beat ? 4 : -5) + rnd() * 2, y: me.y - 14, vx: (rnd() - .5) * 9, vy: -3 - rnd() * 5, life: .35 + rnd() * .3, col: '#fff8f0', fall: 26, w: 1 }); } }
        me.x = p.x; me.y = p.y; me.pose = p.up ? beat ? 'reach' : 'reach2' : beat ? 'step' : 'stand'; me.left = !p.up && p.left; if (t >= 1) arrive(); }
      if (tour) { tour.t += dt; const t = tour.t, down = .5 + tour.far * .5, up = 1 + tour.far * 1.3; cam = t < down ? tour.a + (map.base - tour.a) * ease(t / down) : t < down + .45 ? map.base : map.base + (aim() - map.base) * ease(Math.min(1, (t - down - .45) / up)); if (t > down + .45 + up) tour = null; }
      else cam += (aim() - cam) * (1 - Math.exp(-dt * 6));
      if (pop) { pop.t += dt; if (pop.t > 1.7) pop = null; }
      light += ((sky ? 1 : 0) - light) * Math.min(1, dt * 1.1); if ((cheer > 0 || sky) && rnd() < dt * (sky ? 2.2 : 3.5)) burst(me.x + (rnd() - .5) * 110 * map.s, me.y - 14 - rnd() * 26, 9, ['#f2b544', '#fff8f0', '#d23a2c'], .7);
      const gust = 5 + wind * 60; if (bits.length < 260 && rnd() < dt * (10 + wind * 45)) bits.push({ x: rnd() * (W + 60) - 10, y: map.top * .4 + rnd() * (map.low - map.top * .4), vx: -gust * (.6 + rnd()), vy: 9 + rnd() * 12, life: 5, col: '#fff8f0', fall: 0, w: 0 });
      for (const q of clouds) { q.x -= q.v * dt * (1 + wind * 6); if (q.x < -70) q.x = W + 10; }
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life -= dt; b.vy += b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.life <= 0) bits.splice(i, 1); }
    }
    function arrive() { const f = trip; trip = null; me.level = f.level; rest = f.steps > 3 || f.level === TOP ? 'cheer' : 'stand'; marks.push({ level: f.level, word: f.word, n: f.n }); place(); if (!calm) { pop = { s: `+${f.points}`, t: 0 }; burst(me.x, me.y - 8, f.steps > 3 ? 30 : 6 + f.steps * 4, GOLD); if (f.steps > 3) cheer = 2.6; } if (f.level === TOP) sky = true; f.ok(); }

    function flag(x, y, n) { const wave = calm ? 0 : Math.floor(clock * 3 + n) % 2; rect(ctx, x, y - 13, 1, 13, '#2b1220'); rect(ctx, x + 1, y - 14, 8, 7, '#2b1220'); rect(ctx, x + 1, y - 13, 7, 5, COLOURS[n]); rect(ctx, x + 2 + wave, y - 12, 2, 1, '#fff8f0'); }
    function sign(word, i, on, blink) { const q = signAt(word, i), y = q.y - C, e = map.ledge[i], a = Math.min(q.x + 3, e[1] - 2), b = Math.max(q.x + q.w - 4, e[0] + 2); rect(ctx, a, y + 13, b - a, 2, '#2b1220'); rect(ctx, q.x - 1, y - 1, q.w + 2, 14, '#2b1220'); rect(ctx, q.x, y, q.w, 12, on ? blink ? '#fff8f0' : '#f5dc9e' : '#5b3346'); rect(ctx, q.x, y, q.w, 1, on ? '#fff8f0' : '#7a4a5e'); write(ctx, word, q.x + 4, y + 3, on ? '#431d2c' : '#f1d3cd'); }
    let C = 0;
    function draw() {
      if (!map) return; const { ys, top, low, vx, base, foot } = map; C = Math.round(cam); const up = base - cam, skyY = -Math.round(cam * .45); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.drawImage(dusk, 0, skyY);
      if (light > .01) { const edge = low * (1 - light); for (let y = Math.max(0, Math.floor(edge) - 12); y < H; y++) if (y > edge || (y & 1 && y > edge - 6) || !(y & 3)) ctx.drawImage(dawn, 0, Math.min(dawn.height - 1, y), W, 1, 0, y, W, 1); }
      for (const f of far) ctx.drawImage(f.o, 0, Math.round(f.y - base + up * f.par)); for (const q of clouds) ctx.drawImage(q.o, Math.round(q.x), Math.round(q.y - base + up * .82 - up * 0));
      ctx.drawImage(land, 0, -C);
      sign('MAXIMUS', TOP, me.level === TOP && !trip, pop && Math.floor(clock * 8) % 2);
      for (const m of marks) { const here = m.level === me.level && !trip; if (m.level < TOP) sign(m.word, m.level, true, here && !calm && pop && Math.floor(clock * 8) % 2); flag(m.level === TOP ? map.ledge[TOP][0] + 1 : map.side(m.level) > 0 ? map.stop[m.level] - 17 : map.stop[m.level] + 8, ys[m.level] - C, m.n); }
      const jump = !calm && !trip && me.pose === 'cheer' && Math.floor(clock * 4) % 2 ? 2 : 0, shake = slip > 0 ? Math.round(Math.sin(slip * 60) * 1.5) : 0, im = sprites[me.pose + (me.left ? '<' : '')], breathe = !calm && !trip && me.pose === 'stand' && Math.floor(clock * 1.6) % 2;
      const mx = Math.round(me.x) - 6 + shake, my = Math.round(me.y) - C - im.height - jump; if (breathe) { ctx.drawImage(im, 0, 0, 12, 10, mx, my + 1, 12, 10); ctx.drawImage(im, 0, 11, 12, im.height - 11, mx, my + 11, 12, im.height - 11); } else ctx.drawImage(im, mx, my);
      for (const b of bits) rect(ctx, Math.round(b.x), Math.round(b.y) - (b.w ? C : 0), 1, 1, b.col);
      if (pop) { const rise = Math.min(1, pop.t * 2.4) * 6, end = me.level === TOP, q = end ? signAt('MAXIMUS', TOP) : null, y = Math.round(end ? q.y - C + 25 - rise : me.y - C - 24 - rise), x = Math.round(end ? q.x + 8 : me.x - textWidth(pop.s) / 2); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) write(ctx, pop.s, x + a, y + b, '#2b1220'); write(ctx, pop.s, x, y, '#fff3c4'); }
      /* how far up he is, on a ruler at the edge */
      { const x = vx + 4, a = top + 9, b = low - 9, at = v => Math.round(b - (b - a) * v), v = (foot - me.y) / (foot - ys[TOP]); rect(ctx, x - 1, a - 1, 5, b - a + 3, '#2b1220'); rect(ctx, x, a, 3, b - a + 1, '#5b3346'); rect(ctx, x, at(v), 3, b - at(v) + 1, '#f5dc9e'); for (let i = 1; i < TOP; i++) rect(ctx, x, at(i / TOP), 1, 1, '#2b1220'); for (const m of marks) { rect(ctx, x - 2, at(m.level / TOP) - 1, 7, 4, '#2b1220'); rect(ctx, x - 1, at(m.level / TOP), 5, 2, COLOURS[m.n]); } }
      /* arriving: the picture turns to pixels a block at a time */
      if (!calm && clock < .7) { const n = 10; for (let y = 0; y < H; y += n) for (let x = 0; x < W; x += n) if (hash(x, y) > clock / .62) ctx.clearRect(x, y, n, n); }
    }
    function frame(now) { raf = 0; if (gone || calm || document.hidden) return; if (now - last > 30) { const dt = Math.min(.08, (now - last) / 1000 || .016); last = now; step(dt); draw(); } raf = requestAnimationFrame(frame); }
    const go = () => { if (!raf && !gone && !calm) { last = performance.now(); raf = requestAnimationFrame(frame); } }; document.addEventListener('visibilitychange', go);
    const settle = () => { bits.length = 0; pop = null; tour = null; cheer = 0; light = sky ? 1 : 0; place(); cam = aim(); draw(); };

    return {
      calm(on) { if (on === calm) return; calm = on; if (on) { if (trip) arrive(); if (map) settle(); } else { clock = 1; go(); } },
      /* box: the free part of the screen, in CSS pixels */
      fit(b) { const same = box && ['x', 'y', 'w', 'h'].every(i => Math.abs(box[i] - b[i]) < 2) && Math.abs(Math.ceil(canvas.clientWidth / k) - W) < 2; box = b; if (!same) size(); go(); },
      /* climb on by this many ledges; resolves on arrival */
      up(steps, { points = 0, n = 0, word = '' } = {}) { return new Promise(ok => { tour = null; const level = Math.min(TOP, me.level + steps); trip = { from: me.level, level, steps, points, n, word, t: 0, span: .3 + steps * .72, way: route(me.level, level), ok }; if (calm) { arrive(); settle(); } }); },
      /* no answer this time: sit down where you are */
      sit() { rest = 'sit'; place(); if (calm) settle(); },
      /* next question: up on your feet, exactly where you were */
      ready() { tour = null; pop = null; cheer = 0; rest = 'stand'; place(); if (calm && map) settle(); },
      /* the end: look back down the whole way, then up again to the climber */
      look() { if (calm || !me.level) return; pop = null; tour = { t: 0, a: cam, far: Math.min(1, (map.base - cam) / (map.gap * 8)) }; },
      hurry() { if (trip) trip.t = trip.span; if (tour) tour = null; }, slip() { slip = .35; }, wind(v) { wind = v; },
      stop() { gone = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', go); canvas.remove(); },
    };
  }
  return { create };
})();
