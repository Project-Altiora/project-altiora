function createStage({ draw, last = 3, time = (leg, way) => (way > 0 ? [1.5, 1.8, 2.2] : [1.1, 1.3, 1.5])[leg], kick = 0.42, room = 0.3, words = [...document.querySelectorAll('[data-stage]')], arrive = () => {}, settle = 0 }) {
  const root = document.documentElement, motion = createMotion({ last, time, kick });
  const size = { width: innerWidth, height: innerHeight, ratio: Math.min(devicePixelRatio || 1, 2) };
  const state = { x: 0, v: 0, t: 0, since: 99, pointer: { x: 0.5, y: 0.5, on: false }, ...size };
  let frame = 0, before = 0, frozen = false, start = 0, at = -1, landed = 0, busy = 0;
  const light = (x) => {
    for (const el of words) {
      const n = +el.dataset.stage, a = 1 - smooth(Math.abs(x - n) / room);
      el.style.opacity = a.toFixed(3);
      el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
      el.inert = Math.round(x) !== n;
    }
    root.style.setProperty('--x', x.toFixed(4));
    const near = Math.round(x);
    if (near !== at) { at = near; root.dataset.at = near; arrive(near); }
  };
  const paint = () => { state.x = motion.x; state.v = motion.v; light(motion.x); draw(state); };
  const tick = (now) => {
    frame = 0;
    if (frozen) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - (before || now - 16.7)) / 1000));
    before = now;
    if (!start) start = now;
    state.t = (now - start) / 1000;
    const moving = motion.step(dt);
    if (moving) landed = now;
    state.since = moving ? 0 : (now - landed) / 1000;
    paint();
    if (moving || state.since < settle || now < busy) wake(); else before = 0;
  };
  const wake = () => { if (!frame && !frozen) frame = requestAnimationFrame(tick); };
  const keep = (seconds) => { busy = Math.max(busy, performance.now() + seconds * 1000); wake(); };
  const push = (way) => { motion.push(way); wake(); };
  const go = (n) => { motion.go(n); wake(); };
  const hear = createWheel(push);
  addEventListener('wheel', (e) => { if (e.ctrlKey) return; e.preventDefault(); hear(e, { settled: Math.abs(motion.x - motion.to) < 0.03 }); }, { passive: false });
  const thumb = createThumb(motion, { last, wake });
  let finger = null;
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || finger !== null) return; finger = e.pointerId; thumb.down(e.clientX, e.clientY, e.timeStamp); });
  addEventListener('pointermove', (e) => {
    state.pointer = { x: e.clientX / size.width, y: e.clientY / size.height, on: true };
    if (e.pointerId === finger) thumb.move(e.clientX, e.clientY, e.timeStamp);
    else if (state.follows) wake();
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { if (e.pointerId === finger) { finger = null; thumb.up(e.timeStamp); } });
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const way = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key] || (e.key === ' ' && !e.target.closest('a,button') ? (e.shiftKey ? -1 : 1) : 0);
    if (way) { e.preventDefault(); push(way); } else if (e.key === 'Home') go(0); else if (e.key === 'End') go(last);
  });
  document.addEventListener('click', (e) => { const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); go(+a.dataset.go); } });
  const fit = () => { size.width = innerWidth; size.height = innerHeight; size.ratio = Math.min(devicePixelRatio || 1, 2); Object.assign(state, size); if (!frozen) wake(); };
  addEventListener('resize', fit);
  window.__seek = (x, v = 0, t = 60, since = 99) => { frozen = true; motion.x = x; motion.to = x; motion.v = v; state.t = t; state.since = since; paint(); return true; };
  window.__free = () => { frozen = false; motion.v = 0; wake(); };
  window.__motion = motion;
  window.__time = time;
  window.__kick = kick;
  wake();
  return { motion, state, wake, keep, push, go };
}
