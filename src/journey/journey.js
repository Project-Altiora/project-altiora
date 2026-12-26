const root = document.documentElement;
const all = (q, from = document) => [...from.querySelectorAll(q)];
const NAMES = ['hero', 'health', 'knowledge', 'opportunity'];
const REST = [0, 1.35, 3.35, 6], COVER = 6.25, END = COVER + 1, STOPS = [...REST, END], HOLD = .2, FADE = .16;
const AHEAD = { legs: [1.15, 1.75, 2.2], haste: [1, .72, .62] }, BACK = { legs: [.8, 1, 1.2], haste: [1, .66, .56] };
const PAUSE = 600, DWELL = 800, LATE = 450, BLANK = 3000, UPRIGHT = 1.2, ROOM = .92;
const KEYS = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1, Home: 0 };
const place = track(
  [0, 0], [HOLD, .03],
  [0.358, 0.2014], [0.517, 0.4055], [0.675, 0.5846], [0.833, 0.7525], [0.992, 0.8785],
  [REST[1] - HOLD, .97], [REST[1], 1], [REST[1] + HOLD, 1.025],
  [1.71, 1.0918], [1.87, 1.1717], [2.03, 1.3186], [2.19, 1.473], [2.35, 1.5944], [2.51, 1.7327], [2.67, 1.8081], [2.83, 1.8744], [2.99, 1.9306],
  [REST[2] - HOLD, 1.975], [REST[2], 2], [REST[2] + HOLD, 2.02],
  [3.691, 2.0742], [3.831, 2.1192], [3.972, 2.1689], [4.112, 2.2176], [4.253, 2.2611], [4.394, 2.3155], [4.534, 2.4378], [4.675, 2.553], [4.816, 2.633], [4.956, 2.6969], [5.097, 2.7558], [5.237, 2.8146], [5.378, 2.8649], [5.519, 2.913], [5.659, 2.9526],
  [REST[3] - HOLD, 2.985], [REST[3], 3], [COVER, 3]);
const flow = track([0, 0], [0.25, 0.3762], [0.5, 0.5905], [0.75, 0.7857], [1, 1], [1.1, 1.1244], [1.2, 1.221], [1.3, 1.3747], [1.4, 1.494], [1.5, 1.6], [1.6, 1.7241], [1.7, 1.7935], [1.8, 1.8519], [1.9, 1.9137], [2, 2], [2.1, 2.1292], [2.2, 2.2032], [2.3, 2.2672], [2.4, 2.3799], [2.5, 2.5558], [2.6, 2.6658], [2.7, 2.7515], [2.8, 2.8342], [2.9, 2.9067], [3, 3]);
const stage = document.querySelector('.stage'), canvas = document.querySelector('.picture'), bar = document.querySelector('.bar'), page = document.querySelector('.page');
const scenes = NAMES.map((n) => document.querySelector('.scene.' + n));
const glass = createGlass();

