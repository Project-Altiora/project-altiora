/* The mountain behind everything: where the camera stands, who is on the route, which camps are lit, what the weather is doing.
   If the browser can't draw it, the same calls swap between three still pictures instead. */
window.ClimbWorld = (() => {
  let canvas = document.getElementById('mountain'); const stillBox = document.getElementById('still'), rad = Math.PI / 180;
  const { CAMPS, SUMMIT } = window.ClimbLogic, small = Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory || 8) <= 3;
  const narrow = () => innerWidth < 900;
  let m = null, lit = [], place = null, pins = null, view = null, legs = {}, leg = 0, moving = true, low = false, began = null;
  const fetched = {}, fetchScript = src => fetched[src] = fetched[src] || new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = () => { delete fetched[src]; no(new Error(src)); }; document.head.append(s); });

  const around = v => {
    const p = m.at(v.k), a = (v.az ?? 306) * rad;
    return { eye: [p[0] + v.dist * Math.sin(a), p[1] + v.dist * Math.cos(a), p[2] + (v.h || 0)], look: [p[0], p[1], p[2] + (v.up || 0)], fov: v.fov || 48, foot: p };
  };
  /* The panel covers part of the screen, so slide the picture into what is left. `cover` is that panel's share of it. */
  const svh = document.createElement('div'); svh.style.cssText = 'position:fixed;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none'; document.body.append(svh);
  const room = (v, fight) => {
    if (!narrow()) return { ...v, shift: [-Math.min(.62, 610 / innerWidth), 0] };
    if (!v.foot || !m) return { ...v, shift: [0, .56] };
    /* on a phone the panel starts part-way down (climb.css), so stand the climber just above its edge */
    const short = matchMedia('(max-height:720px)').matches, edge = svh.offsetHeight * (fight ? short ? .33 : .40 : short ? .32 : .38), y = 64 + (edge - 64) * (fight ? .9 : .8);
    return { ...v, shift: [fight ? -.36 : 0, 1 - 2 * y / canvas.clientHeight - sight([v.eye[0], v.eye[1], Math.max(v.eye[2], m.heightAt(v.eye[0], v.eye[1]) + 60)], v.look)(v.foot)[1] / Math.tan(v.fov * rad / 2)] };
  };
  const tall = () => innerWidth / innerHeight < .8;
  /* where a point lands for a camera, before zoom and shift */
  const sight = (eye, look) => {
    const sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
    const f = unit(sub(look, eye)), r = unit(cross(f, [0, 0, 1])), u = cross(r, f); return p => { const d = sub(p, eye), z = dot(d, f); return [dot(d, r) / z, dot(d, u) / z]; };
  };
  /* The whole route has to show, whatever size the screen and the card are. */
  function fit(v) {
    const b = m && api.box && api.box(); if (!b) return v;
    const w = canvas.clientWidth, h = canvas.clientHeight, see = sight([v.eye[0], v.eye[1], Math.max(v.eye[2], m.heightAt(v.eye[0], v.eye[1]) + 60)], v.look), at = [...Array(SUMMIT)].map((_, i) => see(m.at(i + 1)));
    if (b.across) {
      const lo = at[0][1], hi = at.at(-1)[1], a = 1 - 2 * b.top / h, c = 1 - 2 * b.bottom / h, t = Math.min(.75, Math.max(.27, (hi - lo) / Math.max(.2, a - c))), xs = at.map(p => p[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
      return { ...v, fov: 2 * Math.atan(t) / rad, shift: [-mid / (t * w / h), (a + c) / 2 - (hi + lo) / 2 / t] };
    }
    const t = Math.tan(v.fov * rad / 2); let sx = v.shift[0];
    for (const [x, y] of at) if ((.5 - (y / t + v.shift[1]) / 2) * h > b.bottom) sx = Math.max(sx, 2 * b.left / w - 1 - x / (t * w / h));
    return { ...v, shift: [sx, v.shift[1]] };
  }
  /* One camp, close up, in the part of the screen the card leaves free. */
  function near(n) {
    const b = api.box && api.box(), w = canvas.clientWidth, h = canvas.clientHeight, o = m && m.pads[n - 1], v = around({ k: n, dist: n > CAMPS ? 700 : b && b.across ? 360 : 285, az: o ? o.look : 302, h: n > CAMPS ? 70 : 62, up: n > CAMPS ? 10 : 14, fov: 46 });
    return { ...v, shift: !b ? [0, 0] : b.across ? [0, 1 - (64 + b.card) / h] : [Math.min(.45, (b.left + w) / w - 1), 0] };
  }

  const VIEWS = {
    map: () => ({ ...fit(tall() ? { eye: [-6550, 7300, 7300], look: [-1000, 900, 7050], fov: 41, shift: [0, .13] } : { eye: [-7524, 5466, 6850], look: [-300, 300, 7180], fov: 33, shift: [innerWidth < 1200 ? .1 : .16, 0] }), limits: [-.30, .22, .004, .12] }),
    near,
    tent: n => room(around({ k: n - 1, dist: 420, az: 312, h: 60, up: 60, fov: 46 })),
    ledge: (n, i) => room(around({ k: n - 1 + [.14, .30, .47, .64][i], dist: tall() ? 1500 : 1300, az: [316, 298, 314, 300][i], h: [-20, 40, -10, 60][i], up: tall() ? 160 : 190, fov: 46 })),
    cache: n => room(around({ k: n - 1 + .78, dist: 900, az: 312, h: 60, up: 90, fov: 44 })),
    storm: (n, i = 0) => room(around({ k: n - 1 + .84 + i * .012, dist: tall() ? 400 : 420, az: 308 + i * 2, h: 14, up: tall() ? 56 : 82, fov: 44 }), true),
    camp: n => room(around({ k: n, dist: 460, az: 300, h: 70, up: 60, fov: 46 })),
    top: () => room(around({ k: SUMMIT, dist: 760, az: 310, h: 110, up: tall() ? 20 : 46, fov: 55 })),
  };

  let nap = 0; const wake = () => { clearTimeout(nap); m && m.rest(false); };
  function dress() {
    if (!m) return; wake(); const s = m.state; s.cards = []; s.lamps = [];
    if (place) {
      if (place.k != null) {
        const p = m.at(place.k), h = place.size || 46;
        s.cards.push(place.sit ? { tex: 'sit', at: [p[0], p[1], p[2]], stand: h * .22, size: [h * 1.5, h * 1.08], pull: .004, glow: .4 } : { tex: 'stand', at: [p[0], p[1], p[2]], stand: h * .05, size: [h * .667, h], pull: .004, glow: .25 });
        if (place.dark) s.lamps.push([p[0], p[1], p[2] + h * .8, h * 2.2]);
        if (place.mate) { const q = m.at(place.mate); s.cards.push({ tex: 'stand-b', at: [q[0], q[1], q[2]], stand: h * .05, size: [h * .667, h], pull: .004, glow: .25 }); }
      }
      for (const n of place.tents || []) if (lit.includes(n) || place.lightUp === n) { const p = m.at(n); s.lamps.push([p[0], p[1], p[2] + 16, 130]); }
    } else for (const n of lit) { const p = m.at(Math.min(n, SUMMIT)); s.lamps.push([p[0], p[1], p[2] + 40, 300]); }
    s.lit = place && place.lightUp ? [...lit, place.lightUp] : lit;
    m.redraw();
  }

  /* The ten camps are 3D models that stand in the world for good. Fetch the one that is needed next first. */
  const packs = {}; window.MOUNTAIN_CAMP = (n, g) => { packs[n] = g; m && m.camp(n, g); };
  const pitch = n => new Promise(ok => { if (!m || n < 1 || n > CAMPS || packs[n]) return ok(); packs[n] = 1; const s = document.createElement('script'); s.src = `camps3d/${n}.js`; s.onload = ok; s.onerror = () => { packs[n] = 0; ok(); }; document.head.append(s); });
  /* sharper ground for the stretch being climbed */
  window.MOUNTAIN_LEG = (n, g) => { legs[n] = g; };
  function ground(n) {
    pitch(n); pitch(n - 1); if (low) pitch(n + 1); if (low || !m || leg === n || n < 1 || n > SUMMIT) return; leg = n;
    const put = () => leg === n && m.leg(legs[n], `legs/${n}${small ? '-s' : ''}.webp`).catch(() => {});
    if (legs[n]) return put();
    const s = document.createElement('script'); s.src = `legs/${n}.js`; s.onload = put; s.onerror = () => { leg = 0; }; document.head.append(s);
  }

  const look = (name, ...args) => { view = [name, args]; stillBox.dataset.view = name === 'map' || name === 'top' ? 'map' : name === 'storm' ? 'storm' : 'climb'; return m && VIEWS[name](...args); };
  const fly = (v, ms, then) => { if (m) m.go(v, ms, then); else then && then(); };

  const api = {
    get live() { return !!m; }, small, narrow,
    /* look: 'low' is the low-poly mountain. It needs no photo, no grain and no finer ground, and fetches a camp's tents when that camp comes near */
    async start({ motion, look: style, onReady, onLost }) {
      moving = motion; low = style === 'low'; const mine = began = {}; document.documentElement.classList.toggle('low', low); const off = () => { document.documentElement.classList.remove('low'); return false; }; if (document.documentElement.hasAttribute('data-light')) return off();
      try { await Promise.all(['mountain-data.js', 'rocks.js', ...low ? ['low.js'] : [], 'mountain.js'].map(fetchScript)); } catch (e) { console.warn('No live mountain:', e.message); return off(); }
      if (began !== mine) return true;
      try { m = window.ClimbMountain && window.ClimbMountain.create(canvas, { small, low, onFrame: p => pins && pins(p, m), onLost: () => { m = null; document.body.classList.remove('live'); onLost(); } }); } catch (e) { console.warn('No live mountain:', e.message); m = null; }
      if (!m) return off();
      m.motion(motion);
      try { await m.load({ land: small ? 'mountain-small.webp' : 'mountain.webp', sky: low ? 'sky-low.webp' : small ? 'sky-small.webp' : 'sky.webp' }); } catch (e) { if (began !== mine) return true; console.warn('No live mountain:', e.message); m = null; return off(); }
      if (began !== mine) return true; const me = m; if (!low) m.grain('grain.webp').catch(() => {}); for (const n in packs) if (packs[n].data) m.camp(+n, packs[n]);
      for (const a of ['stand', 'stand-b', 'sit']) m.art(a, `art/${a}.webp`).then(() => m && m.redraw()).catch(() => {});
      document.body.classList.add('live'); dress(); onReady(); (async () => { try { await me.rocks(); } catch (e) { console.warn('No rocks:', e.message); } if (low) return; for (let n = 1; n <= CAMPS && m === me; n++) await pitch(n); })(); return true;
    },
    /* change the look while the course is open: the old mountain goes, and a new one is built on a fresh canvas */
    restyle(opts) { began = null; if (m) m.stop(); m = null; leg = 0; document.body.classList.remove('live'); const c = canvas.cloneNode(false); canvas.replaceWith(c); canvas = c; return this.start(opts); },
    lights(list) { lit = list; dress(); },
    reach(k, now) { m && m.reach(k, now); },
    motion(on) { moving = on; m && m.motion(on); },
    box: null,
    map(ms = 1500) { place = null; dress(); this.storm(0); this.tint(1); fly(look('map'), ms); },
    near(n, ms = 1700) { ground(n); place = n > CAMPS && lit.includes(SUMMIT) ? { k: SUMMIT, sit: true, size: 58 } : { k: null, tents: [n - 1, n, n + 1].filter(x => x > 0 && x <= CAMPS) }; dress(); this.storm(0); this.tint(1); fly(look('near', n), ms); },
    tent(n, ms = 1400, then) { ground(n); place = { k: null, tents: [n - 1, n].filter(x => x > 0 && x <= CAMPS) }; dress(); this.storm(0); this.tint(1); fly(look('tent', n), ms, then); nap = setTimeout(() => m && m.rest(true), 2400); },
    ledge(n, i, ms = 1500) { ground(n); place = { k: n - 1 + [.14, .30, .47, .64][i], tents: [n - 1, n].filter(x => x > 0 && x <= CAMPS), size: 62 }; dress(); this.storm(0); this.tint(1); m && m.reach(place.k); fly(look('ledge', n, i), ms); },
    nap(ms) { clearTimeout(nap); nap = setTimeout(() => m && m.rest(true), ms); },
    cache(n, ms = 1400) { ground(n); place = { k: n - 1 + .78, tents: n <= CAMPS ? [n] : [], size: 48, dark: true }; dress(); this.storm(.12); this.tint(1); m && m.reach(place.k); fly(look('cache', n), ms); },
    fight(n, i, sit, ms = 1300) { ground(n); place = { k: n - 1 + .84 + i * .012, size: 44, sit, dark: true }; dress(); this.tint(1); m && m.reach(place.k); fly(look('storm', n, i), ms); },
    /* the rope section: where you are, and where the other person is */
    pair(a, b, ms = 1200) { place = { k: a, mate: b, size: 24 }; dress(); this.storm(.18); m && m.reach(Math.max(a, b)); fly(room({ ...around({ k: (a + b) / 2, dist: narrow() ? 330 : 210, az: 306, h: 10, up: 20, fov: 46 }), foot: m && m.at(Math.min(a, b)) }), ms); },
    camp(n, ms = 2200) { ground(n); place = { k: null, tents: [n], lightUp: n }; dress(); this.storm(0); this.tint(1); m && m.reach(n); fly(look('camp', n), ms); },
    top(ms = 3200) { place = { k: SUMMIT, sit: true, size: 58 }; dress(); this.storm(0); this.tint(1); m && m.reach(SUMMIT); fly(look('top'), ms); },
    /* "Make it smaller": 0 is the whole mountain, 3 is the next few steps */
    closer(n, i, ms = 1300) { if (!m) return; const k = n - 1 + .47, far = VIEWS.map(); place = { k, size: [150, 90, 50, 24][i], tents: [] }; dress(); fly(i === 0 ? room({ ...far, fov: 36 }) : room(around({ k, dist: [0, 2600, 900, 210][i], az: 306, h: [0, 200, 60, 20][i], up: [0, 200, 60, 14][i], fov: 46 })), ms); },
    zoom(level) { if (!m || !view) return; const v = VIEWS[view[0]](...view[1]); m.go({ ...v, fov: v.fov * Math.pow(.78, level) }, 700); },
    storm(x) { m && m.storm(x); document.body.style.setProperty('--storm', x); },
    /* in: brighter, out: dimmer. 1 is ordinary daylight. */
    tint(x) { if (!m) return; m.state.tint = [x, x * (.985 + .015 * x), 1 + (x - 1) * .8]; m.redraw(); },
    pins(f) { pins = f; m && m.redraw(); },
    turn(dx, dy) { m && m.turn(dx, dy); },
    at(v, ms) { fly(v.eye ? v : around(v), ms); },
    again(ms = 0) { if (!m || !view) return; const v = VIEWS[view[0]](...view[1]); m.go(v, ms); },
    photo() { return m ? m.snap() : null; },
  };
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => api.again(), 120); });
  return api;
})();
