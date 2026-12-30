const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (name) => fs.readFileSync(path.join('/home/user/project-altiora', 'src', 'journey', name + '.js'), 'utf8');
globalThis.innerHeight = 900;
const { createMotion, createWheel, createThumb } = new Function(read('maths') + read('motion') + ';return { createMotion, createWheel, createThumb };')();
const [FORWARD, BACK] = ['FORWARD', 'BACK'].map((name) => JSON.parse(read('start').match(new RegExp(name + ' = (\\[[^\\]]+\\])'))[1]));
const time = (leg, way) => (way > 0 ? FORWARD : BACK)[leg];
const LAST = FORWARD.length, FRAME = 1 / 60, only = process.argv[2];

let seed = 7;
const chance = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (a, b) => a + chance() * (b - a), pick = (...list) => list[Math.floor(chance() * list.length)];

const play = (motion, seconds = 6) => {
  const seen = [];
  for (let t = 0; t < seconds; t += FRAME) {
    const on = motion.step(FRAME);
    seen.push({ t: t + FRAME, x: motion.x, v: motion.v });
    if (!on) break;
  }
  return seen;
};
const trip = (from, to) => {
  const motion = createMotion({ last: LAST, time, from });
  motion.go(to);
  return play(motion);
};
const when = (seen, from, to, share) => seen.find((s) => (s.x - from) / (to - from) >= share).t;

const flick = ({ peak, tau = 325, rise = 80, hz = 60, rough = 0.1, until = 3500 }) => {
  const list = [], dt = 1000 / hz;
  for (let t = 0; t < until; t += dt) {
    const v = t < rise ? peak * Math.min(1, (t + dt) / Math.min(rise, 90)) * (1 + (chance() - 0.5) * rough) : peak * Math.exp(-(t - rise) / tau) * (1 + (chance() - 0.5) * 0.12);
    const by = v * dt / 16.7;
    if (by < 0.4 && t > rise) break;
    list.push([t, Math.max(1, Math.round(by))]);
  }
  return list;
};
const any = (more) => flick({ peak: between(15, 200), tau: between(200, 600), rise: between(40, 120), hz: pick(60, 120), rough: 0.2, ...more });
const pairs = (list) => list.map(([t, by], i) => (i % 2 ? [list[i - 1][0] + 2, by] : [t, by]));
const stuck = (ms) => (list) => {
  const slots = new Map();
  for (const [t, by] of list) { const slot = Math.floor(t / ms) * ms + ms; slots.set(slot, (slots.get(slot) || 0) + by); }
  return [...slots];
};
const SHAPES = { 'a smooth page': (list) => list, 'events in pairs': pairs, 'a page stuck for 33 ms': stuck(33), 'a page stuck for 50 ms': stuck(50) };
const coasting = (rate, tau, brake) => {
  const slots = new Map();
  for (let t = 0, turnedBy = 0, n = 0, speed = rate; speed > 0.5 && t < 12000; t += 1, speed += -speed / tau - brake / 1000) {
    turnedBy += speed / 1000;
    if (turnedBy > n) { n++; const slot = Math.ceil(t / 16.667) * 16.667; slots.set(slot, (slots.get(slot) || 0) + 100); }
  }
  return [...slots].map(([t, by]) => [t, by, 'notch']);
};
const notches = (n, gap, by = 100, start = 0) => Array.from({ length: n }, (_, i) => [start + i * gap, by, 'notch']);

const turned = (events, options = {}) => {
  const motion = createMotion({ last: LAST, time, from: options.from || 0 }), pushes = [];
  let at = 0;
  const hear = createWheel((way) => { pushes.push([at, way, motion.x, motion.to]); motion.push(way); });
  const list = [...events].sort((a, b) => a[0] - b[0]), end = list[list.length - 1][0] + 4000;
  for (let t = 0, i = 0; t < end; t += 1000 * FRAME) {
    for (; i < list.length && list[i][0] <= t; i++) {
      const [when, by, kind] = list[i];
      at = when;
      hear({ deltaY: by, deltaMode: options.mode || 0, timeStamp: when, wheelDeltaY: options.mode ? undefined : kind ? -120 * Math.sign(by) : -3 * by }, { settled: Math.abs(motion.x - motion.to) < 0.03 });
    }
    motion.step(FRAME);
  }
  return { pushes, to: motion.to, x: motion.x };
};
const counts = (what, events, wanted, options) => {
  const { pushes } = turned(events, options);
  assert.equal(pushes.length, wanted, `${what} counts as ${pushes.length} (${pushes.map((p) => Math.round(p[0])).join(', ')} ms)`);
};
const share = (what, tries, least, make) => {
  let good = 0;
  for (let i = 0; i < tries; i++) { const { events, wanted } = make(); if (turned(events).pushes.length === wanted) good++; }
  assert.ok(good / tries >= least, `${what}: ${good} of ${tries} counted right`);
};


const bad = {};
for (let i = 0; i < 3000; i++) {
  const a = [between(25, 220), between(700, 2600), between(0, 30)], ev = coasting(...a), r = turned(ev), n = r.pushes.length;
  if (n !== 1) { bad[n] = (bad[n] || 0) + 1; if (i < 90) { const list = ev.map((e) => e[0]); console.log(n, a.map(Math.round).join(' '), 'length', Math.round(list[list.length - 1]), 'extra at', r.pushes.slice(1).map((p) => { const k = list.findIndex((t) => t >= p[0]); return Math.round(p[0]) + ' gap ' + Math.round(list[k] - list[k - 1]) + ' before ' + Math.round(list[k - 1] - list[k - 2]) + ' size ' + ev[k][1]; }).join(' | ')); } }
}
console.log(bad);
