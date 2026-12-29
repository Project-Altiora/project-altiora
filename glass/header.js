function createHeader(bar, { slide = null, go = null } = {}) {
  const root = document.documentElement, $ = (s, e = bar) => e.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const low = matchMedia('(max-width: 700px)').matches, slim = matchMedia('(max-width: 1020px), (max-height: 500px)').matches, rtl = root.dir === 'rtl';
  const brand = $('.brand'), nav = $('.nav'), tongue = $('.langs-bar'), menu = $('.menu'), dock = $('.dock'), box = $('.menu-box'), place = $('.place'), PAD = 22, SUN = 18;
  const host = low ? dock : bar, links = [...(slim ? box : nav).querySelectorAll(':scope > a')], names = links.map((a) => a.textContent.trim());
  const rect = (el) => { const b = host.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }; };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sky = document.createElement('span'), sun = document.createElement('i'), home = place ? place.textContent : '';
  sky.className = 'sky';
  sky.setAttribute('aria-hidden', 'true');
  sky.append(sun);
  host.append(sky);
  let small = false, at = null, vx = 0, up = 0, goal = links.findIndex((a) => a.matches('[aria-current="page"],.here')), stops = [], word = null, held = null, drag = null, lit = -1, glass = null;

  function plan() {
    const b = host.getBoundingClientRect(), W = b.width, H = b.height, tight = low ? 46 : Math.round(H * .8), y = (H - tight) / 2, full = { x: 0, y: 0, w: W, h: H };
    const start = (to) => (rtl ? { x: W - to - PAD, y, w: to + PAD, h: tight } : { x: 0, y, w: to + PAD, h: tight }), finish = (from) => (rtl ? { x: 0, y, w: from + PAD, h: tight } : { x: from - PAD, y, w: W - from + PAD, h: tight });
    const near = (r) => (rtl ? r.x + r.w : r.x), first = rect(low ? $('.word') : slim ? $('summary', menu) : nav), lead = rect(brand), tail = finish(near(first)), part = small && !drag ? tail : full;
    word = place && rect(place);
    stops = links.map((a, i) => {
      if (!slim) { const r = rect(a); return r.x + r.w / 2; }
      const f = i / (links.length - 1), a0 = part.x + 34, a1 = part.x + part.w - 34;
      return rtl ? a1 - (a1 - a0) * f : a0 + (a1 - a0) * f;
    });
    const opens = low ? { y: -500, h: 560 } : { y: 0, h: H + 440 };
    if (low) return { full, parts: [part], opens, reach: 620 };
    return { full, parts: small ? [tail, start(rtl ? W - lead.x : lead.x + lead.w)] : [full], apart: tail, opens, reach: H + 440 };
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
    if (place) { const cut = rtl ? word.x + word.w - one.x - one.w + 16 : one.x + 16 - word.x; place.style.clipPath = cut > 0 ? (rtl ? `inset(0 ${cut.toFixed(1)}px 0 0)` : `inset(0 0 0 ${cut.toFixed(1)}px)`) : ''; }
    if (drag) light(nearest(at));
    return busy;
  }
  const nearest = (x) => stops.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(stops[best] - x) ? i : best), 0);
  function light(i) {
    if (i === lit) return;
    if (!slim) links.forEach((a, n) => a.classList.toggle('near', n === i));
    else if (place) place.textContent = i < 0 ? names[goal] || home : names[i];
    lit = i;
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
      if (!drag && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) { drag = { x: 0 }; host.setPointerCapture(e.pointerId); glass.split(); }
      if (!drag) { if (low && dy < -14 && !menu.open) { held = null; open(); } return; }
      drag.x = e.clientX - b.left;
      if (slide) slide(between(clamp(drag.x, Math.min(...stops), Math.max(...stops))));
      glass.wake();
      return;
    }
    const was = drag, i = was ? nearest(at) : -1;
    held = null;
    if (!was) return;
    drag = null;
    addEventListener('click', (c) => { c.preventDefault(); c.stopPropagation(); }, { capture: true, once: true });
    setTimeout(() => light(-1), 0);
    if (e.type === 'pointerup' && i !== goal) { goal = i; if (!go || !go(i, links[i])) links[i].click(); }
    glass.split();
    glass.wake();
  }
  const between = (x) => { const list = rtl ? stops.map((s) => -s) : stops, v = rtl ? -x : x, n = Math.max(1, list.findIndex((s) => s >= v)); return n - 1 + clamp((v - list[n - 1]) / (list[n] - list[n - 1]), 0, 1); };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) host.addEventListener(t, track);
  for (const a of links) a.draggable = false;

  const list = () => (slim ? { d: menu, panel: box, button: $('summary', menu) } : { d: tongue, panel: $('ul', tongue), button: $('summary', tongue) });
  const show = (panel) => (k, on, s) => {
    const t = clamp(on ? (k - .25) / .5 : (k - .7) / .3, 0, 1), f = s.full;
    panel.style.opacity = t;
    panel.style.clipPath = k >= .999 ? '' : 'inset(' + [s.y - f.y, f.x + f.w - s.x - s.w, f.y + f.h - s.y - s.h, s.x - f.x].map((v) => Math.max(0, v + 3).toFixed(1) + 'px').join(' ') + ' round 24px)';
  };
  function open() {
    const { d, panel, button } = list(), s = rect($('.word', button) || button);
    d.open = true;
    panel.style.opacity = 0;
    glass.grow({ x: s.x + 2, y: s.y + 2, w: s.w - 4, h: s.h - 4 }, rect(panel), show(panel));
  }
  function close() {
    const { d } = list();
    glass.fold(() => { d.open = false; });
  }
  glass = createGlass(host, { words: [brand, ...nav.querySelectorAll('a'), ...bar.querySelectorAll('summary > *')].filter((e) => host.contains(e)), plan, step });
  const rolled = () => { const was = small; small = small ? scrollY > 40 : scrollY > 90; if (was !== small) glass.split(); };
  addEventListener('scroll', rolled, { passive: true });
  rolled();
  return { glass, open, close, at(i) { goal = i; light(-1); if (place) place.textContent = names[i] || home; glass.wake(); }, get state() { return { at, up, goal, small, stops, drag }; } };
}
