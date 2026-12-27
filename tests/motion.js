const fs = require('node:fs'), path = require('node:path');
const source = ['motion.js'].map((n) => fs.readFileSync(path.join(__dirname, '../src/journey', n), 'utf8')).join('\n');
const journey = fs.readFileSync(path.join(__dirname, '../src/journey/journey.js'), 'utf8');
const createMover = new Function(source + '\nreturn createMover;')();
const [, reel, sheet] = journey.match(/const REEL = (\{[^}]+\}), SHEET = (\{[^}]+\});/).map((t, i) => (i ? new Function('return ' + t)() : t));
const problems = [], wrong = (what) => problems.push(what);

function run(m, until, frame = 1000 / 60) {
  const path = [[0, m.at]];
  for (let t = frame; t <= until + 1e-6; t += frame) {
    m.step(frame / 1000);
    path.push([t, m.at]);
  }
  return path;
}
const first = (path, test) => (path.find(([, at]) => test(at)) || [Infinity])[0];

for (const [name, kind] of [['the film', reel], ['the letter', sheet]]) for (const frame of [1000 / 120, 1000 / 60, 1000 / 30, 1000 / 15]) for (const [from, to] of [[0, 1], [1, 0]]) {
  const m = createMover(kind, from), way = to - from, where = `${name}, ${Math.round(1000 / frame)} frames a second, ${from} to ${to}`;
  m.send(to);
  const path = run(m, 1600, frame);
  if (Math.abs(path[1][1] - from) < .012 * frame / 8) wrong(where + ' does not answer in the first frame: ' + path[1][1]);
  if (path.some(([, at], i) => i && (at - path[i - 1][1]) * way < 0)) wrong(where + ' turns round on the way');
  if (path.some(([, at]) => (at - to) * way > 1e-9)) wrong(where + ' goes past its end');
  const near = first(path, (at) => Math.abs(at - to) < .1), rest = first(path, (at) => at === to);
  if (near > 500) wrong(`${where} is near its end only after ${near | 0} ms`);
  if (rest > 1150) wrong(`${where} rests only after ${rest | 0} ms`);
}

for (const frame of [1000 / 120, 1000 / 60, 1000 / 30]) {
  const far = createMover(reel, 0);
  far.send(3);
  const path = run(far, 3000, frame), fastest = Math.max(...path.slice(1).map(([t, at], i) => (at - path[i][1]) / (t - path[i][0]) * 1000));
  if (fastest > reel.most + 1e-6) wrong('three stages in one go pass at ' + fastest.toFixed(1) + ' stages a second');
  if (first(path, (at) => at > 2.9) > 1050) wrong('three stages in one go take ' + first(path, (at) => at > 2.9) + ' ms');
  if (path.some(([, at]) => at > 3)) wrong('three stages in one go shoot past the end');

  for (let turned = frame; turned < 900; turned += frame) for (const back of [0, 2]) {
    const m = createMover(reel, 0);
    m.send(1);
    run(m, turned, frame);
    const place = m.at;
    m.send(back);
    m.step(frame / 1000);
    if ((m.at - place) * (back - place) <= 0) wrong(`a new gesture ${turned | 0} ms into a move is not answered in its first frame`);
    const way = Math.sign(back - m.at), path = run(m, 2600, frame);
    if (path.some(([, at], i) => i && (at - path[i - 1][1]) * way < -1e-9)) wrong(`a new gesture ${turned | 0} ms into a move wavers`);
    if (m.at !== back) wrong(`a new gesture ${turned | 0} ms into a move ends at ${m.at}`);
  }
}

for (const speed of [-6, -2, 0, 2, 6]) for (const at of [.02, .3, .7, .98]) for (const to of [0, 1]) {
  const m = createMover(reel, at);
  m.speed = speed;
  m.send(to);
  const path = run(m, 1600);
  if (path.some(([, p]) => p < -1e-9 || p > 1 + 1e-9)) wrong(`let go at ${at} with ${speed} stages a second, it leaves the way to ${to}`);
  if (m.at !== to) wrong(`let go at ${at} with ${speed} stages a second, it ends at ${m.at} instead of ${to}`);
}

console.log(JSON.stringify({ problems: problems.slice(0, 40), count: problems.length }));
