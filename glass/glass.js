function createGlass(host, { words = [], main, menu = null, lazy = false } = {}) {
  const plain = matchMedia('(prefers-contrast: more), (prefers-reduced-transparency: reduce), (forced-colors: active)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const PAGE = 'main,footer,.foot', toward = (a, b, k, near = .004) => (Math.abs(b - a) < near ? b : b + (a - b) * k);
  const items = words.map((el) => ({ el, night: 0, a: 0, b: 0, here: false }));
  let echo = null, lens = null, page = null, film = null, frame = 0, last = 0, y = scrollY, speed = 0, calmer = 0, stale = true, restless = 0, settle = 0, touch = 0, want = 0, where = [0, 0], light = -2.2, asked = 0, waiting = false, heard = false, idle = 0;
  let one = null, two = null, open = false, grown = 0, formed = 1, form = 1, onclosed = null, sized = false;
  const goal = new Float32Array(24);

  const glide = (s, to, dt, stiff, damp) => {
    let left = dt, still = true;
    while (left > 0) {
      const h = Math.min(left, .008);
      left -= h;
      for (const k of ['x', 'y', 'w', 'h']) {
        s.v[k] += (stiff * (to[k] - s[k]) - damp * s.v[k]) * h;
        s[k] += s.v[k] * h;
      }
    }
    for (const k of ['x', 'y', 'w', 'h']) if (Math.abs(to[k] - s[k]) > .15 || Math.abs(s.v[k]) > 4) still = false;
    if (still || calm.matches) { Object.assign(s, to); s.v = { x: 0, y: 0, w: 0, h: 0 }; return true; }
    return false;
  };
  const shape = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, v: { x: 0, y: 0, w: 0, h: 0 } });

  function begin() {
    if (plain.matches) return;
    if (!film && !page) {
      echo = createEcho({ ready: change });
      page = createLens({ host, echo, reach: menu ? menu.up + menu.down + host.offsetHeight : 0 });
      if (page) page.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); drop(); });
    }
    use(film ? film.lens : page);
  }
  function use(next) {
    if (next && lens) next.look.tones.set(lens.look.tones);
    if (page) page.canvas.style.visibility = next === page ? '' : 'hidden';
    lens = next;
    host.classList.toggle('glassy', !!lens);
    if (lens) place();
  }
  function drop() {
    if (!page) return;
    page.canvas.remove();
    echo.canvas.remove();
    if (lens === page) use(null);
    page = echo = null;
  }
  function end() {
    use(null);
    drop();
  }
  function place() {
    if (!lens) return;
    const b = host.getBoundingClientRect(), target = main ? main() : { x: 0, y: 0, w: b.width, h: b.height };
    if (!one) one = shape(target);
    one.to = target;
    for (const i of items) {
      const r = i.el.getBoundingClientRect();
      i.here = r.width > 0;
      i.a = (r.left - b.left - target.x) / target.w * 24;
      i.b = (r.right - b.left - target.x) / target.w * 24;
    }
    sized = true;
    change();
  }
  function extent() {
    const t = one.to;
    let area = { x: Math.min(one.x, t.x), y: Math.min(one.y, t.y), r: Math.max(one.x + one.w, t.x + t.w), b: Math.max(one.y + one.h, t.y + t.h) };
    if (two) for (const s of [two, two.to]) area = { x: Math.min(area.x, s.x), y: Math.min(area.y, s.y), r: Math.max(area.r, s.x + s.w), b: Math.max(area.b, s.y + s.h) };
    lens.measure({ x: Math.floor(area.x), y: Math.floor(area.y), w: Math.ceil(area.r) - Math.floor(area.x), h: Math.ceil(area.b) - Math.floor(area.y) });
  }
  function change() { stale = true; wake(); }

  function judge(seen) {
    for (const i of items) {
      if (!i.here) continue;
      let sum = 0, n = 0;
      for (let c = Math.max(0, Math.floor(i.a)); c < Math.min(24, Math.ceil(i.b)); c++) { const w = Math.min(c + 1, i.b) - Math.max(c, i.a); sum += seen[c] * w; n += w; }
      const v = n ? sum / n : 1, night = i.night ? (v > .56 ? 0 : 1) : (v < .43 ? 1 : 0);
      if (night !== i.night) { i.night = night; i.el.toggleAttribute('data-night', !!night); }
    }
    for (let c = 0; c < 24; c++) {
      let best = 1e9, night = 0;
      for (const i of items) { if (!i.here) continue; const far = Math.max(i.a - c - .5, c + .5 - i.b, 0); if (far < best) { best = far; night = i.night; } }
      goal[c] = night;
    }
  }

  function tick(now) {
    frame = 0;
    if (!lens) return false;
    const dt = Math.min(50, now - last || 16), next = scrollY, v = (next - y) / dt * 1000;
    last = now;
    speed = toward(speed, v, Math.exp(-dt / 60));
    y = next;
    let busy = !glide(one, one.to, dt / 1000, 420, 36);
    if (two) {
      const still = glide(two, two.to, dt / 1000, open ? 170 : 420, open ? 20.5 : 40), all = Math.hypot(two.to.w - two.w, two.to.h - two.h), span = Math.hypot(two.full.w - two.seed.w, two.full.h - two.seed.h) || 1;
      grown = open ? 1 - Math.min(1, all / span) : Math.min(1, all / span);
      two.r = Math.min(two.h / 2, two.w / 2, 27);
      two.join = 24 * (1 - grown * grown);
      if (menu.show) menu.show(grown, open, two);
      if (!still) busy = true;
      else if (!open) { two = null; grown = 0; sized = true; if (onclosed) onclosed(); onclosed = null; }
      else if (two.join) { two.join = 0; busy = true; }
    }
    one.r = Math.min(one.h / 2, 34);
    if (sized) { extent(); sized = false; }
    if (stale) { if (echo) echo.forget(); lens.forget(); stale = false; }
    lens.fill(Math.sign(v));
    const L = lens.look, fast = Math.min(1, Math.max(0, (Math.abs(speed) - 500) / 1800));
    calmer = toward(calmer, fast, Math.exp(-dt / (fast > calmer ? 60 : 160)));
    touch = toward(touch, want, Math.exp(-dt / (want ? 70 : 220)));
    form = calm.matches ? formed : Math.abs(formed - form) < .01 ? formed : form + Math.sign(formed - form) * dt / (formed ? 420 : 240);
    light = calm.matches ? -2.2 : -2.2 + Math.sin(next / 520) * .5 + (where[0] / Math.max(1, one.w) - .5) * .5 * touch;
    for (let c = 0; c < 24; c++) { const t = toward(L.tones[c], goal[c], Math.exp(-dt / 70)); if (t !== goal[c]) busy = true; L.tones[c] = t; }
    Object.assign(L, { calmer, touch: [where[0], where[1], touch], light, form, thicker: 1 + .3 * grown, heavy: grown });
    const ask = now - asked > 90;
    lens.draw(one, two, ask);
    if (ask || waiting) { const seen = lens.sense(); waiting = !seen; if (ask) asked = now; if (seen) { judge(seen); heard = true; } }
    if (v || Math.abs(speed) > 1) settle = now;
    busy = busy || calmer || form !== formed || touch !== want || !heard;
    if (film) return busy;
    if (busy || now - settle < 240) wake();
    else early();
    return busy;
  }
  function early() {
    clearTimeout(idle);
    const t = echo.tile, tall = document.documentElement.scrollHeight, at = Math.floor(scrollY / t), queue = [];
    for (let i = 1; i <= 16; i++) { queue.push(at + i); if (i < 4) queue.push(at - i); }
    const next = () => { if (lens && menu && !two && lens.ahead(-menu.up, host.offsetHeight + menu.down)) { idle = setTimeout(next, 40); return; } while (echo && queue.length) { const i = queue.shift(); if (i >= 0 && i * t < tall && echo.gather(i)) { idle = setTimeout(next, 24); return; } } };
    idle = setTimeout(next, 60);
  }
  function wake() {
    if (film) return film.wake();
    if (frame || !lens) return;
    if (!last || performance.now() - last > 100) last = performance.now() - 16;
    frame = requestAnimationFrame(tick);
  }

  const near = (el) => { if (!one) return false; const b = host.getBoundingClientRect(), r = el.getBoundingClientRect(), low = Math.max(one.y + one.h, two ? two.y + two.h : -1e4), high = Math.min(one.y, two ? two.y : 1e4); return r.top < b.top + low && r.bottom > b.top + high; };
  const eye = new MutationObserver((list) => { if (!stale && page && list.some((m) => near(m.target.nodeType === 1 ? m.target : m.target.parentElement || document.body))) change(); else if (echo) echo.forget(); });
  for (const el of document.querySelectorAll(PAGE)) eye.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'open', 'hidden', 'src', 'srcset', 'aria-expanded', 'aria-pressed', 'checked', 'value'] });
  const lively = () => { if (!restless || !lens) return; const now = performance.now(); if (now > restless) { restless = 0; return change(); } change(); setTimeout(lively, 66); };
  for (const t of ['transitionrun', 'animationstart']) document.addEventListener(t, (e) => { if (!lens || host.contains(e.target) || !near(e.target)) return; const was = restless; restless = performance.now() + 900; if (!was) lively(); });
  addEventListener('load', change, true);
  addEventListener('input', change, true);
  addEventListener('scroll', wake, { passive: true });
  addEventListener('pageshow', (e) => { if (e.persisted) change(); });
  new ResizeObserver(place).observe(host);
  new ResizeObserver(change).observe(document.body);
  plain.addEventListener('change', () => { plain.matches ? end() : begin(); });
  document.fonts.ready.then(place);
  const point = (e) => { const b = host.getBoundingClientRect(); where = [e.clientX - b.left, e.clientY - b.top]; };
  host.addEventListener('pointermove', (e) => { point(e); if (e.pointerType === 'mouse') want = .5; wake(); }, { passive: true });
  host.addEventListener('pointerdown', (e) => { point(e); want = 1; wake(); }, { passive: true });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) host.addEventListener(t, (e) => { want = t === 'pointerup' && e.pointerType === 'mouse' ? .5 : 0; wake(); }, { passive: true });
  if (!lazy) begin();
  return {
    begin, end, place, wake, change,
    run: tick,
    attach(filmLens, wakeFilm) { film = { lens: filmLens, wake: wakeFilm }; begin(); },
    release() { film = null; last = 0; begin(); },
    get lens() { return lens; },
    form(on) { formed = on ? 1 : 0; wake(); },
    set(v) { form = formed = v; wake(); },
    grow(seed, full) {
      if (!lens) return false;
      open = true;
      onclosed = null;
      if (!two) two = shape(seed);
      Object.assign(two, { to: full, full, seed });
      sized = true;
      wake();
      return true;
    },
    fold(done) {
      if (!lens || !two) return false;
      open = false;
      two.to = two.seed;
      onclosed = done;
      wake();
      return true;
    },
  };
}
