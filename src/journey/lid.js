function createLid({ stage, scenes, page, names, time, grounds, room = 0.24, kick = 0.42, fits = () => true, arrive = () => {}, plainly = () => {} }) {
  const root = document.documentElement, LAST = scenes.length, off = new AbortController(), { signal } = off;
  const motion = createMotion({ last: LAST, time, kick });
  const state = { x: 0, v: 0, t: 0, since: 99, width: 0, height: 0, ratio: 1, stamp: null, light: 1 };
  const look = { alpha: [], at: -1, open: false, guard: null, ground: '' };
  let film = null, over = null, settle = 0, frame = 0, before = 0, start = 0, landed = 0, busy = 0, mine = -1, finger = null, pull = null, lifting = 0, frozen = false;

  const zoomed = () => !!self.visualViewport && visualViewport.scale > 1.02;
  const below = () => motion.to === LAST;
  const top = () => scrollY <= 1;
  const scrolls = (el) => { for (; el && el !== document.body; el = el.parentElement) if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true; return false; };
  const typing = (el) => /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable;

  function light(x) {
    scenes.forEach((el, n) => {
      const a = Math.round((1 - smooth(Math.abs(x - n) / room)) * 1000) / 1000;
      if (look.alpha[n] === a) return;
      look.alpha[n] = a;
      el.style.opacity = a;
      el.classList.toggle('on', a > 0.5);
    });
    const at = Math.round(x);
    if (at !== look.at) { look.at = at; root.dataset.at = names[at] || 'page'; arrive(at); }
  }
  function ground(x) {
    const i = Math.min(LAST - 2, Math.floor(x)), f = smooth(x - i), a = 1 - smooth(x, LAST - 1, LAST);
    const colour = film ? '' : `rgb(${grounds[i].map((c, k) => Math.round(mix(c, grounds[i + 1][k], f))).join(' ')}/${a.toFixed(3)})`;
    if (colour !== look.ground) stage.style.background = look.ground = colour;
  }
  function open(on) {
    if (on === look.open) return;
    look.open = on;
    root.classList.toggle('opened', on);
    if (!on && scrollY) scrollTo({ top: 0, behavior: 'instant' });
  }
  function paint(now) {
    state.x = motion.x;
    state.v = motion.v;
    light(motion.x);
    open(motion.x > LAST - 1);
    const done = motion.x === LAST;
    root.classList.toggle('lifted', done);
    ground(motion.x);
    const reel = done ? null : film;
    if (reel) reel.draw(state);
    return over ? over(now, reel, motion.x) : false;
  }
  function tick(now) {
    frame = 0;
    if (frozen) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - (before || now - 16.7)) / 1000));
    before = now;
    if (!start) start = now;
    state.t = (now - start) / 1000;
    const moving = motion.step(dt);
    if (moving) landed = now;
    state.since = moving ? 0 : (now - landed) / 1000;
    const more = paint(now);
    guard();
    if (Math.abs(motion.x - motion.to) < 0.02) address();
    if (moving || more || (film && motion.x < LAST && (state.since < settle || now < busy))) wake();
    else before = 0;
  }
  const wake = () => { if (!frame && !frozen && !signal.aborted) frame = requestAnimationFrame(tick); };
  const keep = (seconds) => { busy = Math.max(busy, performance.now() + seconds * 1000); wake(); };

  function go(n) {
    if (lifting) return;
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
  function lift() {
    if (lifting || motion.x === LAST) { motion.go(LAST); return wake(); }
    lifting = 1;
    stage.style.transition = 'opacity .28s';
    stage.style.opacity = 0;
    stage.style.pointerEvents = 'none';
    setTimeout(() => {
      if (signal.aborted) return;
      motion.x = motion.to = LAST;
      motion.v = motion.a = 0;
      lifting = 0;
      look.open = true;
      root.classList.add('opened');
      stage.style.transition = stage.style.opacity = '';
      guard();
      wake();
    }, 290);
  }

  function guard() {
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
  stage.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || zoomed() || lifting) return;
    if (finger !== null) { finger = null; thumb.up(e.timeStamp); return guard(); }
    finger = e.pointerId;
    thumb.down(e.clientX, e.clientY, e.timeStamp);
  }, { signal });
  addEventListener('pointermove', (e) => { if (e.pointerId === finger) thumb.move(e.clientX, e.clientY, e.timeStamp); }, { passive: true, signal });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (e.pointerId === finger) { finger = null; thumb.up(e.timeStamp); guard(); } }, { signal });
  page.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    pull = e.touches.length === 1 && below() && top() && !zoomed() ? { x: t.clientX, y: t.clientY, t: e.timeStamp, ours: undefined } : null;
  }, { passive: true, signal });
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
  for (const type of ['touchend', 'touchcancel']) page.addEventListener(type, (e) => {
    if (pull && pull.ours) thumb.up(e.timeStamp);
    pull = null;
    guard();
  }, { signal });

  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || zoomed() || typing(e.target)) return;
    const way = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key] || (e.key === ' ' && !e.target.closest('a,button,summary') ? (e.shiftKey ? -1 : 1) : 0);
    if (e.key === 'Home') { e.preventDefault(); return go(0); }
    if (e.key === 'End' && !below()) return go(LAST);
    if (!way || (below() && (way > 0 || !top()))) return;
    e.preventDefault();
    if (!e.repeat || Math.abs(motion.x - motion.to) < 0.03) push(way);
  }, { signal });
  document.addEventListener('focusin', (e) => {
    const n = scenes.findIndex((s) => s.contains(e.target));
    if (n >= 0) { if (motion.to !== n) go(n); } else if (page.contains(e.target) && !below()) lift();
  }, { signal });
  addEventListener('scroll', () => { if (!below() && !lifting && scrollY > 2 && !zoomed()) lift(); else guard(); }, { passive: true, signal });
  if (self.visualViewport) visualViewport.addEventListener('resize', () => {
    root.classList.toggle('zoomed', zoomed());
    if (!zoomed() && !below() && scrollY) scrollTo({ top: 0, behavior: 'instant' });
  }, { signal });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-scene]'), n = a ? names.indexOf(a.dataset.scene) : -1;
    if (n < 0 || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash !== (n ? '#' + names[n] : '')) history.pushState({ lid: n }, '', n ? '#' + names[n] : location.pathname + location.search);
    go(n);
  }, { signal });
  const wish = () => { const n = names.indexOf(location.hash.replace(/^#\/?/, '')); return n > 0 ? n : history.state && history.state.lid === LAST ? LAST : 0; };
  addEventListener('popstate', () => { const n = wish(); if (n === LAST) lift(); else go(n); }, { signal });
  function address() {
    const n = motion.to, want = n > 0 && n < LAST ? '#' + names[n] : '';
    if (location.hash === want && history.state && history.state.lid === n) return;
    history.replaceState({ ...history.state, lid: n }, '', want || location.pathname + location.search);
  }
  function fit() {
    if (signal.aborted) return;
    const width = stage.offsetWidth, height = stage.offsetHeight;
    Object.assign(state, { width, height, ratio: Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(5.2e6 / Math.max(1, width * height)))) });
    if (!fits(state)) return end();
    if (film && film.fit) film.fit(state);
    wake();
  }
  const eye = new ResizeObserver(fit);
  document.fonts.ready.then(fit);

  function end() {
    if (signal.aborted) return;
    const at = motion.to && scenes[motion.to];
    off.abort();
    eye.disconnect();
    cancelAnimationFrame(frame);
    removeEventListener('wheel', wheel);
    page.removeEventListener('touchmove', drag);
    for (const el of [stage, ...scenes]) el.style.cssText = '';
    for (const el of scenes) el.classList.remove('on');
    root.classList.remove('film', 'opened', 'lifted', 'zoomed');
    delete root.dataset.at;
    if (over) { motion.x = motion.to = LAST; over(0, null, LAST); }
    plainly();
    if (at) at.scrollIntoView({ behavior: 'instant' });
  }

  const first = scrollY > 2 ? LAST : wish();
  motion.x = motion.to = first;
  look.open = first === LAST;
  root.classList.toggle('opened', look.open);
  fit();
  if (!signal.aborted) { paint(performance.now()); guard(); eye.observe(stage); }
  return {
    motion, state, wake, keep, push, go, lift, end, signal, names, last: LAST,
    lay(next) { over = next; wake(); },
    slide(x) { if (below() || lifting) return; const to = clamp(x, 1, LAST - 1); motion.hold(to, clamp((to - motion.x) * 30, -4, 4)); wake(); },
    drop() { if (motion.held) motion.go(Math.round(motion.x)); wake(); },
    play(next, rest = 0) { film = next; settle = rest; start = before = 0; fit(); },
    seek(x, v = 0, t = 60, since = 99) { frozen = true; Object.assign(motion, { x, to: x, v, a: 0 }); state.t = t; state.since = since; paint(performance.now()); return true; },
    free() { frozen = false; motion.v = 0; wake(); },
  };
}
