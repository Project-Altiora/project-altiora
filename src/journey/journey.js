const root = document.documentElement;
const all = (q, from = document) => [...from.querySelectorAll(q)];
const NAMES = ['hero', 'health', 'knowledge', 'opportunity'];
const LAST = 3, LETTER = 4, PACE = 1000, UPRIGHT = 1.2, ROOM = { upright: .92, bar: 8 }, SWIPE = .62, SLOP = 6, NOTCH = .5, ALOFT = 2.9, AHEAD = .1, TRAIL = .055, RUN = 9, NUDGE = .18;
const CLEAR = [[.1, .36], [.08, .3], [.06, .22], [.03, .18]], GONE = [[.2, .07], [.16, .05]];
const REEL = { stiff: 8.6, kick: 2.4, most: 4.6, near: .0012 }, SHEET = { stiff: 9, kick: 2.6, most: 12, near: .0006 };
const KEYS = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1, Home: 0, End: LETTER };
const flow = track([0, 0], [0.25, 0.3762], [0.5, 0.5905], [0.75, 0.7857], [1, 1], [1.1, 1.08], [1.2, 1.155], [1.3, 1.24], [1.4, 1.33], [1.5, 1.425], [1.6, 1.525], [1.7, 1.635], [1.8, 1.76], [1.9, 1.89], [2, 2], [2.1, 2.1292], [2.2, 2.2032], [2.3, 2.27], [2.4, 2.39], [2.5, 2.545], [2.6, 2.665], [2.7, 2.79], [2.8, 2.91], [2.9, 2.97], [3, 3]);
const stage = document.querySelector('.stage'), canvas = document.querySelector('.picture'), bar = document.querySelector('.bar'), page = document.querySelector('.page'), foot = document.querySelector('.foot');
const scenes = NAMES.map((n) => document.querySelector('.scene.' + n));
const glass = createGlass();

function here(name) {
  for (const a of all('.nav a,.menu-box a')) {
    const on = a.dataset.scene === name || a.dataset.page === name || (name === 'other' && a.matches('.home'));
    a.classList.toggle('here', on);
    if (a.dataset.scene) on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }
}

let part = '', scene = 0, noted;
function note() {
  const name = part || NAMES[scene];
  if (name !== noted) here(noted = name);
}
function watchParts() {
  const seen = new Set();
  const eye = new IntersectionObserver((list) => {
    for (const e of list) seen[e.isIntersecting ? 'add' : 'delete'](e.target);
    const last = [...seen].pop();
    part = last ? last.dataset.part || 'other' : '';
    note();
  }, { rootMargin: '-45% 0px -54% 0px' });
  all('.page section,.dusk,.foot').forEach((s) => eye.observe(s));
}

const calmer = matchMedia('(prefers-reduced-motion: reduce)');

function stills() {
  const eye = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) scene = scenes.indexOf(e.target);
    note();
  }, { rootMargin: '-45% 0px -54% 0px' });
  scenes.forEach((s) => eye.observe(s));
  return () => eye.disconnect();
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-scene="hero"]');
  if (!a || root.classList.contains('film') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  scrollTo(0, 0);
});

