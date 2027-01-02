// node tests/essentials_logic.test.js
const a = require('assert'), L = require('../src/essentials/logic.js');
// saved progress: broken or old data never breaks the course
for (const bad of ['', 'null', '[]', '{', '7', '{"done":"x","notes":[1],"at":{"1":"z"},"set":{"motion":"no"}}']) a.deepStrictEqual(L.load(bad), L.fresh(), bad);
const s = L.load(JSON.stringify({ name: 'x'.repeat(60), done: ['1', '1', 2], notes: { p1: 'a', z: 4 }, group: 'nobody' }));
a.strictEqual(s.name.length, 24); a.deepStrictEqual(s.done, ['1']); a.deepStrictEqual(s.notes, { p1: 'a' }); a.strictEqual(s.group, 'senior');
a.deepStrictEqual(L.load(JSON.stringify(s)), s);
a.strictEqual(L.load('{"set":{"look":"low"}}').set.look, 'low'); a.strictEqual(L.load('{"set":{"look":"<b>"}}').set.look, '');
// break-even
a.strictEqual(L.breakEven(60, 5, 2), 20); a.strictEqual(L.breakEven(61, 5, 2), 21); a.strictEqual(L.breakEven(0, 5, 2), 0);
a.strictEqual(L.breakEven(.3, .2, .1), 3);
for (const [f, p, c] of [[60, 2, 2], [60, 1, 2], [NaN, 5, 2], [-1, 5, 2], [10, 5, -1]]) a.strictEqual(L.breakEven(f, p, c), null);
// badges: once each, only when done
const b = L.fresh(); a.deepStrictEqual(L.earn(b), []);
Object.assign(b.notes, { p1: 'aa', p2: 'bb', p3: 'cc', p4: 'dd' }); a.deepStrictEqual(L.earn(b), []);
b.notes.p5 = 'ee'; a.deepStrictEqual(L.earn(b), ['spotter']); a.deepStrictEqual(L.earn(b), []);
Object.assign(b.notes, { fixed: '60', price: '5', cost: '2' }); a.deepStrictEqual(L.earn(b), ['sums']);
// the market game: money always adds up, and nobody can spend what they don't have
for (let n = 0; n < 3; n++) for (let p = 3; p <= 8; p++) for (const cash of [20, 21, 60, 333]) for (const made of [-5, 0, 7, 19.6, 999]) {
  const t = L.trade(n, cash, p, made);
  a.strictEqual(t.cash, cash + t.profit); a.ok(t.spent <= cash); a.ok(t.sold <= t.made && t.sold <= t.want); a.strictEqual(t.made, t.sold + t.left); a.strictEqual(t.want, t.sold + t.missed); a.ok(t.cash >= 0);
  a.ok(t.need * p >= t.spent && (t.need - 1) * p < t.spent);
}
a.ok(L.bestRun() > L.MARKET.cash); console.log('best run', L.bestRun());
// the question checker
const bad = ['Would you buy this?', 'Don’t you think it’s a great idea?', 'Do you like tea?', 'How much would you pay?', 'Is the bus late?', 'If I sold soup, what would happen?', 'Will people use it?'];
const good = ['When did you last miss the bus?', 'Tell me about yesterday’s wait', 'What did you do when it broke?', 'How often does that happen?', 'What have you tried?'];
for (const q of bad) a.strictEqual(L.readQuestion(q).ok, false, q); for (const q of good) a.strictEqual(L.readQuestion(q).ok, true, q); a.strictEqual(L.readQuestion('hi'), null);
console.log('logic ok');
// the 3D market: the worked-out light must fit the model it was made for (after changing the model, run tools/essentials_light.js)
const fs = require('fs'), path = require('path'), D = path.join(__dirname, '..', 'src', 'essentials', 'market3d'), { MODEL } = require(path.join(D, 'model.js'));
for (const hi of [true, false]) {
  const o = MODEL(hi), n = (k) => o.mesh[k].p.length / 3, want = Object.keys(o.mesh).reduce((s, k) => s + n(k), 0) + 3 * (n('stall') + n('p1')), light = fs.readFileSync(path.join(D, hi ? 'light.js' : 'light-low.js'), 'utf8').match(/="([^"]+)"/)[1];
  a.strictEqual(Buffer.from(light, 'base64').length, want * 4, hi ? 'light.js' : 'light-low.js');
  for (const k in o.mesh) { const m = o.mesh[k]; a.ok(!m.p.some(Number.isNaN) && !m.nor.some(Number.isNaN), k); a.ok(Math.max(...[m.i.length]) % 3 === 0 && m.i.every((i) => i < n(k)), k); }
  for (let i = 1; i < 9; i++) a.ok(o.mesh['p' + i], 'piece ' + i);
}
console.log('market ok');
