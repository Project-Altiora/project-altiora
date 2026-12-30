const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (name) => fs.readFileSync(path.join(__dirname, '..', 'src', 'journey', name + '.js'), 'utf8');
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

const checks = {
  moves() {
    for (let leg = 0; leg < LAST; leg++) for (const way of [1, -1]) {
      const [from, to] = way > 0 ? [leg, leg + 1] : [leg + 1, leg], seen = trip(from, to), where = `stage ${from} to ${to}: `;
      const gone = Math.abs(seen[0].x - from), speeds = seen.map((s) => s.v * way), top = speeds.indexOf(Math.max(...speeds));
      assert.ok(gone > 0.005, where + `the first frame moves by ${(gone * 100).toFixed(2)} % only`);
      assert.ok(speeds.every((v, i) => !i || (i <= top ? v >= speeds[i - 1] - 1e-9 : v <= speeds[i - 1] + 1e-9)), where + 'the speed rises and falls more than once');
      assert.ok(speeds[top] > 1.5 * speeds[0] && speeds[top] < 1.7, where + 'the top speed is ' + speeds[top].toFixed(2) + ' stages a second');
      assert.ok(seen.every((s) => (to - s.x) * way >= -1e-9), where + 'the picture runs past the stage and comes back');
      const [half, near] = [0.5, 0.98].map((part) => when(seen, from, to, part));
      assert.ok(half > 0.35 && half < 0.75, where + `half way after ${half.toFixed(2)} s`);
      assert.ok(near > 1.1 && near < 2.5, where + `as good as there after ${near.toFixed(2)} s`);
      assert.equal(seen[seen.length - 1].x, to, where + 'it never comes to rest');
    }
  },

  changes() {
    const fair = 1.05 * Math.max(...[0, 1, 2].map((n) => Math.max(...trip(n, n + 1).map((s, i, all) => Math.abs(s.x - (i ? all[i - 1].x : n))))));
    for (let t = 1; t < 110; t += 4) for (const way of [1, -1]) {
      const motion = createMotion({ last: LAST, time, from: 1 });
      motion.go(2);
      for (let i = 0; i < t; i++) motion.step(FRAME);
      const { x, v } = motion, there = 2 - x < 1e-3;
      assert.equal(motion.push(way), true);
      assert.equal(motion.x, x, 'a push in the middle of a move makes the picture jump');
      if (way > 0) {
        assert.equal(motion.to, 3, 'a push in the middle of a move is not counted');
        assert.ok(motion.v >= v, 'a push onwards slows the picture down');
      } else {
        assert.equal(motion.to, 1, 'a push back in the middle of a move is not counted');
        assert.ok(motion.v < 0 || there || motion.v <= 0.31 * v, 'a push back goes on the old way');
      }
      const seen = play(motion), steps = seen.map((s, i) => Math.abs(s.x - (i ? seen[i - 1].x : x)));
      assert.ok(Math.max(...steps) < 2 * fair, `pushed after ${t} frames, the picture leaps`);
      if (way < 0) assert.ok(seen[5].x < x, 'a push back is not answered at once');
      assert.equal(seen[seen.length - 1].x, motion.to);
    }
    const two = createMotion({ last: LAST, time });
    two.go(1);
    for (let i = 0; i < 12; i++) two.step(FRAME);
    two.push(1);
    const quick = 12 * FRAME + when(play(two), 0, 2, 0.99), slow = when(trip(0, 1), 0, 1, 0.99) + when(trip(1, 2), 1, 2, 0.99);
    assert.ok(quick < 0.8 * slow, `two quick pushes take ${quick.toFixed(2)} s, two slow ones ${slow.toFixed(2)} s`);
    const all = when(trip(0, LAST), 0, LAST, 0.99);
    assert.ok(all < 2.2 * when(trip(0, 1), 0, 1, 0.99), `from the opening to the letter takes ${all.toFixed(2)} s`);
  },

  gestures() {
    counts('one notch of a mouse', notches(1, 0), 1);
    counts('the smallest push of a trackpad', [[0, 4]], 1);
    counts('a push of 1 pixel an event', Array.from({ length: 6 }, (_, i) => [i * 16, 1]), 1);
    counts('a hard spin', notches(14, 18, 120), 1);
    counts('a very hard spin', notches(60, 16, 600), 1);
    counts('four notches in one stroke', notches(4, 60), 1);
    counts('three strokes of four notches', [0, 420, 840].flatMap((t) => notches(4, 45, 100, t)), 3);
    counts('three single notches, slowly', notches(3, 450), 3);
    counts('two notches 320 ms apart', notches(2, 320), 2);
    counts('one notch counted in lines', notches(1, 0, 3), 1, { mode: 1 });
    counts('three notches counted in lines', notches(3, 400, 3), 3, { mode: 1 });
    share('one spin of a wheel that runs on by itself', 700, 0.97, () => ({ events: coasting(between(25, 220), between(700, 2600), between(0, 30)), wanted: 1 }));
    for (const peak of [12, 40, 110, 260]) for (const hz of [60, 120]) counts(`one flick of ${peak}`, flick({ peak, hz }), 1);
    for (const tau of [200, 500, 700]) counts(`one flick gliding on for ${tau} ms`, flick({ peak: 120, tau }), 1);
    for (const gap of [300, 350, 400, 600]) counts(`three flicks ${gap} ms apart`, [0, 1, 2].flatMap((i) => flick({ peak: 110, until: i < 2 ? gap - 25 : 3500 }).map(([t, by]) => [t + i * gap, by])), 3);
    const back = [...flick({ peak: 110, until: 200 }), ...flick({ peak: 110 }).map(([t, by]) => [t + 230, -by])];
    counts('a flick back in the middle of a flick', back, 2);
    assert.equal(turned(back).to, 0, 'a flick back does not turn the move round');
  },

  shapes() {
    for (const [name, shape] of Object.entries(SHAPES)) share('one flick of any shape, ' + name, 700, 1, () => ({ events: shape(any({ peak: between(4, 300), tau: between(150, 750), rise: between(30, 260), rough: between(0, 0.5) })), wanted: 1 }));
    const some = (low, high, shape, rest) => () => {
      const wanted = Math.floor(between(2, 5)), events = [];
      for (let i = 0, t = 0; i < wanted; i++) {
        const next = between(low, high), until = i < wanted - 1 ? next - between(...rest) : 3500;
        events.push(...any({ until }).map(([at, by]) => [at + t, by]));
        t += next;
      }
      return { events: shape(events), wanted };
    };
    const APART = [[240, 300], [300, 400], [400, 700]], LANDS = [30, 90], AT_ONCE = [8, 24];
    const LEAST = { 'a smooth page': [0.99, 0.99, 0.99], 'events in pairs': [0.93, 0.95, 0.98], 'a page stuck for 33 ms': [0.88, 0.93, 0.96], 'a page stuck for 50 ms': [0.77, 0.86, 0.93] };
    for (const [name, shape] of Object.entries(SHAPES)) APART.forEach(([low, high], i) => share(`two to four flicks ${low} to ${high} ms apart, ${name}`, 700, LEAST[name][i], some(low, high, shape, LANDS)));
    APART.forEach(([low, high], i) => share(`two to four flicks ${low} to ${high} ms apart, each right on the glide of the last one`, 700, [0.72, 0.88, 0.94][i], some(low, high, SHAPES['a smooth page'], AT_ONCE)));
  },

  steady() {
    for (const gap of [90, 120, 150]) {
      const pushes = turned(notches(Math.round(8000 / gap), gap)).pushes.filter((p) => p[3] < LAST), what = `turning the wheel for 8 s, a notch every ${gap} ms, `;
      assert.ok(pushes.length >= 3, what + `moves ${pushes.length} stages`);
      for (const [t, , x, to] of pushes.slice(1)) assert.ok(Math.abs(x - to) < 0.03, what + `leaves a stage after ${Math.round(t)} ms before it is there`);
    }
    const strokes = Array.from({ length: 24 }, (_, i) => notches(4, 35, 100, i * 265)).flat(), hard = [...notches(16, 18, 120), ...notches(60, 120, 120, 400)];
    assert.ok(turned(strokes).pushes.length >= 4, 'stroke after stroke stops moving the film');
    assert.ok(turned(hard).pushes.length >= 4, 'turning on after a hard spin stops moving the film');
    assert.equal(turned(Array.from({ length: 45 }, (_, i) => [i * 16.7, 3])).pushes.length, 1, 'a slow push of less than a second moves more than one stage');
  },

  thumb() {
    const drag = (from, steps, going) => {
      const motion = createMotion({ last: LAST, time, from }), thumb = createThumb(motion, { last: LAST });
      if (going) { motion.go(from + going); for (let i = 0; i < 20; i++) motion.step(FRAME); }
      let t = 0, y = 600;
      thumb.down(200, y, t);
      const path = [motion.x];
      for (const [dy, dt] of steps) { y -= dy; t += dt; thumb.move(200, y, t); motion.step(FRAME); path.push(motion.x); }
      thumb.up(t + 8);
      return { to: motion.to, x: motion.x, path, motion };
    };
    const swipe = (far, ms, n = Math.max(2, Math.round(ms / 16))) => Array.from({ length: n }, () => [far / n, ms / n]);
    assert.equal(drag(1, swipe(300, 160)).to, 2, 'a long swipe');
    assert.equal(drag(1, swipe(14, 60)).to, 2, 'a very short swipe');
    assert.equal(drag(1, [[16, 30]]).to, 2, 'a swipe of a single step');
    assert.equal(drag(1, [[-16, 30]]).to, 0, 'a swipe back of a single step');
    assert.equal(drag(1, [[3, 30]]).to, 1, 'a finger that only trembles');
    assert.equal(drag(1, [...swipe(60, 120), [0, 900]]).to, 2, 'a short swipe with the finger left down');
    assert.equal(drag(1, swipe(-40, 90)).to, 0, 'a short swipe back');
    assert.equal(drag(1, swipe(2000, 200)).to, 2, 'a swipe over the whole screen moves more than one stage');
    assert.equal(drag(0, swipe(-300, 160)).to, 0, 'a swipe back on the opening');
    assert.equal(drag(1, swipe(200, 160), 1).to, 3, 'a swipe on during a move');
    assert.equal(drag(1, swipe(-200, 160), 1).to, 1, 'a swipe back during a move');
    const slow = drag(1, swipe(280, 1500));
    assert.ok(slow.path.some((x) => x > 1.3 && x < 1.7), 'the picture does not follow the finger');
    assert.ok(slow.path.every((x, i) => !i || Math.abs(x - slow.path[i - 1]) < 0.05), 'the picture leaps under a slow finger');
    for (let i = 0; i < 3000; i++) {
      const from = Math.floor(between(0, LAST)), steps = Array.from({ length: Math.floor(between(1, 5)) }, () => swipe(between(-260, 260), between(30, 500))).flat();
      const { to, motion } = drag(from, steps, pick(0, 0, 1));
      assert.ok(Number.isInteger(to) && to >= 0 && to <= LAST && !motion.held, 'a swipe leaves the film between two stages: ' + to);
      play(motion);
      assert.equal(motion.x, to, 'a swipe does not come to rest on a stage');
    }
  },
};

for (const [name, check] of Object.entries(checks)) if (!only || only === name) { check(); console.log(name, 'ok'); }
