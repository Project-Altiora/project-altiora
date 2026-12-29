const { createMotion, createWheel } = require('./motion.js');
const curve = (T, kick) => { const m = createMotion({ time: () => T, kick }); m.go(1); const out = []; let t = 0; while (m.step(1 / 60) && t < 4) { t += 1 / 60; out.push([t, m.x, m.v]); } return out; };
for (const [T, k] of [[1.6, 0.42], [1.8, 0.42], [2.2, 0.5]]) {
  const c = curve(T, k), at = (p) => c.find((r) => r[1] >= p)[0].toFixed(2);
  console.log('time', T, 'kick', k, 'first frame', (c[0][1] * 100).toFixed(2) + '%', '10%', at(.1), '50%', at(.5), '90%', at(.9), '98%', at(.98), 'peak speed', Math.max(...c.map((r) => r[2])).toFixed(2), 'at', c.reduce((a, r) => (r[2] > a[2] ? r : a))[0].toFixed(2), 'over', Math.max(...c.map((r) => r[1])).toFixed(4));
}
const noise = (a) => 1 + (Math.random() - 0.5) * a;
const flick = (peak, { ms = 1400, tau = 325, rise = 70, hz = 60, cut = 1e9 } = {}) => {
  const list = [], dt = 1000 / hz;
  for (let t = 0; t < Math.min(ms, cut); t += dt) {
    const v = t < rise ? peak * (t + dt) / (rise + dt) : peak * Math.exp(-(t - rise) / tau), d = v * dt / 16.7;
    if (d < 0.4) break;
    list.push([t * noise(0), Math.max(1, Math.round(d * noise(0.12)))]);
  }
  return list;
};
const run = (events, T = 1.6) => {
  const m = createMotion({ time: () => T }), pushes = [];
  const hear = createWheel((w) => { pushes.push([Math.round(now), w]); m.push(w); });
  let now = 0, i = 0;
  const end = events[events.length - 1][0] + 3000;
  for (let t = 0; t < end; t += 1000 / 60) {
    while (i < events.length && events[i][0] <= t) { now = events[i][0]; hear({ deltaY: events[i][1], deltaMode: 0, timeStamp: now, wheelDeltaY: events[i][2] ? -120 * Math.sign(events[i][1]) : -3 * events[i][1] }, { settled: Math.abs(m.x - m.to) < .03 }); i++; }
    m.step(1 / 60);
  }
  return [pushes.length, m.to, pushes.map((p) => p[0]).join(',')];
};
const chain = (gap, n, peak, o) => { const all = []; for (let k = 0; k < n; k++) all.push(...flick(peak, { ...o, cut: k < n - 1 ? gap - 25 : 1e9 }).map(([t, d]) => [t + k * gap, d])); return all; };
const notches = (n, gap, d = 100) => { let t = 0; return Array.from({ length: n }, () => { const r = [t, d, 1]; t += gap * noise(.4); return r; }); };
const bursts = (list) => { const out = []; for (let i = 0; i < list.length; i += 2) { out.push(list[i]); if (list[i + 1]) out.push([list[i][0] + 2, list[i + 1][1]]); } return out; };
const jank = (list, ms) => { const out = []; let t = -1, sum = 0; for (const [a, d] of list) { const slot = Math.floor(a / ms) * ms; if (slot !== t && sum) { out.push([t + ms, sum]); sum = 0; } t = slot; sum += d; } if (sum) out.push([t + ms, sum]); return out; };
const bad = {};
const expect = (name, make, want, tries = 200) => { let ok = 0, seen = {}; for (let k = 0; k < tries; k++) { const r = run(make()); if (r[0] === want) ok++; else seen[r[0]] = (seen[r[0]] || 0) + 1; } console.log(name.padEnd(46), `${ok}/${tries} gave ${want}`, ok < tries ? JSON.stringify(seen) : ''); };
for (const hz of [60, 120]) for (const peak of [12, 40, 110, 260]) expect(`one flick, peak ${peak}, ${hz} Hz`, () => flick(peak, { hz }), 1);
for (const tau of [200, 325, 500, 700]) expect(`one flick, glide ${tau} ms`, () => flick(120, { tau, ms: 4000 }), 1);
for (const gap of [250, 300, 350, 400, 600]) for (const peak of [30, 110]) expect(`three flicks ${gap} ms apart, peak ${peak}`, () => chain(gap, 3, peak), 3);
expect('three flicks 300 ms apart, long glide', () => chain(300, 3, 80, { tau: 600 }), 3);
expect('hard spin of 14 notches', () => notches(14, 18), 1);
expect('stroke of 4 notches, 60 ms', () => notches(4, 60), 1);
expect('three strokes of 4 notches, 420 ms apart', () => [0, 420, 840].flatMap((o) => notches(4, 45).map(([t, d, k]) => [t + o, d, k])), 3);
expect('one notch', () => [[0, 100, 1]], 1);
expect('smallest: one event of 4', () => [[0, 4]], 1);
for (const [n, f] of [['events in pairs', bursts], ['page stuck 33 ms', (l) => jank(l, 33)], ['page stuck 50 ms', (l) => jank(l, 50)]]) {
  expect(`one flick, ${n}`, () => f(flick(110)), 1);
  expect(`three flicks 300 ms apart, ${n}`, () => f(chain(300, 3, 110)), 3);
  expect(`three flicks 400 ms apart, soft, ${n}`, () => f(chain(400, 3, 30)), 3);
}
expect('flick up in the middle of a flick down', () => { const a = flick(110, { cut: 200 }), b = flick(110).map(([t, d]) => [t + 230, -d]); return [...a, ...b]; }, 2);
console.log('steady notches every 120 ms for 8 s:', run(notches(66, 120)));
console.log('steady notches every 90 ms for 8 s:', run(notches(88, 90)));
console.log('slow drag 5 px a frame for 3 s:', run(Array.from({ length: 180 }, (_, k) => [k * 16.7, 5])));
