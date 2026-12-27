const fs = require('fs');
const path = require('path');
const source = (name) => fs.readFileSync(path.join(__dirname, '..', 'src', 'journey', name), 'utf8');
const createGestures = new Function('const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));' + source('gestures.js') + '\nreturn createGestures;')();

const problems = [], TICK = 4.000244140625;
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (r, a, b) => a + (b - a) * r();
const pick = (r, list) => list[Math.floor(r() * list.length)];

function run(events, options) {
  const ears = createGestures(options), steps = [];
  for (const [t, by] of events) {
    const what = ears.hear(t, by);
    if (what) steps.push({ t, what, way: ears.way });
  }
  return steps;
}
const pushes = (steps) => steps.filter((s) => s.what === 'push');
function check(name, ok, detail) {
  if (!ok) problems.push(name + ': ' + JSON.stringify(detail));
}

function flick(r, start, { peak = between(r, 18, 500), fade = between(r, 190, 480), rate = pick(r, [8.33, 16.67]), sign = 1, stop = Infinity } = {}) {
  const out = [], ramp = between(r, 40, 110);
  let owed = 0;
  for (let t = 0; t < 3000 && t < stop; t += rate) {
    const at = t < ramp ? peak * (t + rate) / (ramp + rate) : peak * Math.exp(-(t - ramp) / fade), size = at * rate / 16.67 * between(r, .86, 1.14) + owed;
    const whole = Math.floor(size);
    owed = size - whole;
    if (at < .4) break;
    if (whole) out.push([start + t + between(r, -1.5, 1.5), sign * whole]);
  }
  return out;
}
const wheelTurn = (r, start, long, gap, { size = pick(r, [100, 120, 53, 102]), sign = 1, wobble = .2 } = {}) => {
  const out = [];
  for (let t = 0; t < long; t += gap * between(r, 1 - wobble, 1 + wobble)) out.push([start + t, sign * size]);
  return out;
};
const stroke = (r, start, { size = pick(r, [100, 120]), sign = 1 } = {}) => {
  const out = [];
  let t = 0;
  for (let i = 0, n = 3 + Math.floor(r() * 6); i < n; i++, t += between(r, 9, 48)) out.push([start + t, sign * size * pick(r, [1, 1, 1, 2])]);
  return out;
};

for (const [name, events] of [
  ['one notch', [[0, 100]]], ['one notch back', [[0, -100]]], ['one slow notch of a Mac mouse', [[0, 4.000244140625]]],
  ['three events of one pixel', [[0, 1], [16, 1], [32, 1]]], ['two events of two pixels', [[0, 2], [16, 2]]],
]) {
  const steps = run(events);
  check(name + ' is one push', steps.length === 1 && steps[0].what === 'push' && steps[0].way === Math.sign(events[0][1]), steps);
}
check('a finger resting on the pad is no push', !run([[0, 1], [400, 1], [420, 1], [900, -1], [1500, 1]]).length, run([[0, 1], [400, 1], [420, 1], [900, -1], [1500, 1]]));

