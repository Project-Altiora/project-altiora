function createLid({ stage, scenes, page, names, time, grounds, night, room = 0.24, kick = 0.42, sizes = () => ({}), fits = () => true, arrive = () => {}, tint = () => {}, plainly = () => {} }) {
  const root = document.documentElement, LAST = scenes.length, off = new AbortController(), { signal } = off;
  const motion = createMotion({ last: LAST, time, kick });
  const state = { x: 0, v: 0, t: 0, since: 99, width: 0, height: 0, seen: 0, base: 0, face: 1, ratio: 1, stamp: null, light: 1 };
  const look = { alpha: [], at: -1, open: false, done: false, guard: null, ground: '', near: null };
  let film = null, over = null, settle = 0, frame = 0, before = 0, landed = 0, busy = 0, mine = -1, finger = null, pull = null, lifting = 0, frozen = false, away = false, ended = false, risen = [];
  const hands = new AbortController(), touched = () => hands.abort(), stirred = new Promise((go) => hands.signal.addEventListener('abort', go));
  for (const type of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'focusin', 'scroll', 'popstate']) addEventListener(type, (e) => { if (type !== 'pointermove' || e.clientX || e.clientY) touched(); }, { passive: true, capture: true, signal: hands.signal });
  const live = (target, type, fn, options) => target.addEventListener(type, (e) => { if (!away) fn(e); }, { ...options, signal });

  const zoomed = () => !!self.visualViewport && visualViewport.scale > 1.02;
  const below = () => motion.to === LAST;
  const top = () => scrollY <= 1;
  const scrolls = (el) => { for (; el && el !== document.body; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true; return false; };
  const typing = (el) => /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable;

  function light(x, dt) {
    let more = false;
    scenes.forEach((el, n) => {
      const passing = n === motion.to || motion.held ? 0 : smooth(Math.abs(motion.v), 0.55, 1.05), want = (1 - smooth(Math.abs(x - n) / room)) * (1 - passing), was = look.alpha[n] || 0;
      const a = Math.round(clamp(want, was - dt / 0.16, was + dt / 0.16) * 1000) / 1000;
      if (Math.abs(want - a) > 1e-3) more = true;
      if (look.alpha[n] === a) return;
      look.alpha[n] = a;
      el.style.opacity = a;
      el.classList.toggle('on', a > 0.5);
    });
    const at = Math.round(x);
    if (at !== look.at) { look.at = at; root.dataset.at = names[at] || 'page'; arrive(at); }
    return more;
  }
  function ground(x) {
    const i = Math.min(LAST - 2, Math.floor(x)), f = smooth(x - i), a = 1 - smooth(x, LAST - 1, LAST), dim = state.light < 1 || root.classList.contains('night'), of = (n) => (n || !dim ? grounds[n] : night), near = of(Math.min(LAST - 1, Math.round(x)));
    const colour = !film ? `rgb(${of(i).map((c, k) => Math.round(mix(c, grounds[i + 1][k], f))).join(' ')}/${a.toFixed(3)})` : x > LAST - 1 ? 'transparent' : `rgb(${near.join(' ')})`;
    if (colour !== look.ground) stage.style.background = look.ground = colour;
    if (near !== look.near) tint(look.near = near);
  }
  function open(on) {
    if (on === look.open) return;
    look.open = on;
    root.classList.toggle('opened', on);
    if (!on && scrollY) scrollTo({ top: 0, behavior: 'instant' });
  }
  function paint(now, dt = 9) {
    state.x = motion.x;
    state.v = motion.v;
    const fading = light(motion.x, dt);
    open(motion.x > LAST - 1);
    const done = motion.x === LAST;
    if (done && !look.done && film && film.land) film.land(state, true);
    look.done = done;
    root.classList.toggle('lifted', done);
    ground(motion.x);
    const reel = done ? null : film;
    if (reel) reel.draw(state);
    return (over ? over(now, reel, motion.x) : false) || fading;
  }
  function tick(now) {
    frame = 0;
    if (frozen) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - (before || now - 16.7)) / 1000));
    before = now;
    state.t += dt;
    const moving = motion.step(dt);
    if (moving) landed = now;
    state.since = moving ? 0 : (now - landed) / 1000;
    const more = paint(now, dt);
    guard();
    if (Math.abs(motion.x - motion.to) < 0.02) address();
    if (moving || more || (film && motion.x < LAST && (state.light < 1 || state.since < settle || state.t < busy))) wake();
    else before = 0;
  }
  const wake = () => { if (!frame && !frozen && !away && !signal.aborted) frame = requestAnimationFrame(tick); };
  const keep = (seconds) => { busy = Math.max(busy, state.t + seconds); wake(); };

  function go(n) {
    if (lifting) return;
    touched();
    motion.go(n);
    guard();
    wake();
  }
  function push(way, id = -1) {
    if (lifting) return false;
    if (below() && (way > 0 || !top())) return false;
    if (!motion.push(way)) return false;
    mine = id;
    guard();
    wake();
    return true;
  }
  function stand(n) {
    motion.x = motion.to = n;
    motion.v = motion.a = 0;
    look.open = n === LAST;
    root.classList.toggle('opened', look.open);
  }
  function lift() {
    if (lifting || motion.x === LAST) { motion.go(LAST); return wake(); }
    stage.style.transition = 'opacity .28s';
    stage.style.opacity = 0;
    stage.style.pointerEvents = 'none';
    stage.classList.add('lifting');
    lifting = setTimeout(() => {
      if (signal.aborted) return;
      stand(LAST);
      lifting = 0;
      stage.classList.remove('lifting');
      stage.style.transition = stage.style.opacity = '';
      guard();
      wake();
    }, 290);
  }

  function guard() {
    if (away) return;
    const kind = !below() ? 'film' : motion.x < LAST ? 'last' : top() ? 'top' : 'page';
    if (kind === look.guard) return;
    look.guard = kind;
    removeEventListener('wheel', wheel);
    addEventListener('wheel', wheel, { passive: kind !== 'film' && kind !== 'last', signal });
    if (kind === 'top') page.addEventListener('touchmove', drag, { passive: false, signal });
    else if (!pull) page.removeEventListener('touchmove', drag);
    stage.style.pointerEvents = below() ? 'none' : '';
  }

  const hear = createWheel(push);
  function wheel(e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || zoomed() || Math.abs(e.deltaX) > Math.abs(e.deltaY) || scrolls(e.target)) return;
    const id = hear(e, { settled: !below() && Math.abs(motion.x - motion.to) < 0.03 });
    if (e.cancelable && (!below() || id === mine)) e.preventDefault();
  }

  const thumb = createThumb(motion, { last: LAST, wake: () => { guard(); wake(); } });
  live(stage, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' || zoomed() || lifting) return;
    if (finger !== null) { finger = null; thumb.up(e.timeStamp); return guard(); }
    finger = e.pointerId;
    thumb.down(e.clientX, e.clientY, e.timeStamp);
  });
  live(window, 'pointermove', (e) => { if (e.pointerId === finger) thumb.move(e.clientX, e.clientY, e.timeStamp); }, { passive: true });
  for (const type of ['pointerup', 'pointercancel']) live(window, type, (e) => { if (e.pointerId === finger) { finger = null; thumb.up(e.timeStamp); guard(); } });
  live(page, 'touchstart', (e) => {
    const t = e.touches[0];
    pull = e.touches.length === 1 && below() && top() && !zoomed() ? { x: t.clientX, y: t.clientY, t: e.timeStamp, ours: undefined } : null;
  }, { passive: true });
  function drag(e) {
    if (!pull) return;
    const t = e.touches[0];
    if (pull.ours === undefined) {
      const dy = t.clientY - pull.y, dx = Math.abs(t.clientX - pull.x);
      if (!dy && !dx) return;
      pull.ours = e.cancelable && dy > 0 && dy >= dx;
      if (!pull.ours) { pull = null; return; }
      thumb.down(pull.x, pull.y, pull.t);
    }
    e.preventDefault();
    thumb.move(t.clientX, t.clientY, e.timeStamp);
  }
  for (const type of ['touchend', 'touchcancel']) live(page, type, (e) => {
    if (pull && pull.ours) thumb.up(e.timeStamp);
    pull = null;
    guard();
  });

  live(window, 'keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || zoomed() || typing(e.target)) return;
    const way = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key] || (e.key === ' ' && !e.target.closest('a,button,summary') ? (e.shiftKey ? -1 : 1) : 0);
    if (e.key === 'Home') { e.preventDefault(); return go(0); }
    if (e.key === 'End' && !below()) return go(LAST);
    if (!way || (below() && (way > 0 || !top()))) return;
    e.preventDefault();
    if (!e.repeat || Math.abs(motion.x - motion.to) < 0.03) push(way);
  });
  live(document, 'focusin', (e) => {
    const n = scenes.findIndex((s) => s.contains(e.target));
    if (n >= 0) { if (motion.to !== n) go(n); } else if (page.contains(e.target) && !below()) lift();
  });
  live(window, 'scroll', () => { if (!below() && !lifting && scrollY > 2 && !zoomed()) lift(); else guard(); }, { passive: true });
  if (self.visualViewport) live(visualViewport, 'resize', () => {
    root.classList.toggle('zoomed', zoomed());
    if (!zoomed() && !below() && scrollY) scrollTo({ top: 0, behavior: 'instant' });
  });
  live(document, 'click', (e) => {
    const a = e.target.closest('a[data-scene]'), n = a ? names.indexOf(a.dataset.scene) : -1;
    if (n < 0 || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== (n ? '#' + names[n] : '')) history.pushState({ lid: n }, '', n ? '#' + names[n] : location.pathname + location.search);
    go(n);
  });
  const wish = () => { const n = names.indexOf(location.hash.replace(/^#\/?/, '')); return n > 0 ? n : history.state && history.state.lid === LAST ? LAST : 0; };
  live(window, 'popstate', () => { const n = wish(); if (n === LAST) lift(); else go(n); });
  const own = location.pathname;
  function address() {
    if (location.pathname !== own) return;
    const n = motion.to, want = n > 0 && n < LAST ? '#' + names[n] : '';
    if (location.hash === want && history.state && history.state.lid === n) return;
    history.replaceState({ ...history.state, lid: n }, '', want || location.pathname + location.search);
  }
  function fit() {
    if (signal.aborted || away) return;
    const width = stage.offsetWidth, height = stage.offsetHeight;
    Object.assign(state, { width, height, seen: height, base: height, face: getComputedStyle(root).direction === 'rtl' ? -1 : 1, ratio: Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(5.2e6 / Math.max(1, width * height)))) });
    Object.assign(state, sizes(state));
    if (!(state.text = fits(state))) return end();
    if (look.done && film && film.land) film.land(state);
    wake();
  }
  const eye = new ResizeObserver(fit);
  document.fonts.ready.then(fit);

  function end() {
    if (signal.aborted) return;
    if (away) { ended = true; return; }
    const at = motion.to && scenes[motion.to];
    off.abort();
    eye.disconnect();
    cancelAnimationFrame(frame);
    removeEventListener('wheel', wheel);
    page.removeEventListener('touchmove', drag);
    for (const el of [stage, ...scenes]) el.style.cssText = '';
    for (const el of scenes) el.classList.remove('on');
    stage.classList.remove('lifting');
    root.classList.remove('film', 'night', 'opened', 'lifted', 'zoomed');
    delete root.dataset.at;
    if (over) { motion.x = motion.to = LAST; over(0, null, LAST); }
    plainly();
    if (at) at.scrollIntoView({ behavior: 'instant' });
  }

  stand(scrollY > 2 ? LAST : wish());
  fit();
  if (!signal.aborted) { paint(performance.now()); guard(); eye.observe(stage); }
  return {
    motion, state, wake, keep, push, go, lift, fit, end, signal, names, stirred, last: LAST,
    get away() { return away; },
    awake: () => new Promise((go) => { if (away) risen.push(go); else go(); }),
    sleep() {
      if (state.light < 1) { state.t = 99; paint(performance.now()); }
      away = true;
      cancelAnimationFrame(frame);
      clearTimeout(lifting);
      frame = before = lifting = 0;
      finger = pull = null;
      removeEventListener('wheel', wheel);
      page.removeEventListener('touchmove', drag);
      eye.disconnect();
    },
    rise(y = 0) {
      away = false;
      root.classList.remove('night', 'dawn');
      stage.classList.remove('lifting');
      stage.style.transition = stage.style.opacity = '';
      Object.assign(look, { at: -1, guard: null, near: null, ground: '', done: false });
      stand(y > 2 ? LAST : wish());
      for (const go of risen.splice(0)) go();
      if (ended) return end();
      eye.observe(stage);
      light(motion.x, 9);
      guard();
      fit();
    },
    redraw() { if (!away && !signal.aborted) paint(performance.now(), 0); },
    lay(next) { over = next; wake(); },
    slide(x) { if (below() || lifting) return; const to = clamp(x, 1, LAST - 1); motion.hold(to, clamp((to - motion.x) * 30, -4, 4)); wake(); },
    drop() { if (motion.held) motion.go(Math.round(motion.x)); wake(); },
    play(next, rest = 0) { film = next; settle = rest; state.t = before = busy = 0; fit(); },
    seek(x, v = 0, t = 60, since = 99) { touched(); frozen = true; Object.assign(motion, { x, to: x, v, a: 0 }); state.t = t; state.since = since; paint(performance.now()); return true; },
    free() { frozen = false; motion.v = 0; wake(); },
  };
}
