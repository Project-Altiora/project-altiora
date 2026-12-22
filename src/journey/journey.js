const root = document.documentElement;
const all = (q, from = document) => [...from.querySelectorAll(q)];
const NAMES = ['hero', 'health', 'knowledge', 'opportunity'];
const LIGHT = { tint: [1, .965, .92, .58], edge: [1, 1, 1, .85] }, NIGHT = { tint: [.10, .065, .095, .62], edge: [1, .92, .9, .26] };
const REST = [0, 1.35, 3.35, 6], COVER = 6.25, HOLD = .2, FADE = .16, CALM = [2, 3.3, 3.4];
const SHOTS = [['shore', 0, 1], ['restage', 1, 2], ['climb', 2, 2.2], ['above', 2.2, 2.57], ['deck', 2.57, 2.76], ['orbit', 2.76, 3]];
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
const menu = document.querySelector('.menu');

function undo(f, value) {
  let a = 0, b = 6;
  for (let i = 0; i < 26; i++) {
    const m = (a + b) / 2;
    if (f(m) < value) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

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

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
document.addEventListener('click', (e) => {
  if (menu.open && (!menu.contains(e.target) || e.target.closest('a'))) menu.open = false;
});
addEventListener('pageshow', () => (menu.open = false));
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());

function stills() {
  const eye = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) scene = scenes.indexOf(e.target);
    note();
  }, { rootMargin: '-45% 0px -54% 0px' });
  scenes.forEach((s) => eye.observe(s));
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-scene="hero"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    scrollTo(0, 0);
  });
}