const slowest = { flick: 0, turn: 0 };
for (let seed = 1; seed <= +(process.argv[2] || 400); seed++) {
  const r = seeded(seed);

  const one = flick(r, 0), a = run(one);
  check('flick ' + seed + ' is one push and its glide nothing more', a.length === 1 && a[0].what === 'push' && a[0].t < 60, { steps: a, first: one.slice(0, 6) });

  const spin = stroke(r, 0), b = run(spin);
  check('hard spin ' + seed + ' is one push', b.length === 1 && b[0].t === 0, { b, spin });

  const apart = between(r, 250, 1100), rest = between(r, 32, 130);
  const first = flick(r, 0, { stop: apart - rest }), second = flick(r, apart), two = run([...first, ...second]), later = pushes(two);
  check('two flicks ' + Math.round(apart) + ' ms apart, seed ' + seed, later.length === 2 && two.length === 2 && later[1].t >= apart - 2, { two, rest, second: second.slice(0, 8) });
  if (later.length === 2) slowest.flick = Math.max(slowest.flick, later[1].t - apart);

  const turned = between(r, 180, 1000), back = run([...flick(r, 0, { stop: turned - 5 }), ...flick(r, turned, { sign: -1 })]);
  check('a flick back ' + Math.round(turned) + ' ms later, seed ' + seed, back.length === 2 && back[1].way === -1 && back[1].t - turned < 60, back);
  if (back.length === 2) slowest.turn = Math.max(slowest.turn, back[1].t - turned);

  const strays = flick(r, 0).flatMap((e, i) => (i > 6 && r() < .06 ? [e, [e[0] + 1, -Math.ceil(r() * 2)]] : [e])), c = run(strays);
  check('stray pixels the other way, seed ' + seed, c.length === 1, c);

  const gap = between(r, 100, 150), long = run(wheelTurn(r, 0, 8000, gap));
  const waits = long.slice(1).map((s, i) => s.t - long[i].t);
  check('a wheel turned for 8 s, a notch every ' + Math.round(gap) + ' ms, seed ' + seed, long[0].what === 'push' && long.length >= 6 && long.length <= 9 && Math.min(...waits) >= 1000 && Math.max(...waits) < 1700, { waits: waits.map(Math.round), steps: long.map((s) => s.what) });

  const slow = between(r, 170, 204), calm = run(wheelTurn(r, 0, 8000, slow, { wobble: .12 }));
  check('a slow steady wheel, a notch every ' + Math.round(slow) + ' ms, seed ' + seed, calm.length >= 6 && calm.length <= 11, calm.map((s) => [Math.round(s.t), s.what]));

  const strokes = [], starts = [];
  for (let i = 0, t = 0; i < 4; i++) {
    const s = stroke(r, t);
    starts.push(t);
    strokes.push(...s);
    t = s[s.length - 1][0] + between(r, 175, 700);
  }
  const d = run(strokes);
  check('four strokes of a wheel, seed ' + seed, d.length === 4 && d.every((s, i) => s.t === starts[i]), { d, starts });

  const singles = [], pause = between(r, 240, 900);
  for (let i = 0; i < 4; i++) singles.push([i * pause, 100]);
  check('four single notches ' + Math.round(pause) + ' ms apart', pushes(run(singles)).length === 4, run(singles));

  const mac = run(wheelTurn(r, 0, 8000, gap, { size: 1 }).map(([t]) => [t, TICK * pick(r, [1, 1, 2, 3, 5, 9])])), eased = run(singles.map(([t]) => [t, -TICK * pick(r, [1, 2])]));
  check('the wheel of a Mac mouse turned for 8 s, a notch every ' + Math.round(gap) + ' ms, seed ' + seed, mac.length >= 6 && mac.length <= 9 && mac.slice(1).every((s, i) => s.t - mac[i].t >= 1000), mac.map((s) => [Math.round(s.t), s.what]));
  check('four single notches of a Mac mouse ' + Math.round(pause) + ' ms apart', pushes(eased).length === 4, eased);

  const free = [];
  for (let t = 0, v = between(r, 3, 9); v > .5; ) {
    free.push([t, 120]);
    const wait = 120 / v;
    t += wait;
    v *= Math.exp(-wait / between(r, 700, 1100));
  }
  const spun = run(free);
  check('a wheel left spinning, seed ' + seed, spun.length === 1, spun);

  const late = [];
  for (const [t, by] of flick(r, 0)) {
    const last = late[late.length - 1];
    if (last && r() < .4 && Math.sign(last[1]) === Math.sign(by)) last[1] += by, last[0] = t;
    else late.push([t, by]);
  }
  check('events merged by a busy page, seed ' + seed, run(late).length === 1, { got: run(late), late: late.slice(0, 12) });

  const drag = [];
  let v = between(r, .7, 1.6);
  for (let t = 0; t < 4000; t += 16.67) {
    v = Math.max(.6, Math.min(1.8, v + between(r, -.07, .07)));
    drag.push([t, Math.max(1, Math.round(v * 16.67 * between(r, .85, 1.15)))]);
  }
  const dragged = run(drag);
  check('two fingers dragging for 4 s, seed ' + seed, dragged.length >= 3 && dragged.length <= 5, dragged.map((s) => [Math.round(s.t), s.what]));
}
check('a second flick is heard soon after it starts', slowest.flick < 125, slowest);
check('a flick back is heard at once', slowest.turn < 45, slowest);

process.stdout.write(JSON.stringify({ problems: problems.slice(0, 40), count: problems.length, slowest }));
