(()=>{'use strict';
const mix = (a, b, t) => a + (b - a) * t, part = (x) => Math.min(1, Math.max(0, x)), soft = (u) => u * u * (3 - 2 * u);
const clock = () => Math.max(document.timeline.currentTime || 0, performance.now() - 17);
const after = (ms, ours) => new Promise((done) => setTimeout(() => done(ours()), ms));
const fade = (el, from, to, ms) => el.animate({ opacity: [from, to] }, { duration: ms, easing: 'ease-out', fill: 'both' });
function put(parent, name) {
  const el = document.createElement('div');
  el.className = name;
  parent.append(el);
  return el;
}
function ground(colour) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 2;
  g.fillStyle = colour;
  g.fillRect(0, 0, 2, 2);
  return c;
}
function createSwing(stand) {
  let leg = null, runs = [];
  const along = (now) => { const u = part((now - leg.t0) / 1000 / leg.D), w = 1 - u; return w * w * (1 + 2 * u) * leg.p0 + u * w * w * leg.D * leg.v0 + u * u * (3 - 2 * u) * leg.p1; };
  const pace = (now) => (along(now + 1) - along(now - 1)) * 500;
  function play(p1, D, p0 = along(clock()), v0 = pace(clock())) {
    const now = clock(), old = runs, steps = Math.max(2, Math.ceil(D * 60)), all = [], mine = leg = { t0: now, D, p0, v0, p1 };
    for (let i = 0; i <= steps; i++) all.push(stand(along(now + D * 1000 * i / steps), now + D * 1000 * i / steps));
    runs = all[0].map(([el], i) => {
      const a = el.animate({ transform: all.map((s) => s[i][1]) }, { duration: D * 1000, fill: 'both' });
      a.startTime = now;
      return a;
    });
    for (const a of old) a.cancel();
    return (p) => {
      let t = 0;
      while (t < D && (p1 > p0 ? along(now + t * 1000) < p : along(now + t * 1000) > p)) t += 1 / 120;
      return after(Math.min(D, t) * 1000 + 8, () => leg === mine);
    };
  }
  return {
    play,
    hold(p) { leg = { t0: 0, D: 1, p0: p, v0: 0, p1: p }; for (const [el, transform] of stand(p, clock())) el.style.transform = transform; },
    stop() { runs = []; leg = null; },
    get at() { return leg && along(clock()); },
    get left() { return leg ? Math.max(0, leg.D * 1000 - clock() + leg.t0) : 0; },
    get still() { return !leg || !leg.t0; },
  };
}

const CLOUD = { body: '#fffaf0', ink: '#1d155c', warm: '#e8452f' };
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
  const puff = ([x, y, r, dark, flat]) => {
    const p = 5.8 * unit, count = round(r * dark / p), tilt = among(-.12, .1) * PI, hot = rnd() < .14;
    g.beginPath();
    g.ellipse(x, y, r, r * flat, 0, 0, 7);
    g.rect(x - r * .62, y, r * 1.24, r * .96);
    g.fillStyle = CLOUD.body;
    g.fill();
    for (let i = 1; i <= count; i++) {
      const q = i / (count + 1), up = (.62 - .5 * q) * PI * among(.75, 1.15), turn = tilt + among(-.1, .1);
      arc(x - i * p * .1, y - i * p * .04, r - i * p, flat, turn - up, turn + .42 * PI, p * (.8 - .58 * q), .62, hot && i > count * .45 ? CLOUD.warm : undefined);
    }
    arc(x, y, r, flat, -1.24 * PI, .24 * PI, (1.8 + dark * 1.5) * unit, .6 + dark * .16);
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
    g.fillStyle = CLOUD.body;
    g.fillRect(0, from, width, floor - from);
    if (last) for (let x = -40 * unit; x < width + 120 * unit; x += among(90, 210) * unit) { const r = among(80, 190) * unit, flat = min(under * .92 / r, among(.18, .42)); g.beginPath(); g.ellipse(x, floor, r, r * flat, 0, 0, 7); g.fill(); arc(x, floor, r, flat, -.04 * PI, 1.04 * PI, among(2.2, 3.6) * unit, among(.3, .7)); g.fillStyle = CLOUD.body; }
    for (let y = from; y < floor + (last ? under * .4 : 0); y += among(7, 9 + 14 * (y - from) / (floor - from)) * unit) {
      const deep = min(1, (y - from) / (floor - from));
      for (let x = among(-240, 0) * unit; x < width;) {
        const long = among(120, 520) * unit * (1 - .35 * deep), a = x, bow = among(-5, 5) * unit, at = y + among(-1.5, 1.5) * unit;
        line(18, (q) => [a + long * q, at + bow * sin(PI * q), 0, 1], among(1.6, 4.6) * unit * (1 - .55 * deep), among(.3, .7), rnd() < .07 ? CLOUD.warm : undefined);
        x += long + among(20, 150) * unit * (1 + deep * 2.4);
      }
      yield;
    }
  }
  const flatlands = height - under, gap = heads * .86, count = max(2, round((flatlands - heads) / gap)), step = (flatlands - heads) / count;
  for (let i = 0; i < count; i++) {
    const base = heads + i * step, some = max(1, round(width / unit / 420 + .3)), towers = Array.from({ length: some }, (_, k) => [((k + (i % 2 ? .25 : .75) + among(-.14, .14)) / some) * width, among(170, 330) * unit, heads * among(.55, .9)]);
    yield* range(base, base + step + (i < count - 1 ? 40 * unit : 0), towers, i === count - 1);
  }
}

