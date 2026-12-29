function createBar({ host, words, menu }) {
  let lens = null, frame = 0, last = 0, y = scrollY, speed = 0, calmer = 0, dirty = true, settle = 0, touch = 0, where = [0, 0], want = 0, light = -2.2, tones = null, grow = null, asked = 0, heard = false, waiting = false;
  const echo = createEcho({ ready: () => { dirty = true; wake(); } });
  lens = createLens({ host, echo });
  if (!lens) return null;
  host.classList.add('glassy');
  const items = words.map((el) => ({ el, night: 0, a: 0, b: 0 }));
  const goal = new Float32Array(lens.COLS);
  const box = { x: 0, y: 0, w: 0, h: 0, r: 0 };
  function place() {
    const b = host.getBoundingClientRect();
    Object.assign(box, { w: b.width, h: b.height, r: Math.min(b.height / 2, 34) });
    lens.measure(b.width, grow ? Math.max(b.height, grow.y + grow.h) : b.height);
    for (const i of items) { const r = i.el.getBoundingClientRect(); i.a = (r.left - b.left) / b.width * lens.COLS; i.b = (r.right - b.left) / b.width * lens.COLS; i.here = r.width > 0; }
    dirty = true;
    wake();
  }
  function judge(seen, now) {
    for (const i of items) {
      if (!i.here) continue;
      let sum = 0, n = 0;
      for (let c = Math.max(0, Math.floor(i.a)); c < Math.min(lens.COLS, Math.ceil(i.b)); c++) { const w = Math.min(c + 1, i.b) - Math.max(c, i.a); sum += seen[c] * w; n += w; }
      const v = n ? sum / n : 1, night = i.night ? (v > .56 ? 0 : 1) : (v < .43 ? 1 : 0);
      if (night !== i.night) { i.night = night; i.el.toggleAttribute('data-night', !!night); }
    }
    for (let c = 0; c < lens.COLS; c++) {
      let best = 1e9, night = 0;
      for (const i of items) { if (!i.here) continue; const far = Math.max(i.a - c - .5, c + .5 - i.b, 0); if (far < best) { best = far; night = i.night; } }
      goal[c] = night;
    }
  }
  const toward = (a, b, k) => (Math.abs(b - a) < .004 ? b : b + (a - b) * k);
  function tick(now) {
    const dt = Math.min(50, now - last || 16);
    last = now; frame = 0;
    const next = scrollY, v = (next - y) / dt * 1000;
    speed = toward(speed, v, Math.exp(-dt / 60)); y = next;
    if (dirty) { echo.forget(); lens.forget(); dirty = false; }
    lens.fill(Math.sign(v));
    const L = lens.look, fast = Math.min(1, Math.max(0, (Math.abs(speed) - 500) / 1800));
    calmer = toward(calmer, fast, Math.exp(-dt / (fast > calmer ? 60 : 160)));
    touch = toward(touch, want, Math.exp(-dt / (want ? 70 : 220)));
    light = -2.2 + Math.sin(next / 520) * .5 + (where[0] / Math.max(1, box.w) - .5) * .5 * touch;
    let turning = false;
    for (let c = 0; c < lens.COLS; c++) { const t = toward(L.tones[c], goal[c], Math.exp(-dt / 70)); if (t !== goal[c]) turning = true; L.tones[c] = t; }
    L.calmer = calmer; L.touch = [where[0], where[1], touch]; L.light = light;
    const ask = now - asked > 90;
    lens.draw(box, grow, ask);
    if (ask || waiting) { const seen = lens.sense(); waiting = !seen; if (ask) asked = now; if (seen) { judge(seen, now); heard = true; } }
    if (v || Math.abs(speed) > 1) settle = now;
    if (turning || calmer || touch !== want || now - settle < 240 || !heard) wake();
    else early();
  }
  let idle = 0;
  function early() {
    clearTimeout(idle);
    const at = Math.floor(scrollY / echo.tile), queue = [1, 2, 3, 4, 5, 6, 7, 8, -1, -2, -3, 9, 10, 11, 12, 13, 14, 15, 16].map((n) => at + n).filter((n) => n >= 0 && n * echo.tile < document.documentElement.scrollHeight);
    const next = () => { while (queue.length) if (echo.gather(queue.shift())) { idle = setTimeout(next, 24); return; } };
    idle = setTimeout(next, 60);
  }
  function wake() { if (!frame) { if (!last || performance.now() - last > 100) last = performance.now() - 16; frame = requestAnimationFrame(tick); } }
  addEventListener('scroll', wake, { passive: true });
  new ResizeObserver(place).observe(host);
  host.addEventListener('pointermove', (e) => { const b = host.getBoundingClientRect(); where = [e.clientX - b.left, e.clientY - b.top]; if (e.pointerType === 'mouse') want = .5; wake(); });
  host.addEventListener('pointerdown', (e) => { const b = host.getBoundingClientRect(); where = [e.clientX - b.left, e.clientY - b.top]; want = 1; wake(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) host.addEventListener(t, (e) => { want = t === 'pointerup' && e.pointerType === 'mouse' ? .5 : 0; wake(); });
  place();
  return { lens, wake, place, stale: () => { dirty = true; wake(); } };
}