function play() {
  let film, pose, top = 0, V = 1, W = 1, glass = {}, words = [];
  let shown = 0, speed = 0, drive = null, way = 1, drawn = -1, frame = 0, last = 0, rested = 0, touching = false, lens = false, dead = false;
  let wanted = false, armed = false, live = false, coasting = false, pace = 0, seen = 0, push = { at: 0, last: 0, by: 0, peak: 0, falls: 0 };
  let lost = 0, tone = 0, quality = 1, slow = 0, sharp = true, painted = '';
  const still = { hero: 0, health: 1, knowledge: 2, opportunity: 3 }[root.dataset.scene] || 0;

  const real = () => clamp((scrollY - top) / V, 0, COVER + 1);
  const nearest = (y) => (y < (REST[0] + REST[1]) / 2 ? 0 : y < (REST[1] + REST[2]) / 2 ? 1 : y < (REST[2] + REST[3]) / 2 ? 2 : 3);
  const put = (y) => scrollTo(0, Math.round(top + y * V));

  function measure() {
    top = stage.parentNode.offsetTop;
    V = stage.offsetHeight;
    W = stage.offsetWidth;
    const b = bar.getBoundingClientRect();
    glass = { x: b.left, y: b.top, width: b.width, height: b.height };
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
    if (!film) return still;
    let q = drawn < 0 ? still : drawn;
    const on = (x) => film.ready.has(SHOTS.find((s) => x < s[2] || s[2] === 3)[0]);
    if (p > q) {
      for (const [name, a, b] of SHOTS) if (b > q && a < p && !film.ready.has(name)) return Math.max(q, a - 1e-4);
    } else {
      for (const [name, a, b] of [...SHOTS].reverse()) if (a < q && b > p && !film.ready.has(name)) return Math.min(q, b);
    }
    return on(p) ? p : q;
  }

  function lettering(y, p, at) {
    NAMES.forEach((n, i) => {
      const d = i === 3 && y > REST[3] ? 0 : Math.abs(y - REST[i]);
      let o = 1 - ramp(d, HOLD, HOLD + FADE);
      if (drive && drive.to >= 0 && i !== drive.to && i !== drive.from) o = 0;
      if (Math.abs(at - p) > .04) o = 0;
      o = Math.round(o * 250) / 250;
      if (words[i] === o) return;
      words[i] = o;
      for (const el of all('.words,.onward', scenes[i])) el.style.opacity = o;
      scenes[i].classList.toggle('on', o > .5);
    });
  }

  function paint(p, dt) {
    const s = pose(p), below = (COVER + 1 - real()) * V, edge = glass.y + glass.height;
    const dark = s.tone && below > edge - glass.height * .5 ? 1 : 0;
    const see = live && below > edge + 70;
    tone = see ? clamp(tone + Math.sign(dark - tone) * dt / 240, Math.min(tone, dark), Math.max(tone, dark)) : dark;
    const night = tone > (dark ? .3 : .42);
    if (night !== (root.dataset.tone === 'dark')) night ? (root.dataset.tone = 'dark') : delete root.dataset.tone;
    if (see !== lens) (lens = see) ? (root.dataset.glass = 'lens') : delete root.dataset.glass;
    if (!live || below <= 0) return tone !== dark;
    size();
    const key = p.toFixed(5) + tone.toFixed(3) + canvas.width + 'x' + canvas.height;
    if (key !== painted || film.queue.length) {
      painted = key;
      const t = tone * tone * (3 - 2 * tone);
      const blend = (a, b) => a.map((v, i) => mix(v, b[i], t));
      film.draw(s, { width: W, height: V }, { ...glass, tint: blend(LIGHT.tint, NIGHT.tint), edge: blend(LIGHT.edge, NIGHT.edge) });
      drawn = p;
    }
    return tone !== dark || film.queue.length > 0;
  }

  function step(now) {
    const gap = now - last, dt = Math.min(gap, 50);
    last = now;
    const before = shown;
    let target = real(), busy = false;
    if (dt) pace = mix(pace, (target - seen) / dt * 1000, .3);
    seen = target;
    if (drive) {
      const u = clamp((now - drive.start) / 1000 / drive.time);
      shown = drive.path(u);
      if (u === 1) drive = null;
      put(shown);
      rested = now;
      busy = true;
    } else {
      const away = target - shown;
      if (Math.abs(away) * V < .5) shown = target;
      else {
        const most = 5.5 * dt / 1000;
        shown += clamp(away * (1 - Math.exp(-dt / (touching ? 45 : 85))), -most, most);
        busy = true;
      }
    }
    speed = dt ? (shown - before) / dt * 1000 : 0;
    const y = Math.min(shown, COVER), p = place(y), at = reach(p);
    if (at !== p) busy = true;
    const moving = Math.abs(shown - before) * V > .2;
    if (moving && sharp && quality < 1) sharp = false;
    if (moving && gap < 400) {
      slow = mix(slow, gap, .14);
      if (slow > 21 && quality > .5) {
        quality = Math.max(.5, quality * .82);
        sharp = false;
        slow = 15;
      }
    }
    lettering(y, p, at);
    if (paint(at, dt)) busy = true;
    const now_ = drive && drive.to >= 0 ? drive.to : nearest(y);
    if (now_ !== scene) {
      scene = now_;
      note();
    }
    const fading = coasting && !drive && !touching && Math.abs(pace) < 1.2 && now - push.at > 40;
    if (fading && settle(now)) coasting = false;
    else if (!busy && !touching && now - rested > 70) {
      if (!settle(now)) {
        if (!sharp) {
          sharp = true;
          painted = '';
          paint(at, dt);
        }
        address();
        frame = 0;
        return;
      }
    }
    frame = requestAnimationFrame(step);
  }

  function wake() {
    if (frame || dead) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  function glide(leg, end, now) {
    const from = shown, far = end - from, going = clamp(speed * Math.sign(far), 0, 4);
    const time = Math.max(.6, CALM[leg] * Math.sqrt(Math.abs(far) / (REST[leg + 1] - REST[leg]))), n = going * time / Math.abs(far);
    const left = (u) => (n > 2.5 ? (1 - u) ** n : 1 - u * u * u * (10 - 15 * u + 6 * u * u) - n * u * (1 - u * u * (6 - 8 * u + 3 * u * u)));
    drive = { start: now, time, path: (u) => (u === 1 ? end : end - far * left(u)) };
  }

  function settle(now) {
    for (let i = 0; i < 3; i++) {
      if (shown > REST[i] + HOLD && shown < REST[i + 1] - HOLD) {
        glide(i, REST[way > 0 ? i + 1 : i], now);
        return true;
      }
    }
    return false;
  }

  function address() {
    if (shown > REST[3] + HOLD) return;
    const want = scene ? '#' + NAMES[scene] : '';
    if (Math.abs(shown - REST[scene]) <= HOLD + .001 && location.hash !== want) history.replaceState(history.state, '', want || location.pathname + location.search);
  }

  function travel(to, push) {
    const y0 = drive ? shown : real(), legs = [];
    if (push) history.pushState(null, '', to ? '#' + NAMES[to] : location.pathname + location.search);
    if (Math.abs(y0 - REST[to]) * V < 1) return;
    let from = y0;
    if (y0 > REST[3]) {
      legs.push([.3 + .22 * Math.min(y0 - REST[3], 3), (u) => mix(y0, REST[3], u * u * (3 - 2 * u))]);
      from = REST[3];
    }
    const a = undo(flow, place(from)), b = to, dir = Math.sign(b - a), stops = [a];
    for (let i = dir > 0 ? Math.floor(a) + 1 : Math.ceil(a) - 1; dir * (b - i) > 0; i += dir) if (Math.abs(i - a) > .04) stops.push(i);
    if (Math.abs(b - a) > 1e-4) {
      stops.push(b);
      const haste = [1, .72, .62][stops.length - 2] || .62, marks = [0];
      for (let i = 1; i < stops.length; i++) {
        const low = Math.min(stops[i - 1], stops[i]);
        marks[i] = marks[i - 1] + [1.15, 1.75, 2.2][Math.min(2, Math.floor(low + .02))] * Math.max(.3, Math.abs(stops[i] - stops[i - 1])) * haste;
      }
      const course = track(...marks.map((t, i) => [t, stops[i]])), length = marks[marks.length - 1];
      legs.push([length, (u) => (u >= 1 ? REST[to] : undo(place, flow(course(u * length))))]);
    }
    const time = legs.reduce((s, l) => s + l[0], 0);
    drive = {
      to, from: nearest(y0), start: performance.now(), time,
      path: (u) => {
        if (u >= 1) return REST[to];
        let t = u * time;
        for (const [length, at] of legs) {
          if (t < length) return at(t / length);
          t -= length;
        }
        return REST[to];
      },
    };
    way = Math.sign(REST[to] - y0) || 1;
    wake();
  }

  function yieldTo() {
    if (!drive) return;
    drive = null;
    rested = performance.now();
    wake();
  }

  let was = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    if (!drive) {
      if (y !== was) way = Math.sign(y - was);
      rested = performance.now();
    }
    was = y;
    wake();
  }, { passive: true });
  addEventListener('wheel', (e) => {
    const by = e.deltaY * (e.deltaMode ? 30 : 1), now = performance.now(), size = Math.abs(by);
    const fresh = now - push.last > 120 || by * push.by < 0 || size > Math.abs(push.by) || (size === Math.abs(push.by) && size >= 40);
    if (fresh) push = { at: now, last: now, by, peak: size, falls: 0 };
    else push = { ...push, last: now, by, falls: push.falls + (size < Math.abs(push.by)) };
    coasting = push.falls > 4 && size < push.peak * .5;
    if (fresh) yieldTo();
  }, { passive: true });
  addEventListener('touchstart', () => {
    touching = true;
    coasting = false;
    yieldTo();
  }, { passive: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, (e) => {
    touching = e.touches.length > 0;
    coasting = !touching;
    rested = push.at = performance.now();
    wake();
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) {
      coasting = false;
      yieldTo();
    }
  });
  addEventListener('pointerdown', (e) => {
    if (e.target !== root) return;
    coasting = false;
    yieldTo();
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-scene]');
    if (!a || dead || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    travel(NAMES.indexOf(a.dataset.scene), true);
  });
  document.addEventListener('focusin', (e) => {
    const s = e.target.closest('.scene');
    if (!s || dead) return;
    const i = scenes.indexOf(s);
    if (!(drive && drive.to === i) && (words[i] < .5 || Math.abs(real() - REST[i]) > HOLD + FADE)) travel(i, false);
  });
  const hash = () => Math.max(0, NAMES.indexOf(location.hash.replace(/^#\/?/, '')));
  for (const n of ['popstate', 'hashchange']) addEventListener(n, () => {
    if (!dead && !(drive && drive.to === hash()) && nearest(real()) !== hash()) travel(hash(), false);
  });
  addEventListener('resize', () => {
    if (dead) return;
    const y = drive ? shown : real(), w = W, v = V;
    measure();
    if (Math.abs(V - v) > 1 && y <= COVER) {
      put(y);
      shown = y;
    }
    if (W !== w || V !== v) wake();
  });

  function giveUp() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(frame);
    const i = scene;
    root.classList.remove('film', 'playing');
    for (const k of ['scene', 'tone', 'glass', 'lost']) delete root.dataset[k];
    all('.words,.onward').forEach((el) => (el.style.opacity = ''));
    if (i && !part) scenes[i].scrollIntoView();
    stills();
  }

  const load = (made, [name, a, b]) => made.load(name, [.2, .8].map((t) => pose(mix(a, b, t))).filter((s) => s.scene === name));

  function reveal() {
    if (!armed || live || !wanted) return;
    live = true;
    film.start();
    painted = '';
    paint(reach(place(Math.min(shown, COVER))), 16);
    canvas.classList.add('shown');
    setTimeout(() => {
      if (live) delete root.dataset.scene, delete root.dataset.lost;
      wake();
    }, 320);
    wake();
  }
  function want() {
    wanted = true;
    begin();
    reveal();
  }

  async function open() {
    if (film || dead) return;
    try {
      const made = createFilm(canvas, MEDIA, STARS, PLATES);
      const now_ = () => SHOTS.findIndex((s) => place(Math.min(real(), COVER)) < s[2] || s[2] === 3);
      const first = now_();
      await load(made, SHOTS[first]);
      film = made;
      sharp = true;
      drawn = -1;
      size();
      film.draw(pose(place(Math.min(real(), COVER))), { width: W, height: V }, { ...glass, tint: LIGHT.tint, edge: LIGHT.edge });
      await made.finished();
      if (film !== made) return;
      armed = true;
      reveal();
      for (;;) {
        const i = now_(), rest = SHOTS.map((s, j) => j).filter((j) => !made.ready.has(SHOTS[j][0])).sort((a, b) => Math.abs(a - i) - (a > i) * .5 - Math.abs(b - i) + (b > i) * .5);
        if (!rest.length || film !== made) break;
        await load(made, SHOTS[rest[0]]);
        wake();
      }
    } catch (e) {
      if (!canvas.getContext('webgl2') || !canvas.getContext('webgl2').isContextLost()) giveUp();
    }
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    film = null;
    live = armed = false;
    root.dataset.scene = NAMES[scene];
    root.dataset.lost = '';
    canvas.classList.remove('shown');
    lost = setTimeout(giveUp, 4000);
    wake();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lost);
    open();
  });

  measure();
  const wish = hash(), kind = (performance.getEntriesByType('navigation')[0] || {}).type;
  if (wish && !(kind === 'reload' && scrollY > top)) put(REST[wish]);
  shown = real();
  if (nearest(shown) !== still || shown > REST[3] + HOLD) root.dataset.scene = NAMES[nearest(shown)];
  root.classList.add('playing');
  tone = root.dataset.tone === 'dark' ? 1 : 0;
  wake();
  document.fonts.ready.then(() => {
    measure();
    wake();
  });
  let asked = false;
  const begin = () => {
    if (asked) return;
    asked = true;
    open();
  };
  for (const n of ['wheel', 'touchstart', 'keydown', 'pointermove', 'pointerdown', 'scroll', 'focusin']) addEventListener(n, want, { once: true, passive: true });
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
    if (!drive && kind === 'reload') {
      shown = real();
      wake();
    }
  }, { once: true });
}

watchParts();
note();
root.classList.contains('film') ? play() : stills();
