(async () => {
  const root = document.documentElement, ball = await makeBall(document.querySelector('.picture'));
  const hand = { turn: 0, lean: [0, 0], poke: [0, 1, 0, 0], breath: 0 };
  let last = 0, fast = 0, grab = null, view = null, line = 0, touch = null, bruise = 0, stage = null, quiet = null, shown = false, held = 0;
  const fit = () => {
    const v = ball.view({ width: innerWidth, height: innerHeight });
    root.style.setProperty('--line', v.line.toFixed(1) + 'px');
    document.querySelectorAll('[data-stage]').forEach((e) => {
      const say = e.querySelector('.say'), note = e.querySelector('.note'), floor = v.wide ? innerHeight - 24 : v.cy - v.R * (e.dataset.stage === '2' ? 1.36 : 1.0) - 14;
      for (let f = 1; f > .55; f -= .03) { e.style.setProperty('--fit', f.toFixed(2)); if ((!v.wide || say.getBoundingClientRect().top > v.brow + 6) && note.getBoundingClientRect().bottom < floor) break; }
      if (e.dataset.stage === '3') { const a = say.getBoundingClientRect(), b = note.getBoundingClientRect(), wide = Math.max(...[...say.children, ...note.children].map((c) => { const r = document.createRange(); r.selectNodeContents(c); return r.getBoundingClientRect().width; })) + 12; quiet = document.dir === 'rtl' ? [a.right - wide, a.top - 10, a.right + 10, b.bottom + 10] : [a.left - 10, a.top - 10, a.left + wide, b.bottom + 10]; }
    });
  };
  const ink = (x) => { const k = smooth(x, .46, .54) - smooth(x, 2.44, 2.50); return `rgb(${[[244, 22], [241, 32], [234, 43]].map(([a, b]) => Math.round(mix(a, b, k))).join(' ')})`; };
  const draw = (s) => {
    const dt = clamp(s.t - last, 0, .05), n = Math.round(s.x), away = Math.abs(s.x - n);
    if (!ball.whole) held = s.x > 1 ? 1 : 0; else if (held > 0) held = Math.max(0, held - dt / 2.4);
    const x = held > 0 && s.x > 1 ? mix(s.x, 1, smooth(held)) : s.x;
    last = s.t; view = ball.view(s);
    root.style.setProperty('--ink', ink(x));
    if (view.line !== line) { line = view.line; root.style.setProperty('--line', line.toFixed(1) + 'px'); }
    if (!grab) { hand.turn += fast * dt; fast *= Math.exp(-dt * 2.6); }
    if (away > .02 && !grab) { hand.turn = ((hand.turn + 180) % 360 + 360) % 360 - 180; hand.turn *= Math.exp(-dt * 4.5); fast *= Math.exp(-dt * 8); }
    const p = s.pointer, to = p.on ? [p.x - .5, p.y - .5] : [0, 0], ease = 1 - Math.exp(-dt * 5);
    hand.lean = hand.lean.map((v, i) => v + (to[i] - v) * ease);
    bruise = touch ? Math.min(1, bruise + dt * 6) : bruise * Math.exp(-dt * 1.6);
    hand.poke[3] = bruise < .004 ? 0 : bruise * (1 - smooth(away, 0, .3)) * (n === 1 ? 1 : 0);
    hand.breath = n === 1 && s.since < 1.8 ? .13 * Math.sin(Math.PI * clamp(s.since / 1.8)) ** 2 : 0;
    if (quiet) hand.quiet = [quiet[0], s.height - quiet[3], quiet[2], s.height - quiet[1]].map((v) => v * s.ratio);
    ball.draw({ ...s, x }, view, hand);
    if (!shown) { shown = true; requestAnimationFrame(() => root.classList.add('shown')); }
    if (stage && !grab && ((held > 0 && ball.whole) || Math.abs(fast) > .4 || Math.hypot(to[0] - hand.lean[0], to[1] - hand.lean[1]) > .003 || (bruise > .004 && n === 1))) stage.keep(.1);
  };
  const feel = (e) => {
    const X = (e.clientX - view.cx) / view.R, Y = (view.cy - e.clientY) / view.R, r = X * X + Y * Y;
    if (r > .98) return null;
    const a = (DAY.turn(stage.state.x) + hand.turn) * Math.PI / 180, z = Math.sqrt(1 - r), c = Math.cos(a), s = Math.sin(a);
    return [c * X - s * z, Y, s * X + c * z];
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  stage = createStage({ draw, settle: 1.8, time: (leg, way) => (still ? .5 : (way > 0 ? [2.0, 2.1, 2.2] : [1.5, 1.6, 1.7])[leg]) });
  stage.state.follows = true;
  addEventListener('pointerdown', (e) => { if (e.target.closest('a,button')) return; grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: e.pointerType === 'mouse' }; const f = view && feel(e); if (e.pointerType === 'mouse' && f) root.classList.add('holds'); if (f) { touch = true; hand.poke = [...f, hand.poke[3]]; } fast = 0; stage.keep(.2); });
  addEventListener('pointermove', (e) => {
    const f = view && feel(e);
    if (f && (e.pointerType === 'mouse' || touch)) { hand.poke = [...f, hand.poke[3]]; touch = true; stage.keep(.2); } else if (e.pointerType === 'mouse') touch = null;
    if (e.pointerType === 'mouse') root.classList.toggle('turns', !!f && !e.target.closest('a,button'));
    if (!grab || e.pointerId !== grab.id) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!grab.on) { if (Math.abs(dy) > 6 && Math.abs(dy) >= Math.abs(dx)) { grab = null; touch = null; return; } if (Math.abs(dx) < 6) return; grab.on = true; }
    const by = dx / view.R * 57.3, dt = Math.max(4, e.timeStamp - grab.t) / 1000;
    hand.turn += by; fast = fast * .6 + by / dt * .4; Object.assign(grab, { x: e.clientX, y: e.clientY, t: e.timeStamp }); stage.keep(.2);
  });
  addEventListener('keydown', (e) => { const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (way) { fast = clamp(fast + way * 70, -160, 160); stage.keep(.2); } });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { root.classList.remove('holds'); if (grab && e.pointerId === grab.id) { if (e.timeStamp - grab.t > 80) fast = 0; grab = null; } if (e.pointerType !== 'mouse') touch = null; stage.keep(.2); });
  await document.fonts.ready;
  fit();
  addEventListener('resize', fit);
  await ball.rest();
  stage.wake();
  setTimeout(() => { window.__ready = true; }, 700);
})().catch((e) => console.error(String(e.stack || e)));