function createCloud(host, ready = () => {}) {
  const layer = document.createElement('div'), sheet = document.createElement('div'), bank = document.createElement('canvas'), root = document.documentElement;
  const curve = (p0, v0, p1, v1, D) => (u) => { const w = 1 - u; return w * w * (1 + 2 * u) * p0 + u * w * w * D * v0 + u * u * (3 - 2 * u) * p1 - u * u * w * D * v1; };
  let size = '', G = null, work = null, idle = 0, leg = null, run = null, state = 'off', up = true, came = 0, full = null, mirror = null, ruler = null;
  layer.className = 'cover';
  layer.setAttribute('aria-hidden', 'true');
  layer.append(sheet);
  sheet.append(bank);
  host.append(layer);

  function measure() {
    const W = root.clientWidth, H = window.CSS && CSS.supports('height', '1lvh') ? tall() : innerHeight, now = [W, H].join();
    if (now === size) return;
    const unit = Math.min(2.2, .62 + W / 1500), heads = Math.min(H * .42, 460 * unit), under = 46 * unit, high = Math.round(heads + H * 1.3 + under), ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(6e6 / (W * high)));
    size = now;
    G = { W, H, unit, heads, under, high, first: H - high + under, last: -heads };
    sheet.style.cssText = `position:absolute;left:0;top:0;width:${W}px;height:${high}px`;
    bank.width = Math.round(W * ratio);
    bank.height = Math.round(high * ratio);
    bank.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%';
    const g = bank.getContext('2d');
    g.scale(ratio, ratio);
    work = paintBank(g, { width: W, height: high, heads, under, unit });
    mirror = null;
  }
  function tall() {
    layer.style.height = '100lvh';
    return layer.offsetHeight || innerHeight;
  }
  function paint(budget) {
    measure();
    const end = performance.now() + budget;
    while (work && performance.now() < end) if (work.next().done) work = null;
    if (work) return false;
    if (!mirror) {
      const k = Math.min(1, Math.sqrt(1.2e6 / (bank.width * bank.height)));
      mirror = document.createElement('canvas');
      mirror.width = Math.round(bank.width * k);
      mirror.height = Math.round(bank.height * k);
      mirror.getContext('2d').drawImage(bank, 0, 0, mirror.width, mirror.height);
      ready(mirror);
    }
    return true;
  }
  function prepare() {
    clearTimeout(idle);
    if (state === 'off' && !paint(4)) idle = setTimeout(prepare, 12);
  }

  const at = (now) => {
    const t = (now - leg.t0) / 1000;
    return t < leg.D ? leg.path(Math.max(0, t) / leg.D) : leg.p1 + (leg.room ? leg.v1 * leg.tau * (1 - Math.exp((leg.D - t) / leg.tau)) : 0);
  };
  const speed = (now) => (at(now + 1) - at(now - 1)) * 500;
  const share = (far, whole) => Math.max(.5, Math.min(1, Math.abs(far) / whole));
  function glide(p1, v1, seconds, whole, room = 0) {
    const now = clock(), p0 = leg ? at(now) : came, D = seconds * (G.H / 900) ** .25 * share(p1 - p0, whole), v0 = leg ? speed(now) : (p1 - p0) / D * .9, all = D + (room ? 8 : 0), frames = [];
    const old = run;
    leg = { t0: now, D, p1, v1, room, tau: room / Math.abs(v1 || 1), path: curve(p0, v0, p1, v1, D) };
    for (let t = 0; t < D; t += 1 / 60) frames.push(t);
    for (let t = D; t < all; t += .1) frames.push(t);
    frames.push(all);
    run = sheet.animate(frames.map((t) => ({ offset: t / all, transform: `translate3d(0,${at(now + t * 1000).toFixed(2)}px,0)` })), { duration: all * 1000, fill: 'both' });
    run.startTime = now;
    if (old) old.cancel();
    const mine = leg;
    return new Promise((done) => setTimeout(() => done(mine === leg), D * 1000 + 8));
  }

  function aim(from, to) {
    const name = [from, to, size].join();
    if (state !== 'off' || (ruler && ruler.name === name) || !paint(0)) return;
    if (ruler) ruler.canvas.remove();
    ruler = { name, ...paintRuler(G, from, to) };
    sheet.append(ruler.canvas);
  }
  function cover(rising, from, to) {
    if (state === 'over' || state === 'in') return full;
    paint(1e4);
    const fresh = state === 'off';
    if (fresh) {
      aim(from, to);
      up = rising;
      came = up ? -G.high : G.H;
      sheet.style.willChange = 'transform';
      layer.style.visibility = 'visible';
    }
    const here = fresh ? came : at(clock());
    if (!fresh) up = here < (G.first + G.last) / 2;
    state = 'in';
    return full = glide(up ? G.first : G.last, (up ? 1 : -1) * G.H * .26, .66, G.H + (up ? G.under : G.heads), G.last - G.first).then((ours) => { if (ours) { state = 'over'; layer.classList.add('full'); } return ours; });
  }
  function leave(rising, seconds, end) {
    up = rising;
    came = rising ? G.H : -G.high;
    state = 'out';
    layer.classList.remove('full');
    return glide(came, (rising ? 1 : -1) * G.H * end, seconds, G.H + (rising ? G.heads : G.under)).then((ours) => { if (ours) off(); return ours; });
  }
  function off() {
    state = 'off';
    leg = null;
    if (run) run.cancel();
    run = null;
    layer.classList.remove('full');
    layer.style.visibility = sheet.style.willChange = '';
    prepare();
  }
  function quads() {
    if (!leg) return [];
    const y = at(clock()), list = [{ image: mirror, x: 0, y, w: G.W, h: G.high }, { ...ruler.box, image: ruler.canvas, y: y + ruler.box.y }];
    list.full = state === 'over';
    return list;
  }
  addEventListener('resize', prepare);
  return {
    prepare, aim, cover, off, quads,
    open: (rising) => leave(rising, rising ? .92 : .84, rising ? .1 : .7),
    undo: () => leave(!up, .6, .6),
    get state() { return state; },
    get mirror() { return mirror; },
  };
}
function paintRuler({ W, unit, heads, under, high }, from, to) {
  const root = document.documentElement, canvas = document.createElement('canvas'), rtl = root.dir === 'rtl', wide = W > 1020, size = wide ? Math.round(17 * unit) : 19, room = size * 8, pad = wide ? 79 * W / 1920 : 14, k = Math.min(2, devicePixelRatio || 1), g = canvas.getContext('2d');
  const low = Math.min(from, to), span = Math.max(from, to) - low || 1, top = heads * .8, foot = high - under * 1.6, rough = span / ((foot - top) / (size * 5.2)), ten = 10 ** Math.floor(Math.log10(rough)), step = Math.max(1, [1, 2, 5, 10].find((n) => n * ten >= rough) * ten);
  const say = new Intl.NumberFormat(root.lang, { style: 'unit', unit: 'meter', maximumFractionDigits: 0 }), place = (v) => foot - (v - low) / span * (foot - top);
  const box = { x: rtl ? W - pad - room : pad, y: Math.round(top - size * 1.5), w: room, h: Math.round(foot - top + size * 3) };
  canvas.width = box.w * k;
  canvas.height = box.h * k;
  canvas.style.cssText = `position:absolute;left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px`;
  g.scale(k, k);
  g.translate(0, -box.y);
  if (rtl) { g.translate(room, 0); g.scale(-1, 1); }
  const bar = size * .42, first = Math.ceil(low / step) * step;
  g.fillStyle = CLOUD.body;
  g.fillRect(0, top, bar + 4, foot - top);
  g.fillStyle = CLOUD.ink;
  for (let v = first - step; v < low + span; v += step) for (const [a, x] of [[0, 2], [.5, 2 + bar / 2]]) { const y1 = Math.min(foot, place(v + a * step)), y2 = Math.max(top, place(v + (a + .5) * step)); if (y1 > y2) g.fillRect(x, y2, bar / 2, y1 - y2); }
  g.strokeStyle = CLOUD.ink;
  g.lineWidth = 1.6;
  g.strokeRect(1.2, top, bar + 1.6, foot - top);
  g.font = `600 ${size}px Display,Georgia,serif`;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  for (let v = first; v <= low + span; v += step) {
    const y = place(v), text = say.format(v);
    g.fillStyle = CLOUD.ink;
    g.fillRect(bar + 2, y - .8, size * .55, 1.6);
    g.save();
    g.translate(bar + size * .95, y);
    if (rtl) { g.scale(-1, 1); g.textAlign = 'right'; g.direction = 'rtl'; }
    g.strokeStyle = CLOUD.body;
    g.lineWidth = size * .42;
    g.strokeText(text, 0, 0);
    g.fillText(text, 0, 0);
    g.restore();
  }
  return { canvas, box };
}

