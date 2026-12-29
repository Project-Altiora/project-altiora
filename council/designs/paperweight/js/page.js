(async () => {
  const root = document.documentElement, ball = await makeBall(document.querySelector('.picture'));
  const hand = { turn: 0, lean: [0, 0], poke: [0, 1, 0, 0], breath: 0 };
  let last = 0, fast = 0, grab = null, view = null, line = 0, touch = null, bruise = 0, stage = null;
  const query = new URLSearchParams(location.search);
  if ([...query].length) window.__tune = Object.fromEntries([...query].map(([k, v]) => [k, v.includes(',') ? v.split(',').map(Number) : +v]));
  const draw = (s) => {
    const dt = clamp(s.t - last, 0, .05), n = Math.round(s.x), away = Math.abs(s.x - n);
    last = s.t; view = ball.view(s);
    if (view.line !== line) { line = view.line; root.style.setProperty('--line', line.toFixed(1) + 'px'); }
    if (!grab) { hand.turn += fast * dt; fast *= Math.exp(-dt * 2.1); }
    if (away > .02 && !grab) { hand.turn = ((hand.turn + 180) % 360 + 360) % 360 - 180; hand.turn *= Math.exp(-dt * 4.5); fast *= Math.exp(-dt * 8); }
    const p = s.pointer, to = p.on ? [p.x - .5, p.y - .5] : [0, 0], ease = 1 - Math.exp(-dt * 5);
    hand.lean = hand.lean.map((v, i) => v + (to[i] - v) * ease);
    bruise = touch ? Math.min(1, bruise + dt * 6) : bruise * Math.exp(-dt * 1.6);
    hand.poke[3] = bruise < .004 ? 0 : bruise * (1 - smooth(away, 0, .3)) * (n === 1 ? 1 : 0);
    hand.breath = n === 1 && s.since < 1.8 ? .13 * Math.sin(Math.PI * clamp(s.since / 1.8)) ** 2 : 0;
    ball.draw(s, view, hand);
    if (stage && !grab && (Math.abs(fast) > .4 || Math.hypot(to[0] - hand.lean[0], to[1] - hand.lean[1]) > .003 || (bruise > .004 && n === 1))) stage.keep(.1);
  };
  const feel = (e) => {
    const X = (e.clientX - view.cx) / view.R, Y = (view.cy - e.clientY) / view.R, r = X * X + Y * Y;
    if (r > .98) return null;
    const a = (DAY.turn(stage.state.x) + hand.turn) * Math.PI / 180, z = Math.sqrt(1 - r), c = Math.cos(a), s = Math.sin(a);
    return [c * X - s * z, Y, s * X + c * z];
  };
  stage = createStage({ draw, settle: 1.8, time: (leg, way) => (way > 0 ? [2.0, 2.1, 2.2] : [1.5, 1.6, 1.7])[leg] });
  stage.state.follows = true;
  addEventListener('pointerdown', (e) => { if (e.target.closest('a,button')) return; grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: e.pointerType === 'mouse' }; const f = view && feel(e); if (f) { touch = true; hand.poke = [...f, hand.poke[3]]; } fast = 0; stage.keep(.2); });
  addEventListener('pointermove', (e) => {
    const f = view && feel(e);
    if (f && (e.pointerType === 'mouse' || touch)) { hand.poke = [...f, hand.poke[3]]; touch = true; stage.keep(.2); } else if (e.pointerType === 'mouse') touch = null;
    if (!grab || e.pointerId !== grab.id) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    if (!grab.on) { if (Math.abs(dy) > 6 && Math.abs(dy) >= Math.abs(dx)) { grab = null; touch = null; return; } if (Math.abs(dx) < 6) return; grab.on = true; }
    const by = dx / view.R * 57.3, dt = Math.max(4, e.timeStamp - grab.t) / 1000;
    hand.turn += by; fast = fast * .6 + by / dt * .4; Object.assign(grab, { x: e.clientX, y: e.clientY, t: e.timeStamp }); stage.keep(.2);
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (grab && e.pointerId === grab.id) { if (e.timeStamp - grab.t > 80) fast = 0; grab = null; } if (e.pointerType !== 'mouse') touch = null; stage.keep(.2); });
  await document.fonts.ready;
  await ball.rest();
  stage.wake();
  window.__ready = true;
})().catch((e) => console.error(String(e.stack || e)));
