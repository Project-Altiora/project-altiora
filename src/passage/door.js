function createDoor(host, ready = () => {}) {
  const root = document.documentElement, PAPER = { person: '#ffd9c6', wave: '#ffc49c', mountain: '#cfd9fb', earth: '#0b0a2a' }, FACE = { person: '46%', wave: '52%', mountain: '34%', earth: '56%' };
  const prints = new Map(), files = new Map(), layer = document.createElement('div'), crest = host.querySelector('.brand');
  const put = (parent, name) => { const el = document.createElement('div'); el.className = name; parent.append(el); return el; };
  const mix = (a, b, t) => a + (b - a) * t, soft = (u) => u * u * (3 - 2 * u), part = (x) => Math.min(1, Math.max(0, x));
  const clock = () => Math.max(document.timeline.currentTime || 0, performance.now() - 17), slim = matchMedia('(max-width: 1020px), (max-height: 500px)');
  let state = 'off', W = 0, H = 0, rtl = false, look = '', card = null, goal = null, leg = null, runs = [], art = null, print = null, gone = null, bare = false, turn = 0;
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

  const along = (now) => { const u = part((now - leg.t0) / 1000 / leg.D), w = 1 - u; return w * w * (1 + 2 * u) * leg.p0 + u * w * w * leg.D * leg.v0 + u * u * (3 - 2 * u) * leg.p1; };
  const pace = (now) => (along(now + 1) - along(now - 1)) * 500;
  function aimed(now) {
    if (!goal.next) return goal.now;
    const k = soft(part((now - goal.t0) / (goal.t1 - goal.t0))), out = {};
    for (const n in goal.now) out[n] = mix(goal.now[n], goal.next[n], k);
    return out;
  }
  function shape(now) {
    const e = along(now), to = aimed(now), c = card, l = mix(c.l, 0, e), t = mix(c.t, 0, e), r = mix(c.r, W, e), b = mix(c.b, H, e), w = mix(c.w, to.w, e), h = mix(c.h, to.h, e);
    const x = rtl ? r - w - mix(c.r - c.x - c.w, W - to.x - to.w, e) : l + mix(c.x - c.l, to.x, e), y = t + mix(c.y - c.t, to.y, e);
    const side = rtl ? x + mix(c.l - c.x, to.side - to.x, e) : x + w - mix(c.x + c.w - c.r, to.x + to.w - to.side, e), foot = y + h - mix(c.y + c.h - c.b, to.y + to.h - to.foot, e);
    return { e, l, t, r, b, w, h, x, y, side, foot };
  }
  const snap = (v) => Math.round(v * devicePixelRatio) / devicePixelRatio;
  const move = (x, y) => `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
  function stand(s) {
    const kx = rtl ? s.side : s.side - W, ky = s.foot - 2 * H, bx = s.r - W, by = s.b - H;
    return [move(s.l, s.t), move(bx - s.l, by - s.t), move(kx - bx, ky - by), `${move(s.x - kx, s.y - ky)} scale(${(s.w / print.w).toFixed(5)},${(s.h / print.h).toFixed(5)})`, `${move(0, s.t - ky)} scaleX(${soft(part((s.e - .2) / .8)).toFixed(4)})`];
  }
  function play(p1, D, p0 = along(clock()), v0 = pace(clock())) {
    const now = clock(), old = runs, steps = Math.max(2, Math.ceil(D * 60)), all = [], mine = leg = { t0: now, D, p0, v0, p1 };
    for (let i = 0; i <= steps; i++) all.push(stand(shape(now + D * 1000 * i / steps)));
    runs = [outer, inner, plate, print.canvas, edge].map((el, i) => {
      const a = el.animate({ transform: all.map((s) => s[i]) }, { duration: D * 1000, fill: 'both' });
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
  const after = (ms, ours) => new Promise((done) => setTimeout(() => done(ours()), ms));
  const fade = (el, from, to, ms) => el.animate({ opacity: [from, to] }, { duration: ms, easing: 'ease-out', fill: 'both' });
  function dress({ src, name }) {
    look = name;
    layer.style.setProperty('--head', PAPER[name]);
    for (const el of [outer, inner, paper]) Object.assign(el.style, { width: W + 'px', height: H + 'px' });
    Object.assign(plate.style, { width: W + 'px', height: 2 * H + 'px' });
    Object.assign(edge.style, { width: hall.getBoundingClientRect().width * .206 + 'px', display: hall.offsetWidth === W || name === 'earth' ? 'none' : '' });
    if (!grounds[name]) {
      const c = grounds[name] = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = 2;
      g.fillStyle = PAPER[name];
      g.fillRect(0, 0, 2, 2);
    }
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
    return gone = play(1, .62, 0, 1.9)(.99).then((ours) => { if (ours) held(); return ours; });
  }
  function shut(y) {
    const own = document.querySelector('.prog-hero .art'), img = own.querySelector('img'), seen = { src: img.src, name: /print-(\w+)/.exec(img.src)[1] };
    off();
    measure(seen.name);
    goal = { now: place(own, img) };
    card = { l: 0, t: 0, r: W, b: H, ...goal.now };
    leg = { t0: 0, D: 1, p0: 1, v0: 0, p1: 1 };
    const mine = dress(seen), on = fade(layer, 0, 1, 150), all = stand(shape(clock()));
    [outer, inner, plate, print.canvas, edge].forEach((el, i) => { el.style.transform = all[i]; });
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
      return play(0, .62, 1, -1)(0).then((all) => (all && ours() ? melt(150) : false));
    }
    const own = document.querySelector(`.prog-hero.${look} .art`), img = own && own.querySelector('img');
    if (!img || scrollY > 1) return melt(240);
    const real = place(own, img), now = clock(), left = Math.max(0, leg.D * 1000 - now + leg.t0), moved = Math.max(...Object.keys(real).map((n) => Math.abs(real[n] - goal.now[n]))), end = moved > .4 ? Math.max(left, 200) : left;
    art = own;
    bare = true;
    art.style.visibility = 'hidden';
    fade(paper, 1, 0, 230);
    if (slim.matches && y > 60) fade(crest, 0, 1, 230);
    if (moved > .4) {
      goal = { now: goal.now, next: real, t0: now, t1: now + end };
      play(1, end / 1000);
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
    return leg.t0 ? play(0, .5 * Math.max(.45, along(clock())))(0).then((all) => (all && mine === turn ? melt(130) : false)) : melt(150);
  }
  function off() {
    if (state === 'off') return;
    state = 'off';
    turn++;
    for (const a of [...layer.getAnimations({ subtree: true }), ...crest.getAnimations()]) a.cancel();
    runs = [];
    leg = null;
    words.replaceChildren();
    if (art) art.style.visibility = '';
    art = null;
    bare = false;
    layer.classList.remove('full');
    layer.style.visibility = '';
  }
  function quads() {
    const list = [];
    if (!leg) return list;
    const s = shape(clock()), cut = (image, l, t, r, b, from) => { if (r > l && b > t) list.push({ image, x: l, y: t, w: r - l, h: b - t, from }); };
    if (!bare) cut(grounds[look], s.l, s.t, s.r, s.b);
    if (print.done) {
      const l = Math.max(s.l, s.x, rtl ? s.side : s.l), t = Math.max(s.t, s.y), r = Math.min(s.r, s.x + s.w, rtl ? s.r : s.side), b = Math.min(s.b, s.foot, s.y + s.h);
      cut(print.small, l, t, r, b, [(l - s.x) / s.w, (t - s.y) / s.h, (r - l) / s.w, (b - t) / s.h]);
    }
    list.full = state === 'over';
    return list;
  }
  addEventListener('resize', () => { if (state === 'out') off(); });
  return { opens, aim, cover, shut, open, undo, quads, get state() { return state; }, get images() { return [grounds[look], print && print.done && print.small].filter(Boolean); } };
}