function here(name) {
  for (const a of all('.nav a,.menu-box a')) {
    const on = a.dataset.scene === name || a.dataset.page === name;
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
  all('.page section').forEach((s) => eye.observe(s));
}

matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());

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
  let film, loader, pose, top = 0, V = 1, W = 1, words = [];
  let shown = 0, stop = 0, drive = null, drawn = -1, frame = 0, last = 0, dead = false, gone = false, asked = false, resting = null;
  let wanted = false, eager = false, steady = false, armed = false, live = false, posed = { hero: 0, health: 1, knowledge: 2, opportunity: 3 }[root.dataset.scene] || 0;
  let loose = false, gripped = false, touching = false, guarded = false, way = 1, placed = -9, was = scrollY, moved = -1e4, stirred = -1e4, lit = -1e4;
  let lost = 0, quality = 1, slow = 0, sharp = true, painted = '';
  const low = matchMedia('(max-height:500px) and (max-width:1000px)');
  const wheel = { at: -1e4, way: 0, gap: 0, rate: 0, peak: 0, low: 0, falls: 0, sum: 0, strong: true, spent: false, free: false };
  let finger = null;

  function over(s, share) {
    const words = s.querySelector('.words'), next = s.querySelector('.onward');
    return words.offsetTop + words.offsetHeight - (next ? next.offsetTop : share * s.offsetHeight);
  }
  const tight = () => low.matches || scenes.some((s) => over(s, stage.offsetWidth < UPRIGHT * stage.offsetHeight ? ROOM : 1) > 0);
  const real = () => Math.max(0, (scrollY - top) / V);
  const nearest = (y) => STOPS.reduce((best, s, i) => (Math.abs(s - y) < Math.abs(STOPS[best] - y) ? i : best), 0);
  const zoomed = () => !!self.visualViewport && visualViewport.scale > 1.02;
  const scrolls = (e) => {
    const box = e.target.closest && e.target.closest('.menu-box');
    return !!box && box.scrollHeight > box.clientHeight + 1;
  };
  const covers = ([, a, b], p) => a <= p && (p < b || b === 3);
  const has = (p) => SHOTS.some((s) => covers(s, p) && loader.ready.has(s));
  const showable = (p) => [p, p - 1e-4].find(has);
  const spot = () => place(Math.min(shown, COVER));
  const late = (p) => Math.abs(reach(p) - p) > .04;

  function put(y) {
    placed = Math.round(top + y * V);
    scrollTo(0, placed);
  }

  function measure() {
    top = stage.parentNode.offsetTop;
    V = stage.offsetHeight;
    W = stage.offsetWidth;
    glass.measure();
    const clear = {};
    NAMES.forEach((n, i) => {
      const box = scenes[i].querySelector('.words');
      clear[n] = (box.offsetTop + box.offsetHeight) / V * 1080;
    });
    pose = direct(W * 1080 / V, clear);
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
    const at = showable(p);
    return at === undefined ? q : at;
  }

  function lettering(y, p, at) {
    NAMES.forEach((n, i) => {
      const d = i === 3 && y > REST[3] ? 0 : Math.abs(y - REST[i]);
      let o = 1 - ramp(d, HOLD, HOLD + FADE);
      if (drive && i !== Math.min(drive.to, 3) && i !== drive.from) o = 0;
      if (Math.abs(at - p) > .04) o = 0;
      o = Math.round(o * 250) / 250;
      if (words[i] === o) return;
      words[i] = o;
      for (const el of all('.words,.onward', scenes[i])) el.style.opacity = o;
      scenes[i].classList.toggle('on', o > .5);
    });
  }

  function paint(p, left = (END - real()) * V) {
    if (!live || left <= 0) return false;
    size();
    const lens = glass.lens(), key = [p.toFixed(5), canvas.width, canvas.height, ...Object.values(lens || {}).map((v) => v.toFixed(2))].join();
    if (key !== painted || film.queue.length) {
      painted = key;
      film.draw(pose(p), { width: W, height: V }, lens);
      drawn = p;
    }
    return film.queue.length > 0;
  }

  function along(now, dt) {
    const t = Math.min(drive.t + dt / 1000, drive.time), y = t < drive.time ? drive.path(t) : STOPS[drive.to], p = place(Math.min(y, COVER));
    if (y <= REST[3] && late(p)) {
      drive.wait += dt;
      if (drive.wait > ('lost' in root.dataset ? 0 : LATE)) still(drive);
      if (drive.still || drive.wait > BLANK) stand(drive.to);
      return true;
    }
    drive.t = t;
    shown = y;
    if (!drive.lit && Math.abs(y - STOPS[drive.to]) <= (drive.to === 4 ? .06 : HOLD)) {
      drive.lit = true;
      lit = now;
    }
    if (t === drive.time) {
      stop = drive.to;
      drive = null;
    }
    put(shown);
    return true;
  }

  function follow(now, dt) {
    const y = real(), to = Math.min(y, END), away = to - shown;
    if (y >= END || Math.abs(away) * V < .5) shown = to;
    else shown += clamp(away * (1 - Math.exp(-dt / 85)), -dt * .0055, dt * .0055);
    stop = nearest(shown);
    if (y >= END) return false;
    if (shown === to && !touching && now - moved > (gripped ? 1500 : 140)) travel(home(y));
    return true;
  }

  function hold(now) {
    const y = real(), quiet = !touching && now - moved > 140;
    if (stop === 4 && y > COVER) {
      shown = Math.min(y, END);
      if (y > END - 1 / V) return false;
      if (quiet) travel(home(y));
      return true;
    }
    if (stop === 4) stop = 3;
    shown = STOPS[stop];
    if (late(spot())) {
      travel(stop);
      return true;
    }
    if (Math.abs(y - shown) * V <= 1) return false;
    if (quiet) put(shown);
    return true;
  }

  function step(now) {
    const gap = now - last, dt = Math.min(gap, 100), before = shown;
    last = now;
    if (!live) reveal();
    let busy = drive ? along(now, dt) : loose ? follow(now, dt) : hold(now);
    const y = scrollY, left = (END - Math.max(0, (y - top) / V)) * V;
    if (left <= 0 && live && drawn < 2.9) under();
    const p = place(Math.min(shown, COVER)), at = reach(p), moving = Math.abs(shown - before) * V > .2;
    if (moving && sharp && quality < 1) sharp = false;
    if (moving && gap < 400) {
      slow = mix(slow, gap, .14);
      if (slow > 21 && quality > .5) {
        quality = Math.max(.5, quality * .82);
        sharp = false;
        slow = 15;
      }
    }
    lettering(shown, p, at);
    const shining = glass.run(now, dt, { page: left, y, dark: pose(at).tone, lens: live && !root.dataset.scene });
    if (!sharp && !busy && !(live && left > 0 && film.queue.length)) {
      sharp = true;
      painted = '';
    }
    if (paint(at, left)) busy = true;
    const now_ = Math.min(3, drive ? drive.to : loose ? nearest(shown) : stop);
    if (now_ !== scene) {
      scene = now_;
      note();
    }
    guard(left);
    if (busy || !sharp) {
      frame = requestAnimationFrame(step);
      return;
    }
    address();
    frame = shining ? requestAnimationFrame(step) : 0;
    if (loader) loader.look();
  }

  function wake() {
    if (frame || dead) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  function home(y) {
    let i = 0;
    while (i < 3 && y >= STOPS[i + 1]) i++;
    if (y - STOPS[i] <= HOLD) return i;
    return STOPS[i + 1] - y <= HOLD || way > 0 ? i + 1 : i;
  }

  function address() {
    if (shown > REST[3] + HOLD) return;
    const want = scene ? '#' + NAMES[scene] : '';
    if (Math.abs(shown - REST[scene]) <= HOLD + .001 && location.hash !== want) history.replaceState(history.state, '', want || location.pathname + location.search);
  }

  function travel(to, record) {
    const y0 = drive ? shown : Math.min(real(), END), legs = [];
    if (record) history.pushState(null, '', to ? '#' + NAMES[to] : location.pathname + location.search);
    loose = false;
    drive = null;
    if (Math.abs(y0 - STOPS[to]) * V < 1 && (to === 4 || !late(to))) {
      stop = to;
      put(STOPS[to]);
      return wake();
    }
    if (to === 4) {
      const from = y0 < REST[3] ? y0 : Math.max(y0, COVER);
      legs.push([Math.max(.35, .85 * (END - from)), (u) => mix(from, END, u * u * (3 - 2 * u))]);
    } else {
      if (y0 > COVER) legs.push([Math.max(.3, (to === 3 ? .85 : .55) * (y0 - COVER)), (u) => mix(y0, COVER, u * u * (3 - 2 * u))]);
      const a = undo(flow, place(Math.min(y0, REST[3]))), dir = Math.sign(to - a), stops = [a];
      for (let i = dir > 0 ? Math.floor(a) + 1 : Math.ceil(a) - 1; dir * (to - i) > 0; i += dir) if (Math.abs(i - a) > .04) stops.push(i);
      if (Math.abs(to - a) > 1e-4) {
        stops.push(to);
        const { legs: seconds, haste } = dir > 0 ? AHEAD : BACK, marks = [0];
        for (let i = 1; i < stops.length; i++) {
          const low = Math.min(stops[i - 1], stops[i]);
          marks[i] = marks[i - 1] + seconds[Math.min(2, Math.floor(low + .02))] * Math.max(.3, Math.abs(stops[i] - stops[i - 1])) * haste[stops.length - 2];
        }
        const course = track(...marks.map((t, i) => [t, stops[i]])), length = marks[marks.length - 1];
        legs.push([length, (u) => undo(place, flow(course(u * length)))]);
      }
    }
    drive = {
      to, from: Math.min(3, nearest(y0)), t: 0, wait: 0, lit: false, time: legs.reduce((s, l) => s + l[0], 0),
      path: (t) => {
        for (const [length, at] of legs) {
          if (t < length) return at(t / length);
          t -= length;
        }
        return STOPS[to];
      },
    };
    approach();
    guard();
    wake();
  }

  function move(by) {
    const from = drive ? STOPS[drive.to] : loose ? shown : STOPS[stop];
    const to = by > 0 ? STOPS.findIndex((s) => s > from + .02) : STOPS.filter((s) => s < from - .02).length - 1;
    if (to >= 0) travel(to, false);
  }

  function still(trip) {
    if (trip.asked) return;
    trip.asked = true;
    const image = scenes[Math.min(trip.to, 3)].querySelector('.still img');
    image.fetchPriority = 'high';
    image.loading = 'eager';
    image.decode().then(() => (trip.still = true), () => {});
  }

  function veil(i) {
    posed = i;
    drawn = -1;
    live = false;
    root.dataset.scene = NAMES[i];
    root.dataset.lost = '';
    canvas.classList.remove('shown');
    if (loader) loader.look();
  }

  function stand(i) {
    drive = null;
    stop = i;
    shown = STOPS[i];
    lit = performance.now();
    put(shown);
    veil(Math.min(i, 3));
  }

  function under() {
    const p = showable(3);
    if (p) paint(p, 1);
    else veil(3);
  }

  function guard(left = (END - real()) * V) {
    const on = !dead && (!!drive || left >= -2);
    if (on === guarded) return;
    guarded = on;
    const listen = on ? addEventListener : removeEventListener;
    listen('wheel', push, { passive: false });
    listen('touchmove', drag, { passive: false });
  }

  function hear(e) {
    if (e.ctrlKey || !e.deltaY) return;
    stirred = performance.now();
    const by = e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode ? V : 1), size = Math.abs(by), w = wheel;
    const gap = Math.max(1, e.timeStamp - w.at), tail = w.falls > 4 ? 2.2 * w.gap : 0, strong = gap > Math.max(PAUSE, tail);
    let fresh = gap > Math.max(160, tail) || by * w.way < 0;
    const rate = fresh ? size / 16 : mix(w.rate, size / Math.max(8, gap), 1 - Math.exp(-gap / 60));
    if (!fresh && rate > .2 && rate > 3 * w.low) fresh = true;
    w.falls = !fresh && rate < w.rate ? w.falls + 1 : 0;
    if (fresh || rate > w.peak) w.peak = w.low = rate;
    w.low = Math.min(w.low, rate);
    Object.assign(w, { at: e.timeStamp, way: Math.sign(by), gap, rate });
    if (fresh) Object.assign(w, { sum: 0, spent: !guarded, free: false, strong });
    w.sum += size;
  }

  function push(e) {
    const w = wheel, below = !drive && stop === 4;
    if (e.ctrlKey || e.metaKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || zoomed() || scrolls(e)) return;
    if (below && !e.cancelable) {
      w.spent = true;
      return;
    }
    let go = false;
    if (!w.spent && w.sum >= 4) {
      w.spent = true;
      go = (!drive || drive.lit) && (w.strong || e.timeStamp - lit > DWELL);
    }
    if (below && w.way > 0) {
      if (go) w.free = true;
      if (w.free) return;
    }
    if (e.cancelable) e.preventDefault();
    if (go) move(w.way);
  }

  function drag(e) {
    if (!finger) return;
    if (e.touches.length > 1) {
      finger = null;
      return;
    }
    const by = finger.y - e.touches[0].clientY, side = Math.abs(finger.x - e.touches[0].clientX);
    if (finger.ours === undefined) {
      if (!by && !side) return;
      finger.ours = e.cancelable && Math.abs(by) >= side && !(by > 0 && !drive && stop === 4);
    }
    if (!finger.ours) return;
    if (e.cancelable) e.preventDefault();
    if (finger.spent || Math.abs(by) <= 24) return;
    finger.spent = true;
    if (!drive || drive.lit) move(Math.sign(by));
  }

  addEventListener('scroll', () => {
    if (dead) return;
    const y = scrollY, now = performance.now();
    if (!drive && Math.abs(y - placed) > 1.5) {
      if (steady) approach();
      if (gripped) loose = true;
      else if (now - moved > 400 || now - stirred < 60) loose = zoomed() || !(touching || now - stirred < 300);
      moved = now;
      if (y !== was) way = Math.sign(y - was);
    }
    was = y;
    guard();
    if (frame || stop < 4 || drive || real() < END + .05) wake();
  }, { passive: true });
  addEventListener('wheel', hear, { passive: true });
  addEventListener('touchstart', (e) => {
    if (dead) return;
    touching = true;
    finger = e.touches.length > 1 || zoomed() || scrolls(e) ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY };
    if (!drive && !loose && stop < 4 && Math.abs(real() - STOPS[stop]) * V > 1) put(STOPS[stop]);
  }, { passive: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, (e) => {
    touching = e.touches.length > 0;
    stirred = performance.now();
    wake();
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (dead || !(e.key in KEYS) || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || zoomed()) return;
    if (e.key === ' ' ? e.target.closest('summary,button') : e.shiftKey) return;
    stirred = performance.now();
    const by = e.shiftKey ? -1 : KEYS[e.key];
    if (by && !drive && stop === 4 && (by > 0 || real() > END + 2 / V)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (!by) travel(0, false);
    else if (!drive || drive.lit) move(by);
  });
  addEventListener('pointerdown', (e) => {
    if (dead || e.target !== root) return;
    gripped = true;
    if (!drive) return;
    drive = null;
    loose = true;
    moved = performance.now();
  });
  for (const n of ['pointerup', 'pointercancel', 'pointermove', 'blur']) addEventListener(n, (e) => {
    if (!gripped || (n === 'pointermove' && e.buttons)) return;
    gripped = false;
    wake();
  }, { passive: true });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-scene]');
    if (!a || dead || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    travel(NAMES.indexOf(a.dataset.scene), true);
  });
  document.addEventListener('focusin', (e) => {
    const s = e.target.closest('.scene');
    if (dead) return;
    if (!s) {
      if (drive && e.target.closest('.page,.foot')) {
        drive = null;
        loose = true;
      }
      return;
    }
    const i = scenes.indexOf(s);
    if (!(drive && drive.to === i) && (words[i] < .5 || Math.abs(real() - REST[i]) > HOLD + FADE)) travel(i, false);
  });
  const hash = () => Math.max(0, NAMES.indexOf(location.hash.replace(/^#\/?/, '')));
  for (const n of ['popstate', 'hashchange']) addEventListener(n, () => {
    if (!dead && !(drive && drive.to === hash()) && Math.min(3, nearest(real())) !== hash()) travel(hash(), false);
  });
  addEventListener('resize', () => {
    if (dead) return again();
    if (tight()) return leave();
    const y = drive || stop < 4 ? shown : real(), w = W, v = V;
    measure();
    if (loader && !narrow()) loader.widen();
    if (Math.abs(V - v) > 1 && y <= END + .01) put(y);
    if (W !== w || V !== v) wake();
  });

  const fits = new ResizeObserver(() => {
    if (dead) return again();
    if (tight()) return leave();
    measure();
    wake();
  });
  [bar, ...scenes.map((s) => s.querySelector('.words'))].forEach((e) => fits.observe(e));

  function leave() {
    if (dead) return;
    const i = drive ? Math.min(drive.to, 3) : scene, y = page.getBoundingClientRect().top;
    dead = true;
    drive = finger = null;
    loose = gripped = touching = false;
    if (loader) loader.rest(true);
    guard();
    cancelAnimationFrame(frame);
    frame = 0;
    root.classList.remove('film', 'playing');
    for (const k of ['scene', 'lost']) delete root.dataset[k];
    canvas.classList.remove('shown');
    glass.release();
    all('.words,.onward').forEach((el) => (el.style.opacity = ''));
    scenes.forEach((s) => s.classList.remove('on'));
    words = [];
    resting = stills();
    if (part) scrollBy(0, page.getBoundingClientRect().top - y);
    else if (i) scenes[i].scrollIntoView();
  }

  function again() {
    if (gone) return;
    const i = scene, y = page.getBoundingClientRect().top;
    root.classList.add('film');
    if (tight()) return root.classList.remove('film');
    dead = false;
    resting();
    root.classList.add('playing');
    glass.attach(wake);
    measure();
    if (part) scrollBy(0, page.getBoundingClientRect().top - y);
    else put(REST[i]);
    begun();
    veil(Math.min(stop, 3));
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

  const narrow = () => W * 1080 / V <= NARROW;
  const poses = ([name, a, b]) => (a === b ? [pose(a)] : [.2, .8].map((t) => pose(mix(a, b, t))).filter((s) => s.scene === name));

  function needed() {
    const p = spot(), aim = drive ? drive.to : nearest(shown), way = drive ? Math.sign(Math.min(aim, 3) - p) || 1 : 1;
    if (!eager || aim === 4) {
      const here = SHOTS.filter((s) => covers(s, p) || covers(s, p - 1e-4)).sort((a, b) => a[3].length - b[3].length || b[1] - a[1]);
      return showable(p) === undefined ? here.slice(0, 1) : [];
    }
    const away = ([, a, b]) => {
      const d = a > p ? a - p : b < p ? b - p : 0;
      return Math.abs(d) + (d * way < 0 ? (drive ? 3 : .05) : 0);
    };
    return SHOTS.filter((s) => s[2] > Math.min(p, aim - 1) && s[1] < Math.max(p, aim + 1) && !loader.ready.has(s)).sort((a, b) => away(a) - away(b) || a[3].length - b[3].length);
  }
  const calm = () => !drive && !loose;
  function free([, a, b]) {
    const p = spot(), to = drive ? Math.min(drive.to, 3) : p;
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
    film.draw(pose(p), { width: W, height: V }, glass.lens(true));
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
    if (real() < END) drawn = p;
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
    loader = createLoader(film, MEDIA, { narrow: narrow(), needed, free, calm, poses, changed: arm, failed: () => film.gl.isContextLost() || giveUp() });
    loader.look();
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (loader) loader.close();
    film = loader = null;
    live = armed = false;
    posed = scene;
    drawn = -1;
    canvas.classList.remove('shown');
    if (dead) return;
    root.dataset.scene = NAMES[scene];
    root.dataset.lost = '';
    lost = setTimeout(giveUp, 4000);
    wake();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lost);
    open();
  });

  function begun() {
    const y = real();
    stop = y >= END ? 4 : nearest(y);
    shown = y >= END ? END : STOPS[stop];
  }
  const wish = hash(), kind = (performance.getEntriesByType('navigation')[0] || {}).type;
  if (root.classList.contains('film')) {
    glass.attach(wake);
    measure();
    if (wish && !(kind === 'reload' && scrollY > top)) put(REST[wish]);
    begun();
    if (Math.min(stop, 3) !== posed) {
      posed = Math.min(stop, 3);
      root.dataset.scene = NAMES[posed];
    }
    root.classList.add('playing');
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
  if (shown > .001) wanted = true;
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
  Promise.all([loaded, firstPaint, document.fonts.ready]).then(() => (self.requestIdleCallback ? requestIdleCallback(begin, { timeout: 1200 }) : setTimeout(begin, 200)));
  addEventListener('load', () => {
    setTimeout(() => (steady = true), 300);
    if (!drive && kind === 'reload') {
      begun();
      wake();
    }
  }, { once: true });
}

watchParts();
note();
'film' in root.dataset ? play() : stills();