function createDoor(host, ready = () => {}) {
  const root = document.documentElement, PAPER = { person: '#ffd9c6', wave: '#ffc49c', mountain: '#cfd9fb', earth: '#0b0a2a' }, FACE = { person: '46%', wave: '52%', mountain: '34%', earth: '56%' };
  const prints = new Map(), files = new Map(), layer = document.createElement('div'), crest = host.querySelector('.brand');
  const slim = matchMedia('(max-width: 1020px), (max-height: 500px)'), swing = createSwing((e, now) => stand(shape(e, now)));
  let state = 'off', W = 0, H = 0, rtl = false, look = '', card = null, goal = null, art = null, print = null, gone = null, bare = false, turn = 0;
  layer.className = 'cover door';
  layer.setAttribute('aria-hidden', 'true');
  const hall = put(layer, 'd-hall'), outer = put(layer, 'd-pane'), inner = put(outer, 'd-pane'), paper = put(inner, 'd-pane d-paper'), plate = put(inner, 'd-plate'), edge = put(plate, 'd-teeth'), words = put(layer, 'd-pane'), grounds = {};
  host.append(layer);

  const opens = (link) => !!link && !root.hasAttribute('data-light') && !!(link.dataset.door || link.querySelector('img[src*="/print-"]'));
  function read(link) {
    const img = link.querySelector('img[src*="/print-"]'), src = img ? img.src : new URL(link.dataset.door, link.baseURI).href;
    return { src, img, name: /print-(\w+)/.exec(src)[1], box: link.closest('.programme') || link };
  }
  function measure(name) {
    W = root.clientWidth;
    H = layer.offsetHeight || innerHeight;
    rtl = root.dir === 'rtl';
    hall.className = 'd-hall ' + name;
  }
  function fill({ left, top, right, bottom }, how) {
    const w = Math.max(right - left, (bottom - top) * .75), [, share = '100', sign = '+', px = '0'] = /(-?[\d.]+)%(?: ([+-]) ([\d.]+)px)?\)?$/.exec(how.trim()) || [];
    return { w, h: w / .75, x: (left + right - w) / 2, y: top + (bottom - top - w / .75) * share / 100 + +(sign + px), side: rtl ? left : right, foot: bottom };
  }
  function place(el, img) {
    const { left, right, top, bottom } = el.getBoundingClientRect(), down = img ? scrollY : 0, { x, y, w, h, side, foot } = fill({ left, right, top: top + down, bottom: bottom + down }, getComputedStyle(img || el).objectPosition);
    return { x: snap(x), y: snap(y), w: snap(x + w) - snap(x), h: snap(y + h) - snap(y), side: snap(side), foot: snap(foot) };
  }
  function start({ box, img, name }) {
    const b = box.getBoundingClientRect(), { x, y, w, h } = fill(b, img ? getComputedStyle(img).objectPosition : FACE[name]);
    return { l: b.left, t: b.top, r: b.right, b: b.bottom, x, y, w, h };
  }
  function draw({ src, name }) {
    const { w, h } = goal.now, k = Math.min(devicePixelRatio || 1, 3, Math.sqrt(4e6 / (w * h))), key = [src, w, h, k].join(), old = prints.get(key);
    if (old) return old;
    const canvas = document.createElement('canvas'), small = document.createElement('canvas'), made = { w, h, canvas, small, done: false };
    canvas.className = 'd-print';
    canvas.style.cssText = `width:${w}px;height:${h}px`;
    prints.set(key, made);
    for (const [n, p] of prints) if (prints.size > 3 && p !== print && p !== made) prints.delete(n);
    if (!files.has(src)) files.set(src, Object.assign(new Image(), { src }));
    const file = files.get(src), paint = () => {
      const g = canvas.getContext('2d'), half = Math.min(1, Math.sqrt(6e5 / (w * h * k * k)));
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
      if (rtl && name !== 'earth') { g.translate(canvas.width, 0); g.scale(-1, 1); }
      g.drawImage(file, 0, 0, canvas.width, canvas.height);
      small.width = Math.round(canvas.width * half);
      small.height = Math.round(canvas.height * half);
      small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
      made.done = true;
      if (print === made) canvas.animate({ opacity: [0, 1] }, 160);
      ready();
    };
    if (file.complete && file.naturalWidth) paint(); else file.addEventListener('load', paint, { once: true });
    return made;
  }
  const mate = (kept, { link, led }, url) => (led === url.pathname + url.search && opens(link) && document.querySelector('.prog-hero .art img') ? link : null);
  function aim(link) {
    if (!opens(link)) return false;
    if (state === 'off') {
      const seen = read(link);
      measure(seen.name);
      goal = { now: place(hall) };
      draw(seen);
    }
    return true;
  }

  function aimed(now) {
    if (!goal.next) return goal.now;
    const k = soft(part((now - goal.t0) / (goal.t1 - goal.t0))), out = {};
    for (const n in goal.now) out[n] = mix(goal.now[n], goal.next[n], k);
    return out;
  }
  function shape(e, now) {
    const to = aimed(now), c = card, l = mix(c.l, 0, e), t = mix(c.t, 0, e), r = mix(c.r, W, e), b = mix(c.b, H, e), w = mix(c.w, to.w, e), h = mix(c.h, to.h, e);
    const x = rtl ? r - w - mix(c.r - c.x - c.w, W - to.x - to.w, e) : l + mix(c.x - c.l, to.x, e), y = t + mix(c.y - c.t, to.y, e);
    const side = rtl ? x + mix(c.l - c.x, to.side - to.x, e) : x + w - mix(c.x + c.w - c.r, to.x + to.w - to.side, e), foot = y + h - mix(c.y + c.h - c.b, to.y + to.h - to.foot, e);
    return { e, l, t, r, b, w, h, x, y, side, foot };
  }
  const snap = (v) => Math.round(v * devicePixelRatio) / devicePixelRatio;
  const move = (x, y) => `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
  function stand(s) {
    const kx = rtl ? s.side : s.side - W, ky = s.foot - 2 * H, bx = s.r - W, by = s.b - H;
    return [[outer, move(s.l, s.t)], [inner, move(bx - s.l, by - s.t)], [plate, move(kx - bx, ky - by)], [print.canvas, `${move(s.x - kx, s.y - ky)} scale(${(s.w / print.w).toFixed(5)},${(s.h / print.h).toFixed(5)})`], [edge, `${move(0, s.t - ky)} scaleX(${soft(part((s.e - .2) / .8)).toFixed(4)})`]];
  }
  function dress({ src, name }) {
    look = name;
    layer.style.setProperty('--head', PAPER[name]);
    for (const el of [outer, inner, paper]) Object.assign(el.style, { width: W + 'px', height: H + 'px' });
    Object.assign(plate.style, { width: W + 'px', height: 2 * H + 'px' });
    Object.assign(edge.style, { width: hall.getBoundingClientRect().width * .206 + 'px', display: hall.offsetWidth === W || name === 'earth' ? 'none' : '' });
    grounds[name] = grounds[name] || ground(PAPER[name]);
    if (print) print.canvas.remove();
    print = draw({ src, name });
    plate.prepend(print.canvas);
    if (print.done) print.canvas.getContext('2d').clearRect(0, 0, 1, 1);
    ready();
    layer.style.visibility = 'visible';
    return ++turn;
  }
  const held = () => { state = 'over'; layer.classList.add('full'); };

  function cover(link) {
    if (state === 'in' || state === 'over') return gone;
    off();
    const seen = read(link);
    measure(seen.name);
    card = start(seen);
    goal = { now: place(hall) };
    dress(seen);
    say(seen.box);
    state = 'in';
    return gone = swing.play(1, .62, 0, 1.9)(.99).then((ours) => { if (ours) held(); return ours; });
  }
  function shut(y) {
    const own = document.querySelector('.prog-hero .art'), img = own.querySelector('img'), seen = { src: img.src, name: /print-(\w+)/.exec(img.src)[1] };
    off();
    measure(seen.name);
    goal = { now: place(own, img) };
    card = { l: 0, t: 0, r: W, b: H, ...goal.now };
    const mine = dress(seen), on = fade(layer, 0, 1, 150);
    swing.hold(1);
    if (slim.matches && y > 60) fade(crest, 1, 0, 150);
    state = 'in';
    return gone = after(158, () => mine === turn).then((ours) => { if (ours) { on.cancel(); held(); } return ours; });
  }
  function say(box) {
    const { left, top, width, height } = box.getBoundingClientRect(), copy = box.cloneNode(true), { color } = getComputedStyle(box);
    for (const el of copy.querySelectorAll('img')) el.remove();
    copy.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;margin:0;box-sizing:border-box;aspect-ratio:auto;background:none;border-color:transparent;color:${color}`;
    words.replaceChildren(copy);
    fade(words, 1, 0, 140);
  }
  function open(link, y = 0) {
    layer.classList.remove('full');
    state = 'out';
    const mine = ++turn, ours = () => mine === turn;
    if (link) {
      const seen = link.isConnected && opens(link) && read(link), b = seen && seen.box.getBoundingClientRect();
      for (const a of crest.getAnimations()) a.cancel();
      if (!seen || seen.name !== look || b.bottom < 8 || b.top > innerHeight - 8) return melt(220);
      card = start(seen);
      for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, () => { if (ours()) melt(110); }, { once: true, passive: true });
      return swing.play(0, .62, 1, -1)(0).then((all) => (all && ours() ? melt(150) : false));
    }
    const own = document.querySelector(`.prog-hero.${look} .art`), img = own && own.querySelector('img');
    if (!img || scrollY > 1) return melt(240);
    const real = place(own, img), now = clock(), { left } = swing, moved = Math.max(...Object.keys(real).map((n) => Math.abs(real[n] - goal.now[n]))), end = moved > .4 ? Math.max(left, 200) : left;
    art = own;
    bare = true;
    art.style.visibility = 'hidden';
    fade(paper, 1, 0, 230);
    if (slim.matches && y > 60) fade(crest, 0, 1, 230);
    if (moved > .4) {
      goal = { now: goal.now, next: real, t0: now, t1: now + end };
      swing.play(1, end / 1000);
    }
    return after(Math.max(end, 236) + 12, ours).then((all) => {
      if (!all) return false;
      art.style.visibility = '';
      return melt(130);
    });
  }
  function melt(ms) {
    const mine = ++turn;
    fade(layer, 1, 0, ms);
    return after(ms + 10, () => mine === turn).then((all) => { if (all) off(); return all; });
  }
  function undo() {
    if (state !== 'in' && state !== 'over') return Promise.resolve(false);
    layer.classList.remove('full');
    state = 'out';
    const mine = ++turn;
    for (const a of crest.getAnimations()) a.cancel();
    return swing.still ? melt(150) : swing.play(0, .5 * Math.max(.45, swing.at))(0).then((all) => (all && mine === turn ? melt(130) : false));
  }
  function off() {
    if (state === 'off') return;
    state = 'off';
    turn++;
    for (const a of [...layer.getAnimations({ subtree: true }), ...crest.getAnimations()]) a.cancel();
    swing.stop();
    words.replaceChildren();
    if (art) art.style.visibility = '';
    art = null;
    bare = false;
    layer.classList.remove('full');
    layer.style.visibility = '';
  }
  function quads() {
    const list = [];
    if (swing.at === null) return list;
    const s = shape(swing.at, clock()), cut = (image, l, t, r, b, from) => { if (r > l && b > t) list.push({ image, x: l, y: t, w: r - l, h: b - t, from }); };
    if (!bare) cut(grounds[look], s.l, s.t, s.r, s.b);
    if (print.done) {
      const l = Math.max(s.l, s.x, rtl ? s.side : s.l), t = Math.max(s.t, s.y), r = Math.min(s.r, s.x + s.w, rtl ? s.r : s.side), b = Math.min(s.b, s.foot, s.y + s.h);
      cut(print.small, l, t, r, b, [(l - s.x) / s.w, (t - s.y) / s.h, (r - l) / s.w, (b - t) / s.h]);
    }
    list.full = state === 'over';
    return list;
  }
  addEventListener('resize', () => { if (state === 'out') off(); });
  return { opens, mate, aim, cover, shut, open, undo, quads, get state() { return state; }, get images() { return [grounds[look], print && print.done && print.small].filter(Boolean); } };
}

