const src = require('fs').readFileSync('./try-motion.js', 'utf8');
const cut = src.slice(0, src.indexOf('for (const [T, k]')) + src.slice(src.indexOf('const noise'), src.indexOf('const bad'));
const m = new (require('module'))('x'); m.paths = module.paths; m.filename = __dirname + '/x.js';
m._compile(cut + `
let seed = 7; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; const R = (a, b) => a + rnd() * (b - a), pick = (...l) => l[Math.floor(rnd() * l.length)];
const one = (peak, tau, rise, hz, rough) => { const list = [], dt = 1000 / hz; for (let t = 0; t < 3500; t += dt) { const v = t < rise ? peak * Math.min(1, (t + dt) / Math.min(rise, 90)) * (1 + (rnd() - .5) * rough) : peak * Math.exp(-(t - rise) / tau) * (1 + (rnd() - .5) * .1), d = v * dt / 16.7; if (t > rise && d < .4) break; list.push([t, Math.max(1, Math.round(d))]); } return list; };
const shapes = { plain: (x) => x, bursts, 'jank 33': (x) => jank(x, 33), 'jank 50': (x) => jank(x, 50) };
for (const [rest, label] of [[[8, 24], 'no rest between them'], [[30, 90], 'finger rests 30 to 90 ms']]) for (const [lo, hi] of [[240, 300], [300, 400], [400, 700]]) {
  const row = [];
  for (const name in shapes) {
    let ok = 0, few = 0, many = 0; const n = 1500;
    for (let k = 0; k < n; k++) {
      const c = Math.floor(R(2, 5)), all = []; let t = 0;
      for (let i = 0; i < c; i++) { const a = [R(15, 200), R(200, 600), R(40, 120), pick(60, 120), .2], next = R(lo, hi), hold = R(...rest); all.push(...one(...a).filter((e) => i === c - 1 || e[0] < next - hold).map(([x, d]) => [x + t, d])); t += next; }
      const r = run(shapes[name](all)); r[0] === c ? ok++ : r[0] < c ? few++ : many++;
    }
    row.push(name + ' ' + (ok / n * 100).toFixed(1) + '% (-' + few + ' +' + many + ')');
  }
  console.log(label.padEnd(26), (lo + '-' + hi + ' ms').padEnd(11), row.join(' | '));
}
let bad = 0, n = 4000; for (let k = 0; k < n; k++) { const r = run(pick(...Object.values(shapes))(one(R(4, 300), R(150, 750), R(30, 260), pick(60, 90, 120), R(0, .5)))); if (r[0] !== 1) bad++; }
console.log('one flick of any shape counted once:', n - bad, 'of', n);
`, m.filename);
