function createHeader(bar, menus, { slide = null, go = null, drop = null, home = '' } = {}) {
  const off = new AbortController(), { signal } = off;
  const root = document.documentElement, $ = (s, e = bar) => e.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const low = matchMedia('(max-width: 1020px), (max-height: 500px)').matches, rtl = root.dir === 'rtl';
  const brand = $('.brand'), byline = $('.byline'), nav = $('.nav'), tongue = $('.langs-bar'), menu = $('.menu'), dock = $('.dock'), box = $('.menu-box'), place = $('.place'), PAD = 22, SUN = 18;
  const host = low ? dock : bar, links = [...(low ? box : nav).querySelectorAll(':scope > a')], names = links.map((a) => a.textContent.trim()), current = () => links.findIndex((a) => a.matches('[aria-current="page"],.here'));
  const rect = (el) => { const b = host.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }; };
  const around = (a, b) => { if (!b) return a; const x = Math.min(a.x, b.x); return { ...a, x, w: Math.max(a.x + a.w, b.x + b.w) - x }; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sky = document.createElement('span'), sun = document.createElement('i');
  sky.className = 'sky';
  sky.setAttribute('aria-hidden', 'true');
  sky.append(sun);
  host.append(sky);
  let small = false, at = null, vx = 0, goal = current(), up = goal < 0 ? 0 : 1, stops = [], word = null, held = null, drag = null, lit = -1, glass = null;
  if (low && goal >= 0) place.textContent = names[goal];

  function plan() {
    const b = host.getBoundingClientRect(), W = b.width, H = b.height, tight = low ? 46 : Math.round(H * .8), y = (H - tight) / 2, full = { x: 0, y: 0, w: W, h: H };
    const start = (to) => (rtl ? { x: W - to - PAD, y, w: to + PAD, h: tight } : { x: 0, y, w: to + PAD, h: tight }), finish = (from) => (rtl ? { x: 0, y, w: from + PAD, h: tight } : { x: from - PAD, y, w: W - from + PAD, h: tight });
    const near = (r) => (rtl ? r.x + r.w : r.x), first = rect(low ? $('.word') : nav), line = !!$('.nav .here[data-scene]'), lead = around(rect(brand), line && rect(byline)), tail = finish(near(first)), part = small && !drag ? tail : full;
    word = low && rect(place);
    stops = links.map((a, i) => {
      if (!low) { const r = rect(a); return r.x + r.w / 2; }
      const f = i / (links.length - 1), a0 = part.x + 34, a1 = part.x + part.w - 34;
      return rtl ? a1 - (a1 - a0) * f : a0 + (a1 - a0) * f;
    });
    if (low) return { full, parts: [part], opens: { y: -500, h: 560 }, reach: 620 };
    return { full, line, parts: small ? [tail, start(rtl ? W - lead.x : lead.x + lead.w)] : [full], apart: tail, opens: { y: 0, h: H + 440 }, reach: H + 440 };
  }
  function step(dt, { one, lens }) {
    let busy = false;
    const to = drag ? clamp(drag.x, Math.min(...stops), Math.max(...stops)) : stops[goal], floor = one.y + one.h;
    if (at === null || (up === 0 && !drag)) at = to ?? one.w / 2;
    if (to !== undefined) {
      const [stiff, damp] = drag ? [900, 60] : [110, 19];
      for (let left = dt / 1000; left > 0; left -= .008) { const h = Math.min(left, .008); vx += (stiff * (to - at) - damp * vx) * h; at += vx * h; }
      if (calm.matches || (Math.abs(to - at) < .1 && Math.abs(vx) < 2)) { at = to; vx = 0; } else busy = true;
    }
    const want = goal >= 0 || drag ? 1 : 0;
    up = calm.matches || Math.abs(want - up) < .004 ? want : up + (want - up) * (1 - Math.exp(-dt / 170));
    if (up !== want) busy = true;
    sky.style.transform = `translateY(${(floor - SUN - 1.2).toFixed(2)}px)`;
    sun.style.transform = `translate(${(at - SUN / 2).toFixed(2)}px,${(SUN * (1 - .48 * up)).toFixed(2)}px)`;
    lens.look.sunny = [at, floor, up];
    if (low) { const cut = rtl ? word.x + word.w - one.x - one.w + 16 : one.x + 16 - word.x; place.style.clipPath = cut > 0 ? (rtl ? `inset(0 ${cut.toFixed(1)}px 0 0)` : `inset(0 0 0 ${cut.toFixed(1)}px)`) : ''; }
    if (drag) light(choice());
    return busy;
  }
  const nearest = (x) => stops.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(stops[best] - x) ? i : best), 0);
  function choice() {
    const x = clamp(drag.x, Math.min(...stops), Math.max(...stops)), i = nearest(x), away = between(x) - drag.from;
    return i === drag.from && Math.abs(away) > .15 ? i + Math.sign(away) : i;
  }
  function light(i) {
    if (i === lit) return;
    if (!low) links.forEach((a, n) => a.classList.toggle('near', n === i));
    else say(i < 0 ? goal : i);
    lit = i;
  }
  function say(i) {
    const text = i < 0 ? home : names[i];
    if (place.textContent === text) return;
    place.textContent = text;
    if (!calm.matches) place.animate({ opacity: [0, 1] }, 240);
  }

  function track(e) {
    const b = host.getBoundingClientRect();
    if (e.type === 'pointerdown') {
      if (e.button || !e.isPrimary || (!low && Math.abs(e.clientX - b.left - at) > 30)) return;
      held = { id: e.pointerId, x: e.clientX, y: e.clientY };
      return;
    }
    if (!held || e.pointerId !== held.id) return;
    if (e.type === 'pointermove') {
      const dx = e.clientX - held.x, dy = e.clientY - held.y;
      if (!drag && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) { drag = { x: 0, from: goal }; host.setPointerCapture(e.pointerId); glass.split(); }
      if (!drag) { if (low && dy < -14 && !menu.open) { held = null; dodge(); menus.open(menu); } return; }
      drag.x = e.clientX - b.left;
      if (slide) slide(between(clamp(drag.x, Math.min(...stops), Math.max(...stops))));
      glass.wake();
      return;
    }
    const was = drag, i = was ? choice() : -1;
    held = null;
    if (!was) return;
    drag = null;
    setTimeout(() => light(-1), 0);
    if (e.type === 'pointerup' && i !== was.from) { goal = i; if (!go || !go(i, links[i])) links[i].click(); } else if (drop) drop();
    dodge();
    glass.split();
    glass.wake();
  }
  function dodge() {
    const stop = (c) => { c.preventDefault(); c.stopPropagation(); };
    addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', stop, { capture: true }), 80);
  }
  const between = (x) => { const list = rtl ? stops.map((s) => -s) : stops, v = rtl ? -x : x, n = Math.max(1, list.findIndex((s) => s >= v)); return n - 1 + clamp((v - list[n - 1]) / (list[n] - list[n - 1]), 0, 1); };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) host.addEventListener(t, track, { signal });
  for (const a of links) a.draggable = false;

  const show = (panel, stage = document.querySelector('.stage')) => { let whole = false; return (k, on, s) => {
    if (stage && low) stage.style.setProperty('--away', on ? Math.min(1, k * 1.6).toFixed(3) : Math.max(0, k * 2 - 1).toFixed(3));
    const t = clamp(on ? (k - .25) / .5 : (k - .7) / .3, 0, 1), f = s.full;
    whole = on && (whole || k >= .999);
    panel.style.opacity = whole ? 1 : t;
    panel.style.clipPath = whole ? '' : 'inset(' + [s.y - f.y, f.x + f.w - s.x - s.w, f.y + f.h - s.y - s.h, s.x - f.x].map((v) => Math.max(0, v + 3).toFixed(1) + 'px').join(' ') + ' round 24px)';
  }; };
  const parts = (d) => ({ panel: d.querySelector('.menu-box, ul'), button: $('summary', d) });
  function plainly(d) {
    const { panel } = parts(d), stage = document.querySelector('.stage');
    if (stage) stage.style.removeProperty('--away');
    d.classList.remove('going');
    panel.inert = false;
    panel.style.opacity = panel.style.clipPath = '';
  }
  const measured = (d) => () => { const { panel, button } = parts(d), s = rect($('.word', button) || button); return { seed: { x: s.x + 2, y: s.y + 2, w: s.w - 4, h: s.h - 4 }, full: rect(panel) }; };
  function unfold(d) {
    if (!glass.lens) return false;
    const { panel } = parts(d), fresh = !d.open, now = measured(d);
    d.classList.remove('going');
    panel.inert = false;
    d.open = true;
    if (fresh) panel.style.opacity = 0;
    glass.grow(now().seed, now().full, show(panel), now, panel);
    return true;
  }
  function fold(d) {
    const { panel } = parts(d);
    if (!glass.fold(() => { d.open = false; plainly(d); })) return false;
    d.classList.add('going');
    panel.inert = true;
    return true;
  }
  const take = (d) => glass.grow(null, rect(parts(d).panel), show(parts(d).panel), measured(d), parts(d).panel);
  bar.addEventListener('unfold', (e) => { if (unfold(e.target)) e.preventDefault(); }, { signal });
  bar.addEventListener('fold', (e) => { if (fold(e.target)) e.preventDefault(); }, { signal });
  bar.addEventListener('drop', (e) => { glass.clear(); plainly(e.target); }, { signal });
  bar.addEventListener('toggle', (e) => {
    const d = e.target, outer = d.closest('.menu, .langs-bar');
    if (!outer || !outer.open || outer.classList.contains('going')) return;
    if (d !== outer || !glass.shapes.three) take(outer);
  }, { capture: true, signal });
  glass = createGlass(host, { words: [low ? [] : [brand, byline], ...nav.querySelectorAll('a'), ...bar.querySelectorAll('.menu > summary > *, .langs-bar > summary > *')].filter((e) => !e.nodeType || host.contains(e)), plan, step });
  for (const d of menus.lists) if (d.open) take(d);
  const tuck = () => { const b = host.getBoundingClientRect(), w = $('.word').getBoundingClientRect(); host.style.setProperty('--gap', ((rtl ? b.right - w.right : w.left - b.left) - PAD).toFixed(1) + 'px'); };
  const eye = low && new ResizeObserver(tuck);
  if (eye) for (const el of [host, $('.word')]) eye.observe(el);
  const rolled = () => { const was = small; small = small ? scrollY > 40 : scrollY > 90; if (was !== small) { if (low) tuck(); host.classList.toggle('slim', small); glass.split(); } };
  addEventListener('scroll', rolled, { passive: true, signal });
  rolled();
  const point = (i, text = home) => {
    home = text;
    goal = i;
    if (low && i < 0) dock.style.removeProperty('--at');
    else if (low) dock.style.setProperty('--at', (i / (links.length - 1)).toFixed(4));
    if (!drag) { light(-1); if (low) say(goal); }
    glass.wake();
  };
  return { glass, names, end() { off.abort(); if (eye) eye.disconnect(); host.classList.remove('slim'); glass.end(); sky.remove(); place.style.clipPath = ''; }, at(name) { point(links.findIndex((a) => name && a.dataset.scene === name)); glass.split(); },
    aim(url) { const i = links.findIndex((a) => a.pathname === url.pathname && a.hash === url.hash); point(i, i < 0 ? place.textContent : home); },
    turn(text) { point(current(), text); if (!low) place.textContent = text; glass.turn(); rolled(); },
    get state() { return { at, up, goal, small, stops, drag }; } };
}
