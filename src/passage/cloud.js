function createCloud(host, ready = () => {}) {
  const layer = document.createElement('div'), sheet = document.createElement('div'), bank = document.createElement('canvas'), root = document.documentElement;
  const curve = (p0, v0, p1, v1, D) => (u) => { const w = 1 - u; return w * w * (1 + 2 * u) * p0 + u * w * w * D * v0 + u * u * (3 - 2 * u) * p1 - u * u * w * D * v1; };
  const clock = () => Math.max(document.timeline.currentTime || 0, performance.now() - 17);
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
