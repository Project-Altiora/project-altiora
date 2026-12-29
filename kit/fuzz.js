const src = require('fs').readFileSync('./try-motion.js', 'utf8');
const cut = src.slice(0, src.indexOf('for (const [T, k]')) .replace('const curve', 'const curve') + src.slice(src.indexOf('const noise'), src.indexOf('const bad'));
const m = new (require('module'))('x'); m.paths = module.paths; m.filename = __dirname + '/x.js';
m._compile(cut + `
const R = (a, b) => a + Math.random() * (b - a), pick = (...l) => l[Math.floor(Math.random() * l.length)];
const one = (peak, tau, rise, hz, rough) => { const list = [], dt = 1000 / hz; for (let t = 0; t < 3500; t += dt) { const v = t < rise ? peak * Math.min(1, (t + dt) / Math.min(rise, 90)) * (1 + (Math.random() - .5) * rough) : peak * Math.exp(-(t - rise) / tau) * (1 + (Math.random() - .5) * .1), d = v * dt / 16.7; if (t > rise && d < .4) break; list.push([t, Math.max(1, Math.round(d))]); } return list; };
const shape = (l) => pick((x) => x, (x) => x, bursts, (x) => jank(x, 33), (x) => jank(x, 50))(l);
let n = 6000, wrong = {}, sample = null;
for (let k = 0; k < n; k++) { const a = [R(4, 300), R(150, 750), R(30, 260), pick(60, 90, 120), R(0, .5)], r = run(shape(one(...a))); if (r[0] !== 1) { wrong[r[0]] = (wrong[r[0]] || 0) + 1; sample = [a.map((v) => +v.toFixed(2)), r[2]]; } }
console.log('one flick, any shape:', n - Object.values(wrong).reduce((a, b) => a + b, 0), 'of', n, 'counted once', JSON.stringify(wrong), JSON.stringify(sample));
wrong = {}; sample = null;
for (let k = 0; k < n; k++) {
  const c = Math.floor(R(2, 5)), all = []; let t = 0; const why = [];
  for (let i = 0; i < c; i++) { const a = [R(15, 200), R(200, 600), R(40, 120), 60, .2], next = R(240, 700); why.push(Math.round(next)); all.push(...one(...a).filter((e) => i === c - 1 || e[0] < next - 24).map(([x, d]) => [x + t, d])); t += next; }
  const r = run(shape(all)); if (r[0] !== c) { wrong[(r[0] - c)] = (wrong[(r[0] - c)] || 0) + 1; sample = [c, why, r[2]]; }
}
console.log('2 to 4 flicks, 240 to 700 ms apart, any strength:', n - Object.values(wrong).reduce((a, b) => a + b, 0), 'of', n, 'all counted', JSON.stringify(wrong), JSON.stringify(sample));
`, m.filename);
