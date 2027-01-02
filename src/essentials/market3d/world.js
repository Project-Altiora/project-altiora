/* Between the course and the 3D market: fetches it when it's wanted, puts it behind the right part of the page, and looks after dragging, pins and views.
   If it can't run, live stays false and the page keeps its still pictures. */
window.MARKET = (() => {
  'use strict';
  const rad = Math.PI / 180, box = document.getElementById('pins'); let canvas = document.getElementById('square'), v = null, win = null, began = null, free = false, chosen = 0, last = { list: [], n: 0 }, motion = true, name = '', pins = null, spare = null;
  const small = Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory || 8) <= 3, got = {};
  const script = (src) => got[src] = got[src] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'market3d/' + src; s.async = false; s.onload = ok; s.onerror = () => { delete got[src]; no(new Error(src)); }; document.head.append(s); });
  // where to stand for each piece, and where its pin goes (n: the way it faces)
  const CLOSE = { 1: { az: 156, el: 3, dist: 2.0, at: [.05, 1.72, .02] }, 2: { az: -16, el: 3, dist: 2.9, at: [0, 2.82, 1] }, 3: { az: -34, el: 15, dist: 2.7, at: [-.3, .5, 1.5] }, 4: { az: -42, el: 5, dist: 3.4, at: [-.15, 2.15, .4] }, 5: { az: -6, el: 7, dist: 2.4, at: [1.5, .62, 1.4] }, 6: { az: 32, el: 2, dist: 2.5, at: [.45, 1.85, .95] }, 7: { az: -14, el: 23, dist: 2.3, at: [-.1, 1.05, .2] }, 8: { az: 20, el: 3, dist: 7.2, at: [0, 2.75, 0], blur: .8 } };
  const PIN = { 1: [[0, 1.86, .02]], 2: [[.98, 3.2, 1.02]], 3: [[-.34, .52, 1.62], [0, 1]], 4: [[-1.1, 2.42, .45]], 5: [[1.6, 1.06, 1.5]], 6: [[1.2, 1.9, 1.04]], 7: [[-.78, 1.14, .2]], 8: [[-2.5, 1.98, -.2]] };
  const shape = () => canvas.clientWidth / Math.max(1, canvas.clientHeight), fit = (half, cap) => Math.min(cap, 2 * Math.atan(Math.max(Math.tan(19 * rad), half / shape())) / rad);
  const VIEWS = {
    home() { const w = win && win.parentElement.querySelector('.words'), W = canvas.clientWidth, H = canvas.clientHeight, tall = innerWidth < 800; if (free || !w) return { fov: fit(.27, 62), az: 25 }; const short = H < 700; return tall ? { fov: fit(short ? .295 : .262, 64), sy: short ? Math.max(0, (w.offsetHeight - 78) / H) : Math.min(.5, w.offsetHeight / H * .84), at: [0, 1.66, 0], az: 25 } : { fov: fit(.30, 50), sx: Math.min(.42, (w.offsetLeft + w.offsetWidth) / W * .56), dist: 6.9, az: 21 }; },
    near(n) { const c = CLOSE[n], w = win && win.parentElement.querySelector('.words'), W = canvas.clientWidth, H = canvas.clientHeight, tall = innerWidth < 800, o = { ...c, fov: fit(n === 8 ? .3 : .40, 60) }; if (!w || win.classList.contains('side')) return o; return tall ? { ...o, sy: Math.min(.5, w.offsetHeight / H * .9) } : { ...o, sx: Math.min(.42, (w.offsetLeft + w.offsetWidth) / W * .56) }; },
  };
  let view = ['home'];
  const look = () => VIEWS[view[0]](view[1]);
  function onFrame(m) {
    if (!box.childElementCount || !win) return; const r = canvas.getBoundingClientRect(), show = pins && !free && view[0] === 'home', e = m.eye(), words = innerWidth < 800 && win.parentElement.querySelector('.words'), low = words ? words.offsetTop - 26 : r.height - 30;
    for (const b of box.children) { const n = +b.dataset.pin, [p, up] = PIN[n], [x, y, w] = m.project(p), side = e[0] * 0 + (p[2] > .9 ? e[2] + .4 : 1), ok = show && w > 0 && x > .03 && x < .97 && y * r.height > 66 && y * r.height < low && side > 0; b.style.transform = `translate(${(x * r.width).toFixed(1)}px,${(y * r.height).toFixed(1)}px)`; b.classList.toggle('off', !ok); b.tabIndex = ok ? 0 : -1; }
  }
  // put the canvas exactly behind the window the page leaves for it
  // if the words beside the market change size (bigger or wider text), the view and the pins make room again
  let tall = 0, beside = null; const words = new ResizeObserver(([e]) => { const h = Math.round(e.borderBoxSize[0].blockSize); if (tall && Math.abs(h - tall) > 2) api.again(); tall = h; });
  let stays = false;   // a window that doesn't scroll with the page (the side picture on a laptop, the new-piece moment)
  function seat() { const el = [...document.querySelectorAll('[data-window]')].at(-1); win = el || null; if (!el) { canvas.style.visibility = box.style.visibility = 'hidden'; rest(); return false; } stays = !!el.closest('.gain') || getComputedStyle(el).position === 'sticky'; const w = el.parentElement.querySelector('.words'); if (w !== beside) { words.disconnect(); tall = 0; beside = w; w && words.observe(w); } const r = el.getBoundingClientRect(), t = r.top + (stays ? 0 : scrollY); for (const c of [canvas, box]) { c.style.visibility = 'visible'; Object.assign(c.style, { position: stays ? 'fixed' : 'absolute', left: r.left + 'px', top: t + 'px', width: r.width + 'px', height: r.height + 'px' }); } return true; }
  function rest() { if (!v) return; const r = win && win.getBoundingClientRect(); v.sleep(document.hidden || !r || r.bottom < 20 || !!document.querySelector('dialog[open]')); if (stays && r) canvas.style.top = box.style.top = r.top + 'px'; }

  const api = {
    get live() { return !!v; }, get low() { return v ? v.low : false; }, small,
    async start({ low, moving, sign, onReady, onLost, onSlow }) {
      const mine = began = {}; motion = moving; name = sign; if (!window.WebGL2RenderingContext) return false;
      try { await Promise.all(['model.js', 'shaders.js', 'view.js', low ? 'light-low.js' : 'light.js'].map(script)); await Promise.all(['400 60px Display', '600 60px Hand'].map((f) => document.fonts.load(f).catch(() => {}))); if (began !== mine) return true;
        const m = window.MARKET_VIEW.create(canvas, { low, small, light: window.MARKET_LIGHT[low ? 'low' : 'real'], serif: 'Display, Georgia, serif', hand: 'Hand, cursive', onFrame, onLost: () => { v = null; document.body.classList.remove('live'); onLost && onLost(); }, onSlow }); spare = m; m.moving = m.drift = moving; m.name(name); seat(); m.pieces(last.list, last.n, true); const view0 = look(); m.go(view0, 0); await m.ready; if (began !== mine) { m.stop(); return true; } v = m; }
      catch (e) { console.warn('No live market:', e.message); if (began === mine) { spare && spare.stop(); v = null; } return false; }
      document.body.classList.add('live'); seat(); v.resize(); v.go(look(), 0); rest(); onReady && onReady(); return true; },
    restyle(o) { began = null; v && v.stop(); v = null; document.body.classList.remove('live'); const c = canvas.cloneNode(false); canvas.replaceWith(c); canvas = c; return this.start(o); },
    stop() { began = null; v && v.stop(); v = null; document.body.classList.remove('live'); const c = canvas.cloneNode(false); canvas.replaceWith(c); canvas = c; canvas.style.visibility = 'hidden'; },
    pieces(list, n, quick) { last = { list, n }; v && v.pieces(list, n, quick); }, name(s) { name = s; v && v.name(s); }, motion(on) { motion = on; if (v) { v.moving = v.drift = on; v.resize(); } },
    // show a view in the window that is on the page now
    place(w, ms) { const was = canvas.style.width + canvas.style.height; view = w; chosen = w[1] || 0; if (!seat() || !v) return; if (was !== canvas.style.width + canvas.style.height) v.resize(); v.rate = win.classList.contains('side') ? 30 : 0; v.LIM.dist[0] = 1.5; v.go(look(), ms ?? 0, () => { if (v) v.LIM.dist[0] = view[0] === 'home' ? 3.3 : 1.7; }); rest(); },
    pins(html) { pins = html; box.innerHTML = html || ''; v && v.resize(); rest(); },
    free(on) { free = on; if (!v) return; seat(); v.resize(); if (on) { v.LIM.dist[0] = 3.3; v.go({ az: v.cam.az, el: Math.max(5, v.cam.el), dist: 6.6, fov: fit(.30, 62), at: [0, 1.66, 0] }, 900); } else v.go(look(), 900); },
    step(dx, dy) { v && v.turn(dx, dy); }, zoom(k) { v && v.zoom(k); }, rest, seat, again() { if (seat() && v) { v.resize(); if (!free) v.go(look(), 0); rest(); } },
  };
  // drag to turn, two fingers to zoom. In the page a finger moving up or down still scrolls; with "Look around" on, it tilts.
  const held = new Map(); let gap = 0, seen = [], far = 0, from = [0, 0]; const at = (e) => [e.clientX, e.clientY];
  addEventListener('pointerdown', (e) => { if (!v || !e.target.closest('[data-grab],.pin') || e.button) return; far = 0; from = at(e); held.set(e.pointerId, at(e)); seen = [[performance.now(), ...at(e)]]; gap = 0; if (!e.target.closest('.pin')) e.target.setPointerCapture(e.pointerId); document.body.classList.add('held'); });
  addEventListener('pointermove', (e) => { const p = held.get(e.pointerId); if (!p || !v) return; const q = at(e); held.set(e.pointerId, q); far = Math.max(far, Math.hypot(q[0] - from[0], q[1] - from[1]));
    if (held.size === 2) { const [a, b] = [...held.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) v.zoom(gap / d); gap = d; return; } const k = .30 * Math.min(1.25, 700 / Math.max(320, canvas.clientWidth) * .8 + .35), tilt = free || e.pointerType === 'mouse'; v.turn((q[0] - p[0]) * k, tilt ? (q[1] - p[1]) * k * .6 : 0); seen.push([performance.now(), ...q]); if (seen.length > 6) seen.shift(); });
  const up = (e) => { if (!held.delete(e.pointerId)) return; gap = 0; if (held.size) return; document.body.classList.remove('held'); const a = seen[0], b = seen.at(-1), dt = (b[0] - a[0]) / 1000; if (v && e.type === 'pointerup' && dt > .01 && performance.now() - b[0] < 60) v.fling((b[1] - a[1]) / dt * .22, free ? (b[2] - a[2]) / dt * .12 : 0); };
  addEventListener('click', (e) => { if (far > 8 && e.target.closest('.pin')) { e.stopPropagation(); e.preventDefault(); } far = 0; }, true);   // a drag that began on a pin isn't a press
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  addEventListener('wheel', (e) => { if (v && (free || e.ctrlKey) && e.target.closest('[data-grab]')) { e.preventDefault(); v.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .0035)); } }, { passive: false });
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => api.again(), 120); }); addEventListener('scroll', rest, { passive: true }); document.addEventListener('visibilitychange', rest);
  return api;
})();
