const test = require('node:test'), assert = require('node:assert'), R = require('../src/climb/rocks.js');
test('stones: every point is a real number, outward normals, triangles in range, each level finer than the last', () => {
  const s = R.shapes(3), v = s.P.length / 3 / R.KINDS.length; assert.equal(v, 642); for (const a of [s.P, s.N, s.K]) for (const x of a) assert.ok(Number.isFinite(x));
  for (let i = 0; i < s.P.length; i += 3) { const l = Math.hypot(s.N[i], s.N[i + 1], s.N[i + 2]); assert.ok(Math.abs(l - 1) < 1e-4); assert.ok(Math.hypot(s.P[i], s.P[i + 1], s.P[i + 2]) < 2.2); }
  s.parts.forEach((p, k) => { assert.deepEqual(p.map(x => x.n / 3), [80, 320, 1280]); for (const { from, n } of p) for (let i = from; i < from + n; i++) assert.ok(s.I[i] >= k * v && s.I[i] < (k + 1) * v); });
  let out = 0; for (let i = 0; i < s.P.length; i += 3) if (s.P[i] * s.N[i] + s.P[i + 1] * s.N[i + 1] + s.P[i + 2] * s.N[i + 2] > 0) out++; assert.ok(out / (s.P.length / 3) > .97);
});
const camp = { c: [0, 0, 100], X: [1, 0], up: [0, 1], look: 180 }, world = { ground: (x, y) => 100 + y * .6, rock: x => x > 0 ? .9 : 0, sun: () => 1, route: [[0, -900, 0], [0, 900, 0]], camps: [camp], box: [-800, -900, 800, 900] };
test('scatter: same every time, clear of the route and the tents, more where there is rock', () => {
  const a = R.scatter(world), b = R.scatter(world); assert.deepEqual(a, b); assert.ok(a.length > 200, a.length);
  for (const [x, y, z, s, qx, qy, qz, qw] of a) { assert.ok(Math.abs(Math.hypot(qx, qy, qz, qw) - 1) < 1e-6); if (Math.abs(y) < 880) assert.ok(Math.abs(x) >= 17 + s * .7, `route ${x} ${s}`); assert.ok(Math.hypot(x / (104 + s * .5), y / (66 + s * .5)) > .97, `camp ${x} ${y} ${s}`); if (y < 0 && y > -380 && Math.abs(x) < 60) assert.ok(s <= 9.01, `in the way ${x} ${y} ${s}`); assert.ok(z < 100 + y * .6 + s); }
  assert.ok(a.filter(o => o[0] > 0).length > a.filter(o => o[0] < 0).length * 2); assert.ok(R.scatter({ ...world, most: 100 }).length < a.length * .6);
});
const turn = (q, v) => { const [x, y, z, w] = q, c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], t = c([x, y, z], v).map((e, i) => e + w * v[i]), u = c([x, y, z], t); return v.map((e, i) => e + 2 * u[i]); };
const UNDER = [[0, 0, -.12], [-.78, -.78, -.12], [.78, -.78, -.12], [-.78, .78, -.12], [.78, .78, -.12], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
test('nothing floats: on slopes, ridges and drops, the underside of every stone is in the ground', () => {
  const grounds = { slope: (x, y) => y * 1.1, ridge: (x, y) => 400 - Math.abs(x - 200) * 1.2 + y * .4, steps: (x, y) => y * .7 + 40 * Math.sin(x / 45) * Math.cos(y / 60) };
  for (const [name, ground] of Object.entries(grounds)) { const all = R.scatter({ ...world, ground, camps: [] }); assert.ok(all.length > 150, `${name} ${all.length}`);
    for (const o of all) { const S = R.KINDS[o[12]].s; for (const [a, b, c] of UNDER) { const v = turn(o.slice(4, 8), [a * S[0], b * S[1], c * S[2]]).map(e => e * o[3]); assert.ok(o[2] + v[2] <= ground(o[0] + v[0], o[1] + v[1]) + .01, `${name}: ${o.slice(0, 4)}`); } } }
});
test('and when finer ground arrives under them, they are set down on that too', () => {
  const before = (x, y) => y * 1.1, after = (x, y) => y * 1.1 + 9 * Math.sin(x / 13) * Math.cos(y / 17) - 5, all = R.scatter({ ...world, ground: before, camps: [] });
  for (const o of all) { const S = R.KINDS[o[12]].s, z = R.settle(o, o[12], after); for (const [a, b, c] of UNDER) { const v = turn(o.slice(4, 8), [a * S[0], b * S[1], c * S[2]]).map(e => e * o[3]); assert.ok(z + v[2] <= after(o[0] + v[0], o[1] + v[1]) + .01); } }
});
test('a stone is drawn exactly as near the camera as the ground it lies on, or its buried half would show', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/climb/mountain.js'), 'utf8'), rock = src.slice(src.indexOf('    rock: ['), src.indexOf('    deepRock:'));
  assert.match(rock, /float pull=floor\(i2\.z\*\.5\);/); assert.match(rock, /gl_Position\.z-=12\.\*pull\/max/); assert.match(src, /PULL\.ledge\}\.\/max/); assert.match(src, /g === main \? PULL\.main : PULL\.leg/);
});
test('loading the stones leaves every other shape alone', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/climb/mountain.js'), 'utf8'), load = src.slice(src.indexOf('async function rocks()'));
  assert.ok(load.indexOf('gl.bindVertexArray(null)') < load.indexOf('gl.ELEMENT_ARRAY_BUFFER, s.I'), 'unbind first'); assert.match(src, /gl\.depthMask\(true\); gl\.bindVertexArray\(null\);/);
});
