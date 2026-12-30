const mix = (a, b, t) => a + (b - a) * t, part = (x) => Math.min(1, Math.max(0, x)), soft = (u) => u * u * (3 - 2 * u);
const clock = () => Math.max(document.timeline.currentTime || 0, performance.now() - 17);
const after = (ms, ours) => new Promise((done) => setTimeout(() => done(ours()), ms));
const fade = (el, from, to, ms) => el.animate({ opacity: [from, to] }, { duration: ms, easing: 'ease-out', fill: 'both' });
function put(parent, name) {
  const el = document.createElement('div');
  el.className = name;
  parent.append(el);
  return el;
}
function ground(colour) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 2;
  g.fillStyle = colour;
  g.fillRect(0, 0, 2, 2);
  return c;
}
function createSwing(stand) {
  let leg = null, runs = [];
  const along = (now) => { const u = part((now - leg.t0) / 1000 / leg.D), w = 1 - u; return w * w * (1 + 2 * u) * leg.p0 + u * w * w * leg.D * leg.v0 + u * u * (3 - 2 * u) * leg.p1; };
  const pace = (now) => (along(now + 1) - along(now - 1)) * 500;
  function play(p1, D, p0 = along(clock()), v0 = pace(clock())) {
    const now = clock(), old = runs, steps = Math.max(2, Math.ceil(D * 60)), all = [], mine = leg = { t0: now, D, p0, v0, p1 };
    for (let i = 0; i <= steps; i++) all.push(stand(along(now + D * 1000 * i / steps), now + D * 1000 * i / steps));
    runs = all[0].map(([el], i) => {
      const a = el.animate({ transform: all.map((s) => s[i][1]) }, { duration: D * 1000, fill: 'both' });
      a.startTime = now;
      return a;
    });
    for (const a of old) a.cancel();
    return (p) => {
      let t = 0;
      while (t < D && (p1 > p0 ? along(now + t * 1000) < p : along(now + t * 1000) > p)) t += 1 / 120;
      return after(Math.min(D, t) * 1000 + 8, () => leg === mine);
    };
  }
  return {
    play,
    hold(p) { leg = { t0: 0, D: 1, p0: p, v0: 0, p1: p }; for (const [el, transform] of stand(p, clock())) el.style.transform = transform; },
    stop() { runs = []; leg = null; },
    get at() { return leg && along(clock()); },
    get left() { return leg ? Math.max(0, leg.D * 1000 - clock() + leg.t0) : 0; },
    get still() { return !leg || !leg.t0; },
  };
}
