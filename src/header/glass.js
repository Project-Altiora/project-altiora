function createGlass(host, { words = [], plan, lazy = false, step = null } = {}) {
  const plain = matchMedia('(prefers-contrast: more), (prefers-reduced-transparency: reduce), (forced-colors: active)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const off = new AbortController(), { signal } = off, reels = new WeakMap(), KEYS = ['x', 'y', 'w', 'h'], NONE = { x: 0, y: 0, w: 0, h: 0 };
  const toward = (a, b, k, near = .004) => (Math.abs(b - a) < near ? b : b + (a - b) * k);
  const items = words.flatMap((kin) => [].concat(kin).map((el, n) => ({ el, kin, low: n > 0, night: 0, next: 0, a: 0, b: 0, here: false }))), goal = new Float32Array(GLASS_COLS * 2);
  let echo = null, lens = null, page = null, film = null, reel = null, frame = 0, last = 0, y = scrollY, speed = 0, calmer = 0, stale = true, restless = 0, late = 0, stirred = 0, cost = 2, painted = 0, settle = 0, touch = 0, want = 0, where = [0, 0], light = -2.2, asked = 0, waiting = false, heard = false, since = 0, spot = 0, idle = 0, lost = 0;
  let veil = null, kept = [], P = null, area = null, one = null, two = null, three = null, open = false, grown = 0, deep = 0, formed = 1, form = 1, onclosed = null, gone = null, sized = false, forward = true;

  const shape = (r) => ({ ...r, r: Math.min(r.h / 2, r.w / 2, 34), join: 0, v: { ...NONE }, to: r });
  const right = (s) => s.x + s.w;
  const same = (a, b) => KEYS.every((k) => Math.abs(a[k] - b[k]) < .5);
  function glide(s, dt, stiff, damp) {
    for (let left = dt; left > 0; left -= .008) {
      const h = Math.min(left, .008);
      for (const k of KEYS) {
        s.v[k] += (stiff * (s.to[k] - s[k]) - damp * s.v[k]) * h;
        s[k] += s.v[k] * h;
      }
    }
    if (!calm.matches && KEYS.some((k) => Math.abs(s.to[k] - s[k]) > .15 || Math.abs(s.v[k]) > 4)) return false;
    for (const k of KEYS) { s[k] = s.to[k]; s.v[k] = 0; }
    return true;
  }

  const hear = () => (echo ||= createEcho({ ready: change }));
  function ready() {
    if (page || plain.matches || signal.aborted) return;
    page = createLens({ host, echo: hear(), reach: plan().reach || 0 });
    if (!page) return;
    page.canvas.style.visibility = 'hidden';
    page.hold(kept);
    page.canvas.addEventListener('webglcontextlost', () => { lost++; drop(); setTimeout(back, 1200); });
  }
  function begin() {
    if (plain.matches || signal.aborted) return;
    if (reel) {
      if (!reels.has(reel.gl)) reels.set(reel.gl, createFilmLens(reel.gl, host, {}, hear()));
      film = reels.get(reel.gl);
    } else { film = null; ready(); }
    use(film || page);
  }
  function use(next) {
    if (next === lens) return;
    if (next && lens) { next.look.tones.set(lens.look.tones); next.look.second = lens.look.second; }
    if (page) page.canvas.style.visibility = next === page ? '' : 'hidden';
    lens = next;
    waiting = heard = false;
    host.classList.toggle('glassy', !!lens);
    if (lens) place(true);
  }
  function back() {
    if (!page && !reel && !document.hidden && lost < 4) begin();
  }
  function finish() {
    if (!three) return;
    const s = three, done = onclosed;
    clear();
    if (done) done();
    else if (s.show) s.show(1, true, { ...s.full, full: s.full });
  }
  function clear() {
    three = onclosed = null;
    grown = 0;
    sized = true;
  }
  function drop() {
    if (!page) return;
    if (lens === page) { finish(); use(null); }
    page.canvas.remove();
    page = null;
  }
  function rest() {
    finish();
    use(null);
    drop();
    if (echo) echo.canvas.remove();
    echo = film = null;
  }
  function end() {
    off.abort();
    for (const o of eyes) o.disconnect();
    clearTimeout(idle);
    cancelAnimationFrame(frame);
    rest();
    host.classList.remove('glassy');
    for (const i of items) i.el.removeAttribute('data-night');
  }

  function place(still) {
    if (!lens) return;
    P = plan();
    const b = host.getBoundingClientRect();
    for (const i of items) {
      const r = i.el.getBoundingClientRect();
      i.here = r.width > 0 && (!i.low || P.line);
      i.a = (r.left - b.left - P.full.x) / P.full.w * GLASS_COLS;
      i.b = (r.right - b.left - P.full.x) / P.full.w * GLASS_COLS;
    }
    if (!one) { one = shape(calm.matches ? P.parts[0] : P.from || P.parts[0]); if (P.parts[1]) two = shape(P.parts[1]); }
    if (three && open && three.again) { const n = three.again(); if (!same(n.full, three.full)) { Object.assign(three, n.full, { to: n.full, full: n.full, seed: n.seed, v: { ...NONE } }); } }
    aim();
    sized = true;
    if (still !== true) stale = true;
    wake();
  }
  function aim() {
    const [a, b] = P.parts;
    if (!b && !two) { one.to = a; return; }
    const far = b || two.aim, before = far.x + far.w / 2 < (P.apart || a).x + (P.apart || a).w / 2, r = P.full.h / 2, cut = before ? (right(far) + (P.apart || a).x) / 2 : (right(P.apart || a) + far.x) / 2;
    forward = before;
    if (!two) {
      const halves = [{ ...one, x: cut - r, w: right(one) - cut + r }, { ...one, w: cut + r - one.x }];
      const [main, other] = before ? halves : halves.reverse(), v = one.v;
      one = { ...shape(main), v: { ...v } };
      two = { ...shape(other), v: { ...v } };
    }
    if (b) { two.aim = b; two.to = b; one.to = a; two.whole = false; return; }
    const halves = [{ ...a, x: cut - r, w: right(a) - cut + r }, { ...a, w: cut + r - a.x }], [main, other] = before ? halves : halves.reverse();
    one.to = main;
    two.to = other;
    two.whole = a;
  }
  function extent() {
    let { x, y, w, h } = P.most || P.full, r = x + w, b = y + h;
    if (three) for (const s of [three, three.to]) { x = Math.min(x, s.x); y = Math.min(y, s.y); r = Math.max(r, right(s)); b = Math.max(b, s.y + s.h); }
    x = Math.floor(x); y = Math.floor(y);
    area = { x, y, w: Math.ceil(r) - x, h: Math.ceil(b) - y };
    lens.measure(area);
  }
  function change() { if (!stale) late = 1; stale = true; wake(); }

  function judge(seen) {
    if (three && seen.deep !== null) {
      const night = deep ? (seen.deep > .6 ? 0 : 1) : (seen.deep < .46 ? 1 : 0);
      if (three.el) three.el.toggleAttribute('data-night', !!night);
      if (three.first && grown < .5) { three.first = false; lens.look.second = night; }
      deep = night;
    }
    const live = items.filter((i) => i.here), together = P.full.w < 480, reach = 48 * GLASS_COLS / P.full.w, tall = live.filter((i) => Array.isArray(i.kin));
    for (const i of live) {
      i.sum = i.n = 0;
      for (let c = Math.max(0, Math.floor(i.a)); c < Math.min(GLASS_COLS, Math.ceil(i.b)); c++) { const w = Math.min(c + 1, i.b) - Math.max(c, i.a); i.sum += seen[c] * w; i.n += w; }
    }
    for (const i of live) {
      const of = together ? live : live.filter((o) => o.kin === i.kin), n = of.reduce((s, o) => s + o.n, 0), v = n ? of.reduce((s, o) => s + o.sum, 0) / n : 1, was = of[0].night, night = was ? (v > .56 ? 0 : 1) : (v < .43 ? 1 : 0);
      i.next = night;
    }
    for (const i of items) {
      if (i.low && !i.here) i.next = (live.find((o) => o.kin === i.kin) || i).next;
      if (i.next !== i.night) { i.night = i.next; i.el.toggleAttribute('data-night', !!i.night); }
    }
    for (let c = 0; c < GLASS_COLS; c++) {
      let best = 1e9, night = 0;
      for (const i of live) { const far = Math.max(i.a - c - .5, c + .5 - i.b, 0); if (far < best) { best = far; night = i.night; } }
      const s = together ? 1 : Math.min(1, Math.max(0, 1 - (best - 1) / reach)), away = Math.min(1, ...tall.map((i) => Math.max(i.a - c - .5, c + .5 - i.b, 0) / reach));
      goal[c * 2] = night;
      goal[c * 2 + 1] = s * s * (3 - 2 * s) + Math.max(0, 1 - away * 3);
    }
  }

  function flow(dt) {
    let busy = !glide(one, dt, 95, 16.5);
    if (two) {
      const still = glide(two, dt, 95, 16.5), [a, b] = forward ? [two, one] : [one, two], gap = b.x - right(a), r = P.full.h / 2, t = Math.min(1, Math.max(0, (gap / r + 1.7) / 1.4));
      two.r = Math.min(two.h / 2, two.w / 2, 34);
      two.join = 26 * t * t * (3 - 2 * t);
      if (!still || busy) busy = true;
      else if (two.whole) { one = { ...shape(two.whole) }; two = null; }
    }
    one.r = Math.min(one.h / 2, one.w / 2, 34);
    if (three) {
      const still = glide(three, dt, open ? 170 : 420, open ? 20.5 : 40), all = Math.hypot(three.to.w - three.w, three.to.h - three.h), span = Math.hypot(three.full.w - three.seed.w, three.full.h - three.seed.h) || 1;
      grown = open ? 1 - Math.min(1, all / span) : Math.min(1, all / span);
      three.r = Math.min(three.h / 2, three.w / 2, 27);
      three.join = 24 * (1 - grown * grown);
      if (three.show) three.show(grown, open, three);
      if (!still) busy = true;
      else if (!open) { three = null; grown = 0; sized = true; if (onclosed) onclosed(); onclosed = null; }
      else if (three.join) { three.join = 0; busy = true; }
    }
    return busy;
  }

  function tick(now, below = false, at = 0) {
    frame = 0;
    clearTimeout(idle);
    if (!lens) return false;
    const dt = Math.min(100, Math.max(1, now - last)), next = scrollY, v = (next - y) / dt * 1000;
    last = now;
    speed = toward(speed, v, Math.exp(-dt / 60));
    y = next;
    let busy = flow(dt / 1000);
    const other = sized || at !== spot;
    spot = at;
    if (sized) { extent(); sized = false; } else lens.at();
    const over = veil && !film ? veil() : null, soon = stale && late, strip = lens.strip(), stir = soon ? stirred : strip && !over ? echo.heed(...strip) : 0, anew = !soon && (stale || stir > 1);
    if (anew) { for (const e of [echo, page, film]) if (e) e.forget(); stale = false; }
    late = 0;
    lens.look.below = below;
    if (!over || !over.full) {
      const start = performance.now(), live = stir ? start - painted > 3 * cost : stirred;
      lens.fill(Math.sign(v), live);
      if (live && !anew) { painted = performance.now(); cost += (painted - start - cost) * .3; }
    }
    if (other || v || anew || stir || stirred) { since = now; heard = false; }
    if (stir || stirred) busy = true;
    stirred = stir;
    const L = lens.look, fast = Math.min(1, Math.max(0, (Math.abs(speed) - 500) / 1800));
    calmer = toward(calmer, fast, Math.exp(-dt / (fast > calmer ? 60 : 160)));
    touch = toward(touch, want, Math.exp(-dt / (want ? 70 : 220)));
    form = calm.matches ? formed : formed > form ? Math.min(formed, form + dt / 420) : Math.max(formed, form - dt / 260);
    light = calm.matches ? -2.2 : -2.2 + Math.sin(next / 520) * .5 + (where[0] / Math.max(1, P.full.w) - .5) * .5 * touch;
    for (let c = 0; c < GLASS_COLS * 2; c++) { const t = toward(L.tones[c], goal[c], Math.exp(-dt / 70)); if (t !== goal[c]) busy = true; L.tones[c] = t; }
    if (three) { const t = toward(L.second, deep, Math.exp(-dt / 70)); if (t !== deep) busy = true; L.second = t; }
    Object.assign(L, { calmer, touch: [where[0], where[1], touch], light, form, thicker: 1 + .3 * grown, heavy: grown });
    if (step && step(dt, { one, two, three, lens })) busy = true;
    const ask = !waiting && now - asked > 90;
    lens.draw(P.full, [one, two, three], ask, over);
    if (ask) asked = now;
    if (ask || waiting) { const seen = lens.sense(); waiting = !seen; if (seen) { judge(seen); heard = asked >= since; } }
    if (waiting && now - asked > 3000) { waiting = false; heard = true; }
    if (v || anew || Math.abs(speed) > 1) settle = now;
    busy = busy || stale || !!over || calmer || form !== formed || touch !== want || waiting || !heard;
    if (!form && !formed && gone) { const f = gone; gone = null; f(); }
    if (!film && (busy || now - settle < 240)) wake();
    else if (!busy) early();
    return busy;
  }
  function early() {
    if (film) return void (idle = setTimeout(warm, 320, 0));
    const t = echo.tile, tall = document.documentElement.scrollHeight, at = Math.floor((scrollY + host.getBoundingClientRect().top) / t), queue = [], span = P.opens;
    for (let i = 1; i <= 16; i++) { queue.push(at + i); if (i < 4) queue.push(at - i); }
    const next = () => { if (lens && span && !three && lens.ahead(span.y, span.y + span.h)) { idle = setTimeout(next, 40); return; } while (echo && queue.length) { const i = queue.shift(); if (i >= 0 && i * t < tall && echo.gather(i)) { idle = setTimeout(next, 24); return; } } };
    idle = setTimeout(next, 60);
  }
  function warm(step) {
    if (!film || lens !== film || three) return;
    if (!step) ready();
    else if (!page) return;
    else if (step === 1) { page.measure(area); page.fill(); }
    else if (step === 2) { Object.assign(page.look, { form, thicker: 1, heavy: 0, tones: page.look.tones }); page.draw(P.full, [one, two, three], false); }
    else return void film.ready();
    idle = setTimeout(warm, 60, step + 1);
  }
  function wake() {
    if (film) return reel.wake();
    if (frame || !lens) return;
    if (!last || performance.now() - last > 100) last = performance.now() - 16;
    frame = requestAnimationFrame(tick);
  }

  const near = (el) => { if (!one) return false; const b = host.getBoundingClientRect(), r = el.getBoundingClientRect(), all = [one, two, three].filter(Boolean); return all.some((s) => r.top < b.top + s.y + s.h && r.bottom > b.top + s.y && r.left < b.left + right(s) && r.right > b.left + s.x); };
  const eye = new MutationObserver((list) => { if (!stale && page && list.some((m) => near(m.target.nodeType === 1 ? m.target : m.target.parentElement || document.body))) change(); else if (echo) echo.forget(); });
  function turn() {
    eye.disconnect();
    for (const el of document.querySelectorAll(document.querySelector('.film .stage') ? '.page,.foot' : 'main,footer')) eye.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'open', 'hidden', 'src', 'srcset', 'aria-expanded', 'aria-pressed', 'checked', 'value'] });
    change();
  }
  turn();
  const lively = () => { if (!restless || !lens) return; const now = performance.now(); if (now > restless) { restless = 0; return change(); } change(); setTimeout(lively, 66); };
  for (const t of ['transitionrun', 'animationstart']) document.addEventListener(t, (e) => {
    if (!lens || host.contains(e.target) || !near(e.target)) return;
    wake();
    if (!/color|background|shadow/.test(e.propertyName) || e.target.offsetWidth < 40) return;
    const was = restless;
    restless = performance.now() + 900;
    if (!was) lively();
  }, { signal });
  addEventListener('load', change, { capture: true, signal });
  addEventListener('input', change, { capture: true, signal });
  addEventListener('scroll', wake, { passive: true, signal });
  addEventListener('resize', place, { signal });
  addEventListener('pageshow', (e) => { if (e.persisted) change(); }, { signal });
  const eyes = [eye, new ResizeObserver(place), new ResizeObserver(change)];
  eyes[1].observe(host);
  eyes[2].observe(document.body);
  document.addEventListener('visibilitychange', back, { signal });
  plain.addEventListener('change', () => { plain.matches ? rest() : begin(); }, { signal });
  document.fonts.ready.then(place);
  const point = (e) => { const b = host.getBoundingClientRect(); where = [e.clientX - b.left, e.clientY - b.top]; };
  host.addEventListener('pointermove', (e) => { point(e); if (e.pointerType === 'mouse') want = .5; wake(); }, { passive: true, signal });
  host.addEventListener('pointerdown', (e) => { point(e); want = 1; wake(); }, { passive: true, signal });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) host.addEventListener(t, (e) => { want = t === 'pointerup' && e.pointerType === 'mouse' ? .5 : 0; wake(); }, { passive: true, signal });
  if (!lazy) begin();
  return {
    begin, rest, end, place, wake, change, turn,
    run: tick,
    attach(gl, wakeFilm) { reel = { gl, wake: wakeFilm }; begin(); },
    release() { reel = film = null; last = 0; begin(); wake(); },
    hush() { reel = film = null; use(null); },
    meet(gl) { if (!plain.matches && !reels.has(gl)) reels.set(gl, createFilmLens(gl, host, {}, hear())); },
    hold(images) { kept = images; if (page) page.hold(images); },
    veil(next) { veil = next; if (!veil && page) { page.under(null); page.hold(kept); } wake(); },
    under(canvas, clear) { if (!page || lens !== page) return; if (sized) { extent(); sized = false; } page.under(canvas, clear); wake(); },
    get lens() { return lens; },
    get shown() { return form; },
    get shapes() { return { one, two, three }; },
    form(on, then) { formed = on ? 1 : 0; gone = then; if (P && P.from) { if (on && !form) one = null; else if (!on) one.to = P.from; } on ? place() : wake(); },
    set(v) { form = formed = v; wake(); },
    split() { if (!lens) return; P = plan(); for (const i of items) if (i.low && i.here !== !!P.line) { i.here = !!P.line; heard = false; wake(); } const [a, b] = P.parts, other = two && !two.whole && two.to; if (!same(one.to, a) || (b ? !other || !same(other, b) : other)) { aim(); wake(); } },
    grow(seed, full, show, again = null, el = null) {
      if (!lens) return false;
      open = true;
      onclosed = null;
      if (!three) { three = shape(seed || full); three.first = true; }
      Object.assign(three, { el, to: full, full, seed: seed || three.seed || { x: full.x + full.w / 2, y: full.y, w: 1, h: 1 }, show, again });
      sized = true;
      wake();
      return true;
    },
    clear() { clear(); wake(); },
    fold(done) {
      if (!lens || !three) return false;
      open = false;
      three.to = three.seed;
      onclosed = done;
      wake();
      return true;
    },
  };
}