function createSheet(host, peek, ready = () => {}) {
  const root = document.documentElement, layer = document.createElement('div'), crest = host.querySelector('.brand'), slim = matchMedia('(max-width: 1020px), (max-height: 500px)');
  const swing = createSwing((e, now) => stand(shape(e, now))), PAGE = /\/opportunities\/([^/]+)\/$/;
  let state = 'off', W = 0, H = 0, from = null, goal = null, gone = null, turn = 0;
  layer.className = 'cover slip';
  layer.setAttribute('aria-hidden', 'true');
  const paper = put(layer, 's-paper'), words = put(layer, 's-words'), wake = put(layer, 's-wake s-low'), foot = put(layer, 's-foot'), night = put(layer, 's-night'), surf = put(layer, 's-wake'), grounds = [ground('#f6ecdc'), ground('#0b0a2a')];
  host.append(layer);

  const id = (url) => (PAGE.exec(url.pathname) || [])[1], page = (n, y = 0) => ({ l: 0, t: Math.max(-y, -n - 60), r: W, b: H + 2, n: Math.max(n - y, -60) });
  const opens = (link) => !!link && !!link.closest('.opp,.star,[data-step]') && !!id(new URL(link.href));
  function mate(kept, { link }, url) {
    const name = id(url), all = name && link && link.closest('.opp,.star') ? kept.nodes.flatMap((n) => [...n.querySelectorAll('.opp a,.star')]).filter((a) => id(new URL(a.href, kept.url)) === name) : [];
    return all.find((a) => a.matches('.star') === link.matches('.star')) || all[0] || null;
  }
  function beyond(step, url) {
    const list = (window.altioraList || []).map((row) => row[0]), at = list.indexOf(id(url)), got = at < 0 && peek(url), a = got && got.nodes.map((n) => n.querySelector(`.pager [data-step="${step}"][href]`)).find(Boolean), next = list[at + (step === 'next' ? 1 : -1)];
    return at < 0 ? a && new URL(a.getAttribute('href'), url) : next && new URL(`../${next}/`, url);
  }
  function measure() {
    W = root.clientWidth;
    H = layer.offsetHeight || innerHeight;
    for (const el of [paper, night]) el.style.height = H + 'px';
  }
  function lair(link) {
    if (link.dataset.step) return link.dataset.step === 'next' ? { l: 0, t: H, r: W, b: H + 2, n: H + 2, up: true } : { l: 0, t: -2, r: W, b: 0, n: 0 };
    if (link.matches('.star')) {
      const { left, top } = link.getBoundingClientRect();
      return { l: left, t: top - 1, r: left, b: top + 1, n: top - 1, star: true };
    }
    const { left, top, right, bottom } = link.closest('.opp').getBoundingClientRect();
    return { l: left, t: top - 2, r: right, b: bottom, n: top };
  }
  function tall(link) {
    const next = peek(new URL(link.href)), known = next && next.nodes.map((n) => (n.matches('.page-head') ? n : n.querySelector('.page-head'))).find(Boolean), head = (known || document.querySelector('.page-head')).cloneNode(true), box = document.createElement('div');
    if (!known) {
      const card = document.getElementById('o-' + id(new URL(link.href))), say = (s, text) => { const el = head.querySelector(s); if (el && text) el.textContent = text; };
      head.className = 'page-head';
      for (const el of head.querySelectorAll('.seek,.chart')) el.remove();
      say('.page-title', card ? card.querySelector('h3').textContent : link.textContent);
      say('.lede', card && card.querySelector('.sum').textContent);
      if (!head.querySelector('.pager')) head.querySelector('.wrap').append(Object.assign(document.createElement('nav'), { className: 'pager', innerHTML: '<a></a>' }));
    }
    for (const el of head.querySelectorAll('[id]')) el.removeAttribute('id');
    box.style.cssText = 'position:absolute;left:0;top:0;width:100%;visibility:hidden;pointer-events:none';
    box.setAttribute('aria-hidden', 'true');
    box.append(head);
    document.body.append(box);
    const { height } = box.getBoundingClientRect();
    box.remove();
    return height;
  }

  function shape(e, now) {
    const k = goal.next ? soft(part((now - goal.t0) / (goal.t1 - goal.t0))) : 0, q = 4 * part(e) * (1 - part(e)), out = { q };
    for (const n of 'ltrbn') out[n] = mix(from[n], goal.next ? mix(goal.now[n], goal.next[n], k) : goal.now[n], !from.star ? e : 'lr'.includes(n) ? 1 - (1 - part(e * 2.4)) ** 2 : Math.max(0, e * 1.1 - .1));
    out.p = from.up ? out.t - 38 * q : Math.max(out.t, out.n - 1);
    return out;
  }
  const box = (x, y, w, h) => `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${w.toFixed(5)},${h.toFixed(5)})`;
  function stand({ q, l, t, r, b, n, p }) {
    const w = (r - l) / W;
    return [[paper, box(l, p, w, (b - p) / H)], [night, box(l, t, w, (n - t) / H)], [surf, from.up ? box(l, t, w, -q) : box(l, n, w, q)], [wake, box(l, b - 2, w, from.up ? 0 : -q)], [foot, box(l, b - 2, w, from.star ? q : 1)]];
  }
  function show() {
    ready();
    layer.style.visibility = 'visible';
    return ++turn;
  }
  function say(card) {
    const { left, top, width, height } = card.getBoundingClientRect(), copy = card.cloneNode(true);
    for (const el of [copy, ...copy.querySelectorAll('[id]')]) el.removeAttribute('id');
    copy.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;margin:0;border-color:transparent;background:none`;
    words.replaceChildren(copy);
    fade(words, 1, 0, 140);
  }
  const held = () => { state = 'over'; layer.classList.add('full'); };

  function cover(link) {
    if (state === 'in' || state === 'over') return gone;
    off();
    measure();
    from = lair(link);
    goal = { now: page(tall(link)) };
    show();
    if (link.closest('.opp')) say(link.closest('.opp'));
    state = 'in';
    return gone = swing.play(1, .62, 0, 1.9)(.99).then((ours) => { if (ours) held(); return ours; });
  }
  function shut() {
    off();
    measure();
    from = page(document.querySelector('.page-head').offsetHeight, scrollY);
    goal = { now: from };
    const mine = show(), on = fade(layer, 0, 1, 150);
    swing.hold(1);
    state = 'in';
    return gone = after(158, () => mine === turn).then((ours) => { if (ours) { on.cancel(); held(); } return ours; });
  }
  function open(link, y = 0) {
    layer.classList.remove('full');
    state = 'out';
    const mine = ++turn, ours = () => mine === turn;
    if (link) {
      const card = link.isConnected && (link.closest('.opp') || link), seen = card && card.getBoundingClientRect();
      if (!card || !card.getClientRects().length) return melt(220);
      if (seen.bottom < 120 || seen.top > innerHeight - 120) card.scrollIntoView({ block: 'center', behavior: 'instant' });
      from = lair(link);
      for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, () => { if (ours()) melt(110); }, { once: true, passive: true });
      return swing.play(0, .62, 1, -1)(0).then((all) => (all && ours() ? melt(150) : false));
    }
    const own = document.querySelector('.page-head');
    if (slim.matches && y > 60) fade(crest, 0, 1, 230);
    if (!own || scrollY > 1) return melt(240);
    const real = page(own.offsetHeight), now = clock(), ms = Math.max(swing.left, 200);
    if (Math.abs(real.n - goal.now.n) < .6) return melt(200);
    goal = { now: goal.now, next: real, t0: now, t1: now + ms };
    swing.play(1, ms / 1000);
    return after(ms, ours).then((all) => (all ? melt(180) : false));
  }
  function melt(ms) {
    const mine = ++turn;
    fade(layer, 1, 0, ms);
    return after(ms + 10, () => mine === turn).then((all) => { if (all) off(); return all; });
  }
  function undo() {
    if (state !== 'in' && state !== 'over') return Promise.resolve(false);
    layer.classList.remove('full');
    state = 'out';
    const mine = ++turn;
    return swing.still ? melt(150) : swing.play(0, .5 * Math.max(.45, swing.at))(0).then((all) => (all && mine === turn ? melt(130) : false));
  }
  function off() {
    if (state === 'off') return;
    state = 'off';
    turn++;
    for (const a of [...layer.getAnimations({ subtree: true }), ...crest.getAnimations()]) a.cancel();
    swing.stop();
    words.replaceChildren();
    layer.classList.remove('full');
    layer.style.visibility = '';
  }
  function quads() {
    if (swing.at === null) return [];
    const { l, t, r, b, n, p } = shape(swing.at, clock()), list = [{ image: grounds[0], x: l, y: p, w: r - l, h: b - p }];
    if (n > t) list.push({ image: grounds[1], x: l, y: t, w: r - l, h: n - t });
    list.full = state === 'over';
    return list;
  }
  addEventListener('resize', () => { if (state === 'out') off(); });
  return { id, opens, mate, beyond, cover, shut, open, undo, quads, aim: opens, images: grounds, get state() { return state; } };
}

function createPassage(bar, heights) {
  const root = document.documentElement, { head, body } = document, plain = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const STAY = '.skip,header,[data-stay]', FACTS = 'title,meta[name]:not([name="viewport"]),meta[property],link[rel="canonical"],link[rel="alternate"]', SHEETS = 'link[rel="stylesheet"],style', FRESH = /^(help|team)\/$/, OURS = /\/(header|stats)\./, MOST = 8;
  const $ = (s) => bar.querySelector(s), house = new URL($('.brand').href.split('#')[0]), base = document.createElement('base'), crier = document.createElement('p'), sheets = new Map(), fetched = new Map(), spots = new Map(), parked = [];
  const pause = (ms) => new Promise((r) => setTimeout(r, ms)), frame = () => new Promise((r) => requestAnimationFrame(r)), guide = () => window.altioraGuide;
  const facts = (el) => [...el.attributes].map((a) => [a.name, a.value]);
  const dress = (el, list) => { for (const a of [...el.attributes]) if (!list.some(([n]) => n === a.name)) el.removeAttribute(a.name); for (const [n, v] of list) if (el.getAttribute(n) !== v) el.setAttribute(n, v); };
  const file = (doc) => { const s = doc.querySelector('script[src*="/header."]'); return s && s.getAttribute('src').split('/').pop(); }, version = file(document);
  const MARKS = ['href', 'data-scene', 'aria-current', 'class'], links = (h) => [...h.querySelectorAll('a')].filter((a) => !a.closest('.cover'));
  const signs = (h, place) => ({ links: links(h).map((a) => MARKS.map((n) => a.getAttribute(n))), place, dock: h.querySelector('.dock').getAttribute('style'), name: [...h.classList].filter((n) => n !== 'glassy').join(' ') });
  const own = (url) => (url.origin === house.origin && url.pathname.startsWith(house.pathname) ? url.pathname.slice(house.pathname.length) : null);
  const height = (url) => { const p = own(url); return p === null ? undefined : heights[p + url.hash] ?? heights[p] ?? heights[p.replace(/[^/]+\/$/, '*')]; };
  const address = (url) => url.pathname + url.search, key = () => (history.state || {}).leaf;
  if (height(new URL(location.href)) === undefined) return null;
  const ways = [];
  let cloud = null, way = null;
  const hang = () => { if (guide()) guide().hold([cloud && cloud.mirror, ...ways.flatMap((w) => w.images)].filter(Boolean)); }, peek = (url) => (fetched.get(address(url)) || {}).got, fit = (link) => ways.find((w) => w.opens(link));
  ways.push(createDoor(bar, hang), createSheet(bar, peek, hang));
  way = cloud = createCloud(bar, hang);
  let typed = false, shown, home = null, goal = null, moving = false, stir = () => {}, count = 0, later = 0;

  function read(text, url) {
    const doc = new DOMParser().parseFromString(text, 'text/html'), top = doc.querySelector('header'), wait = [];
    if (file(doc) !== version || doc.documentElement.lang !== root.lang || links(top).length !== links(bar).length) throw new Error('another version');
    const page = { url, html: facts(doc.documentElement), body: facts(doc.body), signs: signs(top, top.querySelector('.place').textContent), facts: [...doc.head.querySelectorAll(FACTS)], first: [...doc.head.querySelectorAll('script:not([type])')], nodes: [...doc.body.children].filter((el) => !el.matches(STAY)) };
    page.sheets = [...doc.head.querySelectorAll(SHEETS)].map((el) => {
      if (el.localName === 'style') return el;
      const { href } = new URL(el.getAttribute('href'), url);
      if (!sheets.has(href)) {
        const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', media: 'not all', href });
        sheets.set(href, link);
        wait.push(new Promise((r) => { link.onload = link.onerror = r; }));
        head.append(link);
      }
      return sheets.get(href);
    });
    page.ready = Promise.all(wait);
    for (const s of doc.querySelectorAll('body script[src]')) if (!OURS.test(s.getAttribute('src'))) {
      const hint = Object.assign(document.createElement('link'), { rel: 'preload', as: 'script', href: new URL(s.getAttribute('src'), url).href });
      hint.onload = hint.onerror = () => hint.remove();
      head.append(hint);
    }
    return page;
  }
  function load(url) {
    const id = address(url), old = fetched.get(id);
    if (old && performance.now() - old.at < 20000) return old.page;
    const page = fetch(url.href.split('#')[0], { headers: { Accept: 'text/html' } }).then((r) => {
      if (!r.ok || r.redirected || !/html/.test(r.headers.get('Content-Type'))) throw new Error(r.status);
      return r.text();
    }).then((text) => read(text, new URL(url))), entry = { at: performance.now(), page };
    fetched.set(id, entry);
    page.then((got) => { entry.got = got; }, () => fetched.delete(id));
    return page;
  }

  function keepLetters() {
    const name = (family, range) => (family + range).replace(/["'\s]/g, '').replace(/u\+0*(?=[0-9a-f])/gi, '+').toUpperCase(), here = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => name(f.family, f.unicodeRange));
    for (const sheet of document.styleSheets) for (const rule of sheet.cssRules) if (rule.type === 5) {
      const get = (n) => rule.style.getPropertyValue(n), family = get('font-family').replace(/["']/g, ''), unicodeRange = get('unicode-range') || 'U+0-10FFFF';
      if (!here.includes(name(family, unicodeRange))) continue;
      new FontFace(family, `url("${new URL(/url\(["']?([^"')]+)/.exec(get('src'))[1], sheet.href || document.baseURI)}")`, { weight: get('font-weight'), unicodeRange }).load().then((f) => document.fonts.add(f), () => {});
    }
  }

  function live(script) {
    const s = document.createElement('script');
    for (const [n, v] of facts(script)) s.setAttribute(n, v);
    s.textContent = script.textContent;
    s.async = false;
    return s;
  }
  function wakeScripts(page) {
    const box = document.createElement('div');
    page.wait = [];
    box.append(...page.nodes);
    for (const s of box.querySelectorAll('script:not([type])')) {
      if (OURS.test(s.getAttribute('src'))) { s.remove(); continue; }
      const now = live(s);
      if (s.src) page.wait.push(new Promise((r) => { now.onload = now.onerror = r; }));
      s.replaceWith(now);
    }
    for (const t of box.querySelectorAll('template')) for (const s of t.content.querySelectorAll('script')) s.replaceWith(live(s));
    page.nodes = [...box.children];
  }
  function park(page) {
    if (page.fresh) return page.leaf.abort();
    if (page === home) return;
    parked.push(page);
    if (parked.length <= MOST) return;
    const old = parked.shift();
    old.leaf.abort();
    old.gone = true;
    for (const spot of spots.values()) if (spot.page === old) spot.page = null;
  }

  function swap(page, { url, y, link, step }) {
    const old = shown, back = !!page.leaf;
    document.dispatchEvent(new Event('leave'));
    if (old.film) old.film.sleep();
    Object.assign(old, { html: facts(root), body: facts(body), facts: [...head.querySelectorAll(FACTS)], nodes: [...body.children].filter((el) => !el.matches(STAY)), T: window.T, hear: window.hear, leaf: old.leaf });
    for (const el of [...old.nodes, ...old.facts]) el.remove();
    base.remove();
    park(old);
    shown = page;
    if (parked.includes(page)) parked.splice(parked.indexOf(page), 1);
    fetched.delete(address(url));
    page.url = url;
    head.prepend(...page.facts);
    for (const el of page.sheets) { if (el.parentNode !== head) head.append(el); el.media = 'all'; }
    for (const el of old.sheets) if (!page.sheets.includes(el)) el.media = 'not all';
    dress(root, page.html);
    dress(body, page.body);
    if (back) Object.assign(window, { T: page.T, hear: page.hear, leaf: page.leaf });
    else {
      window.leaf = new AbortController();
      for (const s of page.first) { const now = live(s); head.append(now); now.remove(); }
      Object.assign(page, { leaf: window.leaf, fresh: FRESH.test(own(url)) });
      wakeScripts(page);
    }
    links(bar).forEach((a, i) => MARKS.forEach((n, k) => { const v = page.signs.links[i][k]; if (v === null) a.removeAttribute(n); else if (a.getAttribute(n) !== v) a.setAttribute(n, v); }));
    const dock = $('.dock');
    bar.className = page.signs.name + (bar.classList.contains('glassy') ? ' glassy' : '');
    if (page.signs.dock) dock.setAttribute('style', page.signs.dock); else dock.removeAttribute('style');
    scrollTo({ top: 0, behavior: 'instant' });
    bar.after(...page.nodes);
    if (back && page.film) page.film.rise(y);
    else if (body.querySelector('.film .stage')) { page.film = window.altioraStage; home = page; }
    if (guide()) guide().turn(page.signs.place); else $('.place').textContent = page.signs.place;
    const mark = !y && !page.film && url.hash && document.getElementById(url.hash.slice(1));
    if (mark) mark.scrollIntoView({ behavior: 'instant' });
    else if (y) scrollTo({ top: y, behavior: 'instant' });
    const hand = step ? document.querySelector(`.pager [data-step="${step}"][href]`) : link;
    crier.setAttribute('aria-live', hand ? 'polite' : 'off');
    if (hand && hand.isConnected) hand.focus({ preventScroll: true, focusVisible: typed });
    if (!hand || step) crier.textContent = document.title;
    if (!hand) crier.focus({ preventScroll: true });
    spots.set(key(), { page });
    document.dispatchEvent(new CustomEvent('page', { detail: { back } }));
  }
  async function settle(page) {
    const until = performance.now() + 1500, seen = way !== cloud ? [] : page.nodes.flatMap((n) => [...n.querySelectorAll('img')]).filter((i) => { const b = i.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; });
    await Promise.race([Promise.all([...(page.wait || []), ...seen.map((i) => i.decode().catch(() => {}))]), pause(700)]);
    while (page.film && !page.film.signal.aborted && !document.querySelector('.stage .drawn') && performance.now() < until) await pause(40);
    await frame();
    await frame();
  }

  function cover({ by, card, fold, y }, rising, from, to) {
    if (way.state !== 'in' && way.state !== 'over') way = by || cloud;
    return way === cloud ? cloud.cover(rising, from, to) : fold ? way.shut(y) : way.cover(card);
  }
  async function travel() {
    let was = 0;
    moving = true;
    while (goal) {
      const want = goal, changed = new Promise((r) => { stir = r; }), from = height(shown.url), to = height(want.url), rising = to >= from;
      try {
        const covered = want.cut ? null : cover(want, rising, from, to), page = want.page || load(want.url);
        if (covered && guide()) guide().veil(way.quads);
        const [next] = await Promise.race([Promise.all([page, Promise.resolve(page).then((p) => p.ready), covered]), changed.then(() => []), pause(9000).then(() => { throw new Error('too slow'); })]);
        if (goal !== want) continue;
        was = scrollY;
        swap(next, want);
        if (!want.cut) await Promise.race([settle(next), changed]);
      } catch (e) {
        if (goal !== want) continue;
        history.replaceState({ ...history.state, lost: 1 }, '');
        return location.reload();
      }
      if (goal !== want) continue;
      goal = null;
      if (!want.cut) (way === cloud ? cloud.open(rising) : way.open(want.fold, want.fold ? 0 : was)).then(rest);
    }
    moving = false;
  }
  function rest(ours) { if (ours && guide() && [cloud, ...ways].every((w) => w.state === 'off')) guide().veil(null); }
  function go(next) {
    goal = next;
    stir();
    if (guide()) guide().aim(next.url);
    if (!moving) travel();
  }
  const stamp = () => { const leaf = ++count + '-' + performance.timeOrigin.toString(36).slice(-7); spots.set(leaf, { page: shown }); return leaf; };
  function keep() {
    clearTimeout(later);
    if (goal) return;
    const { state } = history, y = Math.round(scrollY);
    if (!state || state.y !== y || !state.leaf) history.replaceState({ ...state, leaf: key() || stamp(), y }, '');
  }
  function hold() {
    base.href = shown.url.href.split('#')[0];
    head.prepend(base);
  }
  function visit(url, link) {
    const { step } = link.dataset, by = fit(link), { up } = history.state || {}, sheet = by && by !== ways[0];
    if (!goal && up === url.pathname) return history.back();
    if (goal) history.replaceState({ leaf: stamp(), up }, '', url);
    else {
      keep();
      if (!step) Object.assign(spots.get(key()), { link, led: address(url) });
      shown.url = new URL(location.href);
      hold();
      if (step) history.replaceState({ leaf: stamp(), up }, '', url);
      else history.pushState({ leaf: stamp(), up: sheet ? location.pathname : undefined }, '', url);
    }
    go({ url, y: 0, step, page: home && !home.film.signal.aborted && home !== shown && url.pathname === house.pathname ? home : undefined, by, card: link });
  }

  function lying(url) {
    return [...document.querySelectorAll('main a[href]')].find((a) => { const b = a.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight && address(new URL(a.href)) === address(url) && fit(a); });
  }
  const mine = (a) => {
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || !a.href || plain.matches) return null;
    const url = new URL(a.href);
    return height(url) === undefined || address(url) === address(location) ? null : url;
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]'), step = a && goal && ways[1].id(goal.url) && a.dataset.step, again = a && goal && !step && address(new URL(a.href)) === address(goal.url);
    const url = step ? ways[1].beyond(step, goal.url) : again ? null : mine(a);
    if (step || again || url) e.preventDefault();
    if (url) visit(url, a);
  });
  let hint = 0;
  const soon = (e) => {
    clearTimeout(hint);
    const a = e.target.closest && e.target.closest('a[href]'), url = mine(a);
    if (!url) return;
    hint = setTimeout(() => {
      if (!(home && url.pathname === house.pathname)) load(url).catch(() => {});
      const by = fit(a);
      if (!goal && a.isConnected && !(by && by.aim(a))) cloud.aim(height(shown.url), height(url));
    }, e.type === 'pointerover' ? 70 : 0);
  };
  addEventListener('keydown', () => { typed = true; }, true);
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !(history.state || {}).up || document.querySelector('dialog[open],header details[open]') || e.target.closest('input,select,textarea')) return;
    history.back();
  });
  addEventListener('pointerdown', () => { typed = false; }, true);
  document.addEventListener('pointerdown', soon, { passive: true });
  if (!(navigator.connection || {}).saveData) for (const t of ['pointerover', 'focusin']) document.addEventListener(t, soon, { passive: true });
  addEventListener('popstate', (e) => {
    const url = new URL(location.href), { leaf, y = 0 } = history.state || {}, spot = spots.get(leaf), same = spot && spot.page ? spot.page === shown : url.pathname === shown.url.pathname;
    if (same) {
      if (goal) {
        e.stopImmediatePropagation();
        goal = null;
        stir();
        base.remove();
        if (guide()) guide().turn(shown.signs.place);
        way.undo().then(rest);
      } else if (leaf) setTimeout(() => scrollTo({ top: y, behavior: 'instant' }));
      return;
    }
    e.stopImmediatePropagation();
    if (height(url) === undefined) return location.reload();
    if (!goal) hold();
    const kept = spot && spot.page && !spot.page.fresh ? spot.page : url.pathname === house.pathname && home ? home : parked.find((p) => address(p.url) === address(url));
    const led = kept && spot && spot.link && fit(spot.link), fold = led && led.mate(kept, spot, shown.url), card = fold ? null : lying(url);
    const hand = fold || (spot && spot.link);
    go({ url, y, link: hand && !hand.closest('[aria-hidden="true"]') && hand, page: kept, cut: e.hasUAVisualTransition || plain.matches, fold, card, by: fold ? led : fit(card) });
  }, true);
  addEventListener('scroll', () => { clearTimeout(later); later = setTimeout(keep, 250); }, { passive: true });
  addEventListener('hashchange', keep);
  addEventListener('pagehide', () => { keep(); history.scrollRestoration = 'auto'; });
  addEventListener('pageshow', () => { history.scrollRestoration = 'manual'; });
  document.addEventListener('glass', () => {
    hang();
    if (way.state !== 'off') guide().veil(way.quads);
  });

  crier.className = 'sr-only';
  crier.tabIndex = -1;
  crier.dataset.stay = '';
  body.prepend(crier);
  for (const el of head.querySelectorAll(SHEETS)) if (el.href) sheets.set(el.href, el);
  shown = { url: new URL(location.href), signs: signs(bar, window.altioraMenus.home), sheets: [...head.querySelectorAll(SHEETS)], leaf: window.leaf || new AbortController(), fresh: FRESH.test(own(location)), film: document.querySelector('.film .stage') && window.altioraStage };
  if (shown.film) home = shown;
  history.scrollRestoration = 'manual';
  keep();
  spots.set(key(), { page: shown });
  cloud.prepare();
  document.fonts.ready.then(keepLetters);
  return { cloud, ways, get way() { return way; }, get shown() { return shown; }, get goal() { return goal; }, get moving() { return moving; } };
}

{
  const { state } = history;
  if (window.AbortController && Element.prototype.animate && document.timeline && !(state && state.lost)) window.altioraPassage = createPassage(document.querySelector('.bar'), {"":0,"#health":2,"#knowledge":4800,"#opportunity":400000,"cookies/":40,"terms/":50,"privacy/":60,"accessibility/":80,"corrections/":100,"contact/":150,"about/":260,"start/":640,"help/":900,"volunteer/":1200,"learn/":1500,"learn/*":1550,"programmes/":1800,"programmes/*":2600,"opportunities/":4200,"opportunities/*":5400,"team/":7200});
}
})();