function play() {
  const reel = createMover(REEL), sheet = createMover(SHEET), ears = createGestures({ pace: PACE }), flight = createFlight();
  let film, loader, pose, V = 1, W = 1, S = 1, words = [];
  let drawn = -1, frame = 0, last = 0, dead = false, gone = false, asked = false, resting = null;
  let wanted = false, eager = false, armed = false, live = false, posed = Math.max(0, NAMES.indexOf(root.dataset.scene));
  let below = false, kept = 0, parked = 0, guarded = false, free = false, verdict = '', stirred = -1e4, stepped = -1e4, was = scrollY, way = 1;
  let finger = null, grip = null, lost = 0, quality = 1, slow = 0, sharp = true, painted = '';
  let trip = null, came = 0, unit = 1;
  const low = matchMedia('(max-height:500px) and (max-width:1000px)');

  function over(s, share) {
    const words = s.querySelector('.words'), next = s.querySelector('.onward'), bar = glass.over();
    return words.offsetTop + words.offsetHeight - (next ? next.offsetTop : bar ? s.offsetHeight - bar - ROOM.bar : share * s.offsetHeight);
  }
  const tight = () => calmer.matches || low.matches || scenes.some((s) => over(s, stage.offsetWidth < UPRIGHT * stage.offsetHeight ? ROOM.upright : 1) > 0);
  const zoomed = () => !!self.visualViewport && visualViewport.scale > 1.02;
  const scrolls = (e) => {
    const box = e.target.closest && e.target.closest('.menu-box');
    return !!box && box.scrollHeight > box.clientHeight + 1;
  };
  const covers = ([, a, b], p) => a <= p && (p < b || b === 3);
  const has = (p) => SHOTS.some((s) => covers(s, p) && loader.ready.has(s));
  const showable = (p) => [p, p - 1e-4].find(has);
  const spot = () => flow(reel.at);
  const at = () => (sheet.goal ? LETTER : reel.goal);
  const sliding = () => sheet.goal || sheet.at > 0;
  const base = () => (sliding() ? kept : Math.round(reel.goal * NOTCH * V));
  const lowered = () => (grip ? (LAST * NOTCH + 1) * V : sliding() ? (1 - sheet.at) * V : base() + 2 * V);
  const edge = () => (below ? -scrollY : grip ? lowered() - scrollY : sheet.at > 0 ? (1 - sheet.at) * V : V);

  function measure() {
    V = stage.offsetHeight;
    W = stage.offsetWidth;
    S = scenes[0].offsetHeight;
    glass.measure();
    unit = 1080 / S;
    const top = scenes[0].getBoundingClientRect().top, deck = glass.over(), clear = {}, blocks = {};
    NAMES.forEach((n, i) => {
      const box = scenes[i].querySelector('.words');
      clear[n] = (box.offsetTop + box.offsetHeight) * unit;
      blocks[n] = all('.words>:not(.ways),.ways>*', scenes[i]).map((e) => e.getBoundingClientRect()).map((b) => [b.left, b.top - top, b.right, b.bottom - top].map((v) => v * unit));
    });
    pose = direct(W * unit, clear, deck && { floor: 1080 - deck * unit, blocks });
    if (trip && trip.land) flight.end();
    trip = null;
    flight.measure(page.getBoundingClientRect().top, W, S, deck ? 0 : bar.getBoundingClientRect().bottom, deck, pose(LAST).uGlobe[2] / unit);
    painted = '';
  }

  function size() {
    const ratio = Math.min(devicePixelRatio || 1, W < V ? 2 : 1350 / V, 2) * (sharp ? 1 : quality);
    const w = Math.round(W * ratio), h = Math.round(V * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function reach(p) {
    if (!film) return posed;
    const q = drawn < 0 ? posed : drawn;
    if (p > q) {
      for (const s of SHOTS) if (s[2] > q && s[1] < p && !loader.ready.has(s)) return Math.max(q, s[1] - 1e-4);
    } else {
      for (const s of [...SHOTS].reverse()) if (s[1] < q && s[2] > p && !loader.ready.has(s)) return Math.min(q, s[2]);
    }
    const to = showable(p);
    return to === undefined ? q : to;
  }

  function lettering(dt) {
    let busy = false;
    NAMES.forEach((n, i) => {
      const away = Math.abs(reel.at - i) + sheet.at, coming = finger && finger.held || (i === reel.goal && !sheet.goal), leg = sheet.at > 0 ? LAST : Math.min(LAST - 1, Math.floor(reel.at)), [far, long] = GONE[+(sheet.at > 0)];
      const from = words[i], clear = 1 - (coming ? ramp(away, ...CLEAR[leg]) : ramp(away, 0, far));
      const to = Math.round((coming || from === undefined ? clear : Math.min(from, clear)) * 250) / 250;
      const o = from === undefined ? to : clamp(to, from - dt / long, from + dt / .09);
      if (o !== to) busy = true;
      if (o === from) return;
      words[i] = o;
      for (const el of all('.words,.onward', scenes[i])) el.style.opacity = o;
      scenes[i].classList.toggle('on', o > .5);
    });
    return busy;
  }

  function park(y) {
    parked = y;
    if (Math.abs(scrollY - y) > .5) scrollTo(0, y);
  }

  function lay() {
    if (!below && !grip && !sheet.goal) park(base());
    const down = below ? '' : `0 ${lowered()}px`, over = below || grip ? 0 : sheet.goal ? scrollY : kept;
    if (page.style.translate !== down) page.style.translate = foot.style.translate = down;
    for (const e of [page, foot]) {
      const cut = over > e.offsetTop ? `inset(${over - e.offsetTop}px 0 0)` : '';
      if (e.style.clipPath !== cut) e.style.clipPath = cut;
    }
  }

  function paint(p, left = edge()) {
    if (!live || left <= 0) return false;
    size();
    const away = trip && trip.land ? sheet.at : 0, lens = glass.lens(), key = [p.toFixed(5), away.toFixed(5), canvas.width, canvas.height, ...Object.values(lens || {}).map((v) => v.toFixed(2))].join();
    if (key !== painted || film.queue.length) {
      const now = pose(p, away, away && trip.land);
      painted = key;
      film.draw(now, { width: W, height: V, seen: S }, lens);
      drawn = p;
      if (away) flight.fly({ x: now.uGlobe[0] / unit, y: now.uGlobe[1] / unit, r: now.uGlobe[2] / unit, share: now.share || 0, light: now.light || 0 });
    }
    return film.queue.length > 0;
  }

  function voyage() {
    const on = sheet.at > 0 && sheet.at < 1;
    if (trip && trip.land && !(on && live)) {
      flight.end(!on && sheet.at);
      trip.land = null;
    }
    if (!on) {
      trip = null;
      came = sheet.at;
    } else if (!trip) {
      const land = flight.begin(live && reel.at > ALOFT && !late(LAST), !came, kept);
      trip = { land: land && land.map((v) => v * unit) };
    }
  }

  function keep(on) {
    history.scrollRestoration = on ? 'auto' : 'manual';
    if (!!(history.state || {}).below !== on) history.replaceState({ ...history.state, below: on }, '');
  }

  function land() {
    below = true;
    kept = 0;
    reel.set(LAST);
    root.classList.add('below');
    stepped = performance.now();
    ears.rest(stepped);
    keep(true);
  }

  function lift() {
    kept = scrollY;
    keep(false);
    if (!below) return;
    below = false;
    root.classList.remove('below');
  }

  function step(now) {
    const gap = Math.max(0, now - last), dt = Math.min(gap, 100) / 1000, from = reel.at + sheet.at;
    last = now;
    const held = !!grip || !!(finger && finger.held);
    let busy = held;
    if (finger && finger.rail) trail(finger, dt);
    if (!grip) {
      if (!reel.still && !(finger && finger.held === 'reel') && reel.step(dt)) busy = true;
      if (!sheet.still && !(finger && finger.held === 'sheet') && sheet.step(dt)) busy = true;
    }
    if (sheet.at === 1 && sheet.goal === 1 && !below && !grip) land();
    if (!sheet.at && !sheet.goal) kept = 0;
    lay();
    if (film && reel.goal === LAST && film.has('earth0')) flight.prepare();
    voyage();
    if (below) flight.look(scrollY, live);
    if (!live) reveal();
    const p = spot(), moving = Math.abs(reel.at + sheet.at - from) > 4e-4;
    if ((!live || late(p)) && root.dataset.scene !== NAMES[reel.goal] && Math.abs(reel.at - reel.goal) < .5) veil(reel.goal);
    if (moving && sharp && quality < 1) sharp = false;
    if (moving && gap < 400) {
      slow = mix(slow, gap, .14);
      if (slow > 21 && quality > .5) {
        quality = Math.max(.5, quality * .82);
        sharp = false;
        slow = 15;
      }
    }
    if (lettering(dt)) busy = true;
    const left = edge(), shown = reach(p);
    const ahead = reach(p + reel.speed * AHEAD), { sky, sea } = self.dawn || {}, dark = +(sky || ahead > NIGHTFALL), night = sky || p > NIGHTFALL;
    if (night !== (root.dataset.top === 'dark')) night ? (root.dataset.top = 'dark') : delete root.dataset.top;
    const shining = glass.run(now, dt * 1000, { page: left, y: below ? scrollY : 300 * from, dark, held, deep: +(sea || ahead > DEEP || (held && p > ROCK[0] && p < ROCK[1])), lens: live && !root.dataset.scene, place: reel.at + sheet.at, wide: at() !== LETTER });
    if (!sharp && !busy && !(live && left > 0 && film.queue.length)) {
      sharp = true;
      painted = '';
    }
    if (paint(shown, left)) busy = true;
    if (reel.goal !== scene) {
      scene = reel.goal;
      note();
    }
    guard();
    if (busy || !sharp) {
      frame = requestAnimationFrame(step);
      return;
    }
    address();
    frame = shining ? requestAnimationFrame(step) : 0;
    if (loader) loader.look();
  }
  const late = (p) => Math.abs(reach(p) - p) > .04;

  function wake() {
    if (frame || dead) return;
    last = performance.now() - 16;
    frame = requestAnimationFrame(step);
  }

  function address() {
    if (at() === LETTER) return;
    const want = reel.goal ? '#' + NAMES[reel.goal] : '';
    if (location.hash !== want) history.replaceState(history.state, '', want || location.pathname + location.search);
  }

  function go(to, record) {
    if (record) history.pushState(null, '', to ? '#' + NAMES[to] : location.pathname + location.search);
    if (to === LETTER) {
      if (!sheet.goal) park(sheet.at > 0 ? kept : 0);
      keep(true);
      free = false;
      if (LAST - reel.at <= 1) reel.send(LAST);
      sheet.send(1);
    } else {
      if (sheet.goal) {
        const covered = below;
        lift();
        if (covered && to !== reel.at) switchTo(to);
      }
      reel.send(to);
      sheet.send(0);
    }
    stepped = performance.now();
    approach();
    guard();
    wake();
  }

  function switchTo(to) {
    reel.set(to);
    drawn = -1;
    if (live && showable(flow(to)) !== undefined) drawn = flow(to);
    else veil(to);
  }

  function move(by) {
    const to = clamp(at() + by, 0, LETTER);
    if (to !== at()) go(to);
  }

  function veil(i) {
    const image = scenes[i].querySelector('.still img');
    posed = i;
    drawn = -1;
    live = false;
    root.dataset.scene = NAMES[i];
    root.dataset.lost = '';
    canvas.classList.remove('shown');
    image.fetchPriority = 'high';
    image.loading = 'eager';
    if (!image.complete) {
      image.classList.add('coming');
      image.decode().catch(() => {}).then(() => image.classList.remove('coming'));
    }
    if (loader) loader.look();
  }

  function guard() {
    const on = !dead && (!below || scrollY <= 1);
    if (on === guarded) return;
    guarded = on;
    const listen = on ? addEventListener : removeEventListener;
    listen('wheel', turn, { passive: false });
    listen('touchmove', drag, { passive: false });
  }

  const ours = (e) => !(e.ctrlKey || e.metaKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || zoomed() || scrolls(e));
  function hear(e) {
    stirred = performance.now();
    verdict = !dead && ours(e) ? ears.hear(e.timeStamp, e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode ? V : 1)) : '';
  }

  function turn(e) {
    if (!ours(e)) return;
    if (at() === LETTER && e.deltaY > 0) {
      if (verdict || ears.open) free = true;
      if (free) return;
    }
    if (e.cancelable) e.preventDefault();
    if (verdict) move(ears.way);
  }

  function pull(f) {
    const by = f.by - f.from, sheets = f.base === LETTER || (f.base === LAST && f.start + by / (SWIPE * V) > LAST);
    let y = f.start + by / (sheets ? V : SWIPE * V);
    y = clamp(y, Math.max(0, f.base - 1), Math.min(LETTER, f.base + 1));
    f.held = y > LAST || f.base === LETTER ? 'sheet' : 'reel';
    if (f.held === 'sheet') sheet.at = y - LAST;
    else {
      reel.at = y;
      if (f.base === LAST) sheet.at = 0;
    }
    f.y = y;
  }

  function slide(y, dir) {
    if (dead) return;
    if (!finger || !finger.rail) {
      finger = { rail: true, held: 'reel', base: at(), start: reel.at + sheet.at };
      if (sheet.goal) lift();
      sheet.goal = 0;
      reel.speed = sheet.speed = 0;
      approach();
    }
    const f = finger;
    f.to = y;
    if (dir !== undefined) {
      const { base } = f, to = dir > 0 ? Math.ceil(y - NUDGE) : dir < 0 ? Math.floor(y + NUDGE) : Math.round(y);
      finger = null;
      go(clamp(to === base && Math.abs(y - base) > .02 ? base + Math.sign(dir) * (dir * (y - base) > 0) : to, 0, LETTER));
    }
    wake();
  }

  function trail(f, dt) {
    const from = reel.at + sheet.at, by = (f.to - from) * (1 - Math.exp(-dt / TRAIL)), y = Math.abs(f.to - from) < .002 ? f.to : from + clamp(by, -RUN * dt, RUN * dt);
    f.held = y > LAST ? 'sheet' : 'reel';
    reel.at = Math.min(y, LAST);
    sheet.at = Math.max(0, y - LAST);
    reel.goal = Math.min(LAST, Math.round(f.to));
  }

  function drag(e) {
    const f = finger;
    if (!f || f.rail) return;
    if (e.touches.length > 1) return drop();
    const { clientX, clientY } = e.touches[0], by = f.y0 - clientY, side = Math.abs(f.x0 - clientX);
    if (f.ours === undefined) {
      if (!by && !side) return;
      f.ours = e.cancelable && Math.abs(by) >= side && (below ? by < 0 : !(by > 0 && sheet.goal));
    }
    if (!f.ours) return;
    if (e.cancelable) e.preventDefault();
    f.by = by;
    f.trail = [...f.trail.filter(([t]) => t > e.timeStamp - 90), [e.timeStamp, by]];
    if (!f.held) {
      if (Math.abs(by) < SLOP) return;
      Object.assign(f, { base: at(), from: Math.sign(by) * SLOP, start: reel.at + sheet.at });
      if (sheet.goal) lift();
      sheet.goal = 0;
      reel.speed = sheet.speed = 0;
      approach();
    }
    pull(f);
    wake();
  }

  function drop() {
    const f = finger;
    finger = null;
    if (!f || !f.held) return;
    const [t0, y0] = f.trail[0], [t1, y1] = f.trail[f.trail.length - 1], speed = t1 > t0 ? (y1 - y0) / (t1 - t0) : 0;
    const travel = Math.sign(f.y - f.start), dir = Math.abs(speed) > .08 ? Math.sign(speed) : travel, mover = f.held === 'sheet' ? sheet : reel;
    mover.speed = speed * 1000 / (mover === sheet ? V : SWIPE * V);
    go(clamp(f.base + (dir === travel ? dir : 0), 0, LETTER));
  }

  function enter(y, from = clamp(1 + y / V, 1e-3)) {
    if (!sliding()) sheet.at = from;
    kept = Math.max(0, y);
    go(LETTER);
  }

  function stray() {
    const by = scrollY - parked, now = performance.now(), heard = now - stirred < 300;
    if (by > V + 1 && !heard) return enter(sliding() ? scrollY : scrollY - lowered());
    park(parked);
    if (!heard && ears.hear(now, by)) move(Math.sign(by));
  }

  function scrub() {
    const y = scrollY, x = y / V / NOTCH;
    if (y === grip.y) return;
    way = Math.sign(y - grip.y);
    grip.y = y;
    grip.moved = true;
    reel.at = clamp(x, 0, LAST);
    reel.goal = Math.round(reel.at);
    sheet.at = clamp(y / V - LAST * NOTCH);
  }

  function release() {
    const { moved } = grip, down = scrollY - lowered(), from = reel.at + sheet.at;
    grip = null;
    if (moved) {
      reel.goal = reel.at;
      kept = Math.max(0, down);
      go(clamp(way > 0 ? Math.floor(from + 1e-6) + 1 : Math.ceil(from - 1e-6) - 1, 0, LETTER));
    }
    wake();
  }

  addEventListener('scroll', () => {
    if (dead) return;
    const y = scrollY;
    if (below) {
      if (y <= 1 && was > 1) {
        stepped = performance.now();
        ears.rest(stepped);
      }
      guard();
    } else if (grip) scrub();
    else if (!sheet.goal && Math.abs(y - parked) > 1) stray();
    was = y;
    if (below || grip) wake();
  }, { passive: true });
  addEventListener('wheel', hear, { passive: true });
  addEventListener('touchstart', (e) => {
    stirred = performance.now();
    if (dead) return;
    if (finger && finger.rail) return;
    if (finger) drop();
    if (e.touches.length > 1 || zoomed() || scrolls(e) || (e.target.closest && e.target.closest('.menu'))) return;
    finger = { x0: e.touches[0].clientX, y0: e.touches[0].clientY, trail: [[e.timeStamp, 0]] };
  }, { passive: true });
  addEventListener('touchmove', () => (stirred = performance.now()), { passive: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, (e) => {
    stirred = performance.now();
    if (dead || !finger || finger.rail) return;
    finger.trail = finger.trail.filter(([t]) => t > e.timeStamp - 110);
    if (!finger.trail.length) finger.trail = [[e.timeStamp, finger.by]];
    drop();
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (dead || !(e.key in KEYS) || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || zoomed()) return;
    if (e.key === ' ' ? e.target.closest('summary,button') : e.shiftKey) return;
    if (e.key === 'End') {
      if (at() === LETTER) return;
      e.preventDefault();
      return enter(foot.offsetTop + foot.offsetHeight - innerHeight, 1e-3);
    }
    const by = e.shiftKey ? -1 : KEYS[e.key];
    const early = e.repeat && performance.now() - stepped < PACE;
    if (by && at() === LETTER && (by > 0 ? !early : below && scrollY > 1)) return;
    e.preventDefault();
    if (early) return;
    by ? move(by) : go(0);
  });
  addEventListener('pointerdown', (e) => {
    if (!dead && !below && e.target === root && !sheet.at) grip = { y: scrollY, moved: false };
  });
  for (const n of ['pointerup', 'pointercancel', 'pointermove', 'blur']) addEventListener(n, (e) => {
    if (grip && !(n === 'pointermove' && e.buttons)) release();
  }, { passive: true });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-scene]');
    if (!a || dead || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(NAMES.indexOf(a.dataset.scene), true);
  });
  document.addEventListener('focusin', (e) => {
    if (dead || !e.target.matches(':focus-visible')) return;
    const s = e.target.closest('.scene');
    if (s) {
      if (at() !== scenes.indexOf(s)) go(scenes.indexOf(s));
    } else if (!below && e.target.closest('.page,.foot')) {
      settle();
      e.target.scrollIntoView({ block: 'nearest' });
    }
  });

  function settle(y = Math.max(0, sliding() ? scrollY : scrollY - lowered())) {
    grip = finger = null;
    sheet.set(1);
    if (!below) land();
    lay();
    scrollTo(0, y);
    flight.look(y, live, true);
    guard();
    wake();
  }

  const hash = () => Math.max(0, NAMES.indexOf(location.hash.replace(/^#\/?/, '')));
  for (const n of ['popstate', 'hashchange']) addEventListener(n, () => {
    if (dead) return;
    if ((history.state || {}).below) {
      if (!below) settle(scrollY);
    } else if (at() !== hash()) go(hash());
  });
  addEventListener('resize', () => {
    if (dead) return again();
    if (tight()) return leave();
    const w = W, v = V, s = S;
    measure();
    if (loader && !narrow()) loader.widen();
    if (W !== w || V !== v || S !== s) wake();
  });

  const refit = () => {
    if (dead) return again();
    if (tight()) return leave();
    measure();
    wake();
  };
  calmer.addEventListener('change', refit);
  const fits = new ResizeObserver(refit);
  [bar, ...scenes.map((s) => s.querySelector('.words'))].forEach((e) => fits.observe(e));

  function leave() {
    if (dead) return;
    const i = reel.goal, top = page.getBoundingClientRect().top;
    dead = true;
    finger = grip = null;
    if (loader) loader.rest(true);
    guard();
    cancelAnimationFrame(frame);
    frame = 0;
    root.classList.remove('film', 'playing', 'below');
    history.scrollRestoration = 'auto';
    for (const k of ['scene', 'lost']) delete root.dataset[k];
    canvas.classList.remove('shown');
    glass.release();
    flight.stop();
    trip = null;
    for (const e of [page, foot]) e.style.translate = e.style.clipPath = '';
    all('.words,.onward').forEach((el) => (el.style.opacity = ''));
    scenes.forEach((s) => s.classList.remove('on'));
    words = [];
    resting = stills();
    if (below) scrollBy(0, page.getBoundingClientRect().top - top);
    else if (i) scenes[i].scrollIntoView();
    else scrollTo(0, 0);
  }

  function again() {
    if (gone) return;
    const i = scene, y = -page.getBoundingClientRect().top, inside = !!part;
    root.classList.add('film', 'playing');
    if (tight()) return root.classList.remove('film', 'playing');
    dead = false;
    resting();
    glass.attach(wake, { slide, send: go });
    measure();
    below = false;
    kept = 0;
    reel.set(i);
    sheet.set(0);
    if (inside) settle(Math.max(0, y));
    else {
      history.scrollRestoration = 'manual';
      lay();
    }
    veil(reel.goal);
    if (loader) {
      if (!narrow()) loader.widen();
      loader.rest(false);
    } else if (asked) open();
    guard();
    wake();
  }

  function giveUp() {
    gone = true;
    leave();
  }

  const narrow = () => W * 1080 / S <= NARROW;
  const poses = ([name, a, b]) => (a === b ? [pose(a)] : [.2, .8].map((t) => pose(mix(a, b, t))).filter((s) => s.scene === name));

  function needed() {
    const p = spot(), aim = reel.goal, way = Math.sign(aim - p) || 1;
    const lacking = (s) => s[3].filter((n) => !film.has(n)).length;
    const lightest = (q) => (showable(q) === undefined ? SHOTS.filter((s) => covers(s, q) || covers(s, q - 1e-4)).sort((a, b) => lacking(a) - lacking(b) || b[1] - a[1]).slice(0, 1) : []);
    if (!eager || at() === LETTER) return lightest(p);
    const away = ([, a, b]) => {
      const d = a > p ? a - p : b < p ? b - p : 0;
      return Math.abs(d) + (d * way < 0 ? (calm() ? .05 : 3) : 0);
    };
    const near = SHOTS.filter((s) => s[2] > Math.min(p, aim - 1) && s[1] < Math.max(p, aim + 1) && !loader.ready.has(s)).sort((a, b) => away(a) - away(b) || a[3].length - b[3].length);
    return [...new Set([...lightest(aim), ...near])];
  }
  const calm = () => reel.still && (sheet.still || !sheet.at) && !finger && !grip;
  function free_([, a, b]) {
    const p = spot(), to = reel.goal;
    return calm() || !live || (b > Math.min(p, to) && a < Math.max(p, to));
  }

  function approach() {
    eager = true;
    if (loader) loader.look();
  }

  async function arm() {
    const made = film, p = showable(spot());
    if (armed || p === undefined) return wake();
    size();
    film.draw(pose(p), { width: W, height: V, seen: S }, glass.lens(true));
    await film.finished();
    if (film !== made) return;
    armed = true;
    wake();
  }

  function reveal() {
    if (!armed || live || !wanted) return;
    const p = showable(spot());
    if (p === undefined) return;
    live = true;
    film.start();
    painted = '';
    if (!below) drawn = p;
    canvas.classList.add('shown');
    setTimeout(() => {
      if (live) delete root.dataset.scene, delete root.dataset.lost;
      wake();
    }, 320);
  }
  function want() {
    wanted = true;
    begin();
    wake();
  }

  function open() {
    if (film || dead) return;
    try {
      film = createFilm(canvas, STARS, PLATES);
    } catch {
      film = null;
    }
    if (!film) return giveUp();
    sharp = true;
    drawn = -1;
    loader = createLoader(film, MEDIA, { narrow: narrow(), needed, free: free_, calm, poses, changed: arm, failed: () => film.gl.isContextLost() || giveUp() });
    loader.look();
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (loader) loader.close();
    film = loader = null;
    live = armed = false;
    posed = reel.goal;
    drawn = -1;
    canvas.classList.remove('shown');
    if (dead) return;
    root.dataset.scene = NAMES[reel.goal];
    root.dataset.lost = '';
    lost = setTimeout(giveUp, 4000);
    wake();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lost);
    open();
  });

  function begun() {
    const first = posed, y = scrollY, started = root.classList.contains('below');
    const place = started ? LETTER : first + y / scenes[first].offsetHeight, past = y - (LETTER - first) * scenes[first].offsetHeight;
    root.classList.add('playing');
    measure();
    reel.set(clamp(Math.round(place), 0, LAST));
    if (started || past >= 0) settle(started ? y : past);
    else {
      history.scrollRestoration = 'manual';
      if (place > LAST + .5) {
        sheet.at = place - LAST;
        go(LETTER);
      }
      lay();
    }
    if (reel.at !== first) {
      posed = reel.at;
      root.dataset.scene = NAMES[posed];
    }
  }
  if (root.classList.contains('film')) {
    glass.attach(wake, { slide, send: go });
    begun();
    guard();
    wake();
  } else {
    dead = true;
    resting = stills();
  }
  document.fonts.ready.then(() => {
    if (!dead) measure();
    wake();
  });
  const begin = () => {
    if (asked) return;
    asked = true;
    open();
  };
  for (const n of ['wheel', 'touchstart', 'keydown', 'pointermove', 'pointerdown', 'scroll', 'focusin']) addEventListener(n, want, { once: true, passive: true });
  for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(n, approach, { once: true, passive: true });
  if (reel.at) wanted = true;
  const loaded = new Promise((go) => (document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true })));
  const firstPaint = new Promise((go) => {
    setTimeout(go, 3000);
    try {
      new PerformanceObserver((list, eye) => {
        eye.disconnect();
        go();
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      if (!PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) requestAnimationFrame(() => setTimeout(go, 100));
    } catch {
      setTimeout(go, 100);
    }
  });
  const lit = new Promise((go) => (self.dawn && !dawn.over ? addEventListener('dawn', () => dawn.over && go()) : go()));
  if (self.dawn) Promise.all([loaded, firstPaint]).then(() => {
    if (!asked && !dead) for (const n of SHOTS[0][3]) foresee(file(MEDIA, n, narrow()));
  });
  Promise.all([loaded, firstPaint, document.fonts.ready, lit]).then(() => (self.requestIdleCallback ? requestIdleCallback(begin, { timeout: 1200 }) : setTimeout(begin, 200)));
}

watchParts();
note();
if ('film' in root.dataset) play();
else {
  stills();
  calmer.addEventListener('change', () => location.reload());
}
