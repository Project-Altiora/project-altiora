const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/climb/logic.js');
const C = require('../src/climb/content.js');
for (let n = 1; n <= L.CAMPS; n++) require(`../src/climb/camps/camp-${n}.js`);

const camps = C.camps.filter(Boolean), four = C.camps[4];
const pts = (p, t) => { const m = L.matchAnswer(p, t); return m ? m.points : null; };
const quickOf = t => Object.entries(t.moves).find(([, v]) => typeof v === 'object')[0];

/* ---------- fights ---------- */
test('the worked example from the approved contents comes out exactly', () => {
  let s = L.newFight(four.fight); const after = [];
  for (const id of ['five', 'scroll', 'talk', 'breathe']) { s = L.play(L.strike(s), id); after.push(s.health); }
  assert.deepEqual(after, [90, 65, 60, 45]);
});
test('the same move twice in a row is halved, and full again after a different one', () => {
  let s = L.newFight({ turns: [{ damage: 40, moves: { talk: 20 } }, { damage: 40, moves: { talk: 20 } }, { damage: 10, moves: { talk: 20, five: 10 } }, { damage: 30, moves: { talk: 20 } }] });
  s = L.play(L.strike(s), 'talk'); assert.equal(s.gained, 20);
  s = L.play(L.strike(s), 'talk'); assert.equal(s.gained, 10); assert.equal(s.halved, true);
  s = L.play(L.strike(s), 'five'); s = L.play(L.strike(s), 'talk'); assert.equal(s.gained, 20);
});
test('quick fixes are paid for next turn, and after the last turn', () => {
  let s = L.newFight({ turns: [{ damage: 10, moves: { scroll: { now: 5, later: 15 } } }, { damage: 10, moves: { clock: { now: 5, later: 10 } } }] });
  s = L.play(L.strike(s), 'scroll'); assert.equal(s.health, 95);
  s = L.strike(s); assert.equal(s.health, 70); assert.equal(s.paid, 15);
  s = L.play(s, 'clock'); assert.equal(s.over, true);
  assert.equal(L.finish(s).health, 65);
});
test('nobody dies: at zero you rest and go on from 50, and the end is never below 1', () => {
  let s = L.newFight({ turns: [{ damage: 100, moves: { a: { now: 0, later: 90 } } }] });
  s = L.strike(s); assert.equal(s.health, 50); assert.equal(s.rested, true); assert.equal(s.rests, 1);
  assert.equal(L.finish(L.play(s, 'a')).health, 1);
});
test('a move that takes the weight off makes every later hit smaller, but not the quick-fix bill', () => {
  let s = L.newFight({ relief: { move: 'adult', by: .5 }, turns: [{ damage: 20, moves: { solo: { now: 5, later: 10 } } }, { damage: 30, moves: { adult: 10 } }, { damage: 30, moves: { solo: { now: 5, later: 10 } } }, { damage: 30, moves: { adult: 10 } }] });
  s = L.play(L.strike(s), 'solo'); s = L.strike(s); assert.equal(s.damage, 30);
  s = L.play(s, 'adult'); assert.equal(s.relieved, true);
  s = L.strike(s); assert.equal(s.damage, 15);
  s = L.strike(L.play(s, 'solo')); assert.equal(s.damage, 15); assert.equal(s.paid, 10);
});
test('asking for help ends the last camp’s fight on the spot', () => {
  let s = L.newFight(C.camps[L.CAMPS].fight);
  s = L.play(L.strike(s), 'name'); assert.equal(s.over, false);
  s = L.play(L.strike(s), 'ask'); assert.equal(s.over, true); assert.equal(s.stopped, true);
});
for (const c of camps) test(`Camp ${c.n} fight can be done well, badly and any way in between`, () => {
  let best = 0, paths = 0;
  const walk = s => {
    if (s.over) { const e = L.finish(s); paths++; if (!s.rests) best = Math.max(best, e.health); assert.ok(e.health >= 1 && e.health <= 100); return; }
    const hit = L.strike(s); for (const id of Object.keys(hit.turns[hit.turn].moves)) walk(L.play(hit, id));
  };
  walk(L.newFight(c.fight));
  assert.ok(best >= 60 && best <= 97, `best ${best}`); assert.ok(paths > 200);
  let q = L.newFight(c.fight); while (!q.over) { q = L.strike(q); q = L.play(q, quickOf(q.turns[q.turn])); }
  assert.ok(q.rests >= 1 || L.finish(q).health <= 25, `quick fixes only leaves ${L.finish(q).health}`);
});
test('every fight uses only moves the player has by then, two or more real ones a turn, one quick fix, a line for each', () => {
  for (const c of camps) for (const t of c.fight.turns) {
    const ids = Object.keys(t.moves), real = ids.filter(id => typeof t.moves[id] === 'number'), quick = ids.filter(id => typeof t.moves[id] === 'object');
    assert.ok(real.length >= 2, `${c.n} ${t.when}`); assert.ok(quick.length >= 1, `${c.n} ${t.when}`); assert.equal(ids.length, 4, `${c.n} ${t.when}`);
    for (const id of real) assert.ok(C.moves[id] && C.moves[id].camp <= c.n, `${c.n} ${id}`);
    for (const id of quick) assert.ok(C.quick[id], `${c.n} ${id}`);
    for (const id of ids) assert.ok(t.lines[id], `${c.n} ${t.when} ${id}`);
  }
});
test('every camp unlocks its own moves, and they get used in its own fight', () => {
  for (const c of camps) for (const id of c.unlocks) { assert.equal(C.moves[id].camp, c.n); assert.ok(c.fight.turns.some(t => id in t.moves), `${c.n} ${id}`); }
  assert.equal(Object.values(C.moves).filter(m => m.camp > 0).length, 14);
});

/* ---------- the summit ---------- */
const all = Object.keys(C.moves);
test('the summit brings all ten pressures, with the whole kit to choose from', () => {
  const f = L.summitFight(C.summit, all);
  assert.equal(f.turns.length, 10);
  assert.deepEqual(new Set(C.summit.turns.map(t => t.name)), new Set(camps.map(c => c.fight.name)));
  for (const t of f.turns) { assert.equal(Object.keys(t.moves).length, 16); for (const id of all) assert.ok(t.lines[id] || C.moves[id].weak, id); }
});
test('at the summit, fitting moves see you through and quick fixes wear you out', () => {
  let s = L.newFight(L.summitFight(C.summit, all));
  while (!s.over) { s = L.strike(s); const t = s.turns[s.turn]; const best = Object.entries(t.moves).filter(([id, v]) => typeof v === 'number' && id !== s.last).sort((a, b) => b[1] - a[1])[0][0]; s = L.play(s, best); }
  assert.equal(s.rests, 0); assert.ok(L.finish(s).health >= 60, String(L.finish(s).health));
  let q = L.newFight(L.summitFight(C.summit, all)); while (!q.over) { q = L.strike(q); q = L.play(q, quickOf(q.turns[q.turn])); }
  assert.ok(q.rests >= 2);
});
test('a kit with only the starting move still gets to the end of the summit', () => {
  let s = L.newFight(L.summitFight(C.summit, ['minute'])); while (!s.over) s = L.play(L.strike(s), 'minute'); assert.ok(L.finish(s).health >= 1);
});

/* ---------- Rare Finds ---------- */
const HIDDEN = {
  1: [['money worries', 'not having enough money', 'bills'], ['short temper', 'getting angry easily', 'snapping at people'], ['everyone', 'everybody', 'all humans']],
  2: [['no word for it in their language', 'they don’t have a word for it', 'language barrier'], ['young carers', 'kids who look after their family', 'carers'], ['only rich countries have it', 'only rich people get it']],
  3: [['being tired', 'tiredness', 'lack of sleep'], ['jaw', 'your teeth', 'clenched jaw'], ['left out', 'excluded']],
  4: [['dry mouth', 'i get a dry mouth', 'mouth goes dry', 'dri mouth'], ['extension', 'extention', 'ask for more time', 'ask the teacher for extra time'], ['more oxygen to the brain', 'it sends oxegen to your brain']],
  5: [['fortune telling', 'predicting the future'], ['trying not to think about it', 'pushing it away'], ['what i would tell a friend', 'what would i say to a friend']],
  6: [['a weekend lie-in', 'sleeping in on sunday', 'lie in'], ['write it down', 'make a list'], ['carrying shopping', 'carrying groceries']],
  7: [['the other takes', 'all the other photos', '43 photos'], ['press not interested', 'click “not interested”'], ['it is selling something', 'they want to sell you a product']],
  8: [['laughed', 'i laughed', 'it laughed at a joke', 'giggling'], ['what got cropped out', 'cropping', 'you can crop it'], ['we saved you a spot', 'i saved you a seat', 'it’s not the same without you']],
  9: [['turning up to training', 'going to practice', 'football'], ['the school nurse', 'nurse'], ['in the car', 'while driving']],
  10: [['a helpline', 'help line', 'the help button'], ['can i see someone else', 'can i have a different counsellor'], ['a note on your phone', 'my two sentences written down']],
};
test('all 30 hidden answers score 100, however they are phrased', () => {
  for (const c of camps) c.prompts.forEach((p, i) => { for (const t of HIDDEN[c.n][i]) assert.equal(pts(p, t), 100, `${c.n}.${i + 1} ${t}`); });
});
const PLAIN = {
  1: [['school', 'friends', 'sleep'], ['crying', 'going quiet'], ['me', 'my friend']], 2: [['scared', 'embarrassed'], ['boys', 'older people'], ['weakness', 'attention seeking']], 3: [['sadness', 'fear'], ['chest', 'stomach'], ['sad', 'angry']],
  4: [['sweating', 'my heart beats faster'], ['make a plan', 'take a break'], ['helps you focus', 'motivation']], 5: [['overthinking', 'worst case'], ['being alone', 'lying awake'], ['ask someone', 'look for proof']], 6: [['phone', 'coffee'], ['read', 'count sheep'], ['running', 'football']],
  7: [['bad days', 'the truth'], ['unfollow', 'delete the app'], ['clickbait']], 8: [['breathed', 'walked to school', 'kept my heart beating'], ['the light', 'a filter', 'the angle'], ['you’re funny', 'you are kind', 'you’re smart']], 9: [['texting', 'going out'], ['parent', 'teacher'], ['their house', 'a café']], 10: [['friend', 'parent'], ['what should i do'], ['a parent', 'a friend']],
};
test('the common answers from the contents page score 10', () => { for (const c of camps) c.prompts.forEach((p, i) => { for (const t of PLAIN[c.n][i]) assert.equal(pts(p, t), 10, `${c.n}.${i + 1} ${t}`); }); });
test('ordinary answers land in the middle tiers', () => {
  const [body, relief, gain] = four.prompts;
  assert.equal(pts(body, 'headache'), 30); assert.equal(pts(body, 'clench my jaw'), 60); assert.equal(pts(relief, 'go for a walk'), 30); assert.equal(pts(relief, 'revise with a friend'), 60); assert.equal(pts(gain, 'quicker reactions'), 60); assert.equal(pts(gain, 'energy'), 30);
});
test('a word the prompt knows is not read as a misspelling of another one, and real misspellings still count', () => {
  const [did] = C.camps[8].prompts, label = t => L.matchAnswer(did, t).label; assert.equal(label('walked'), 'Walked'); assert.equal(label('walking home'), 'Walked'); assert.equal(label('talked'), 'Talked or sang'); assert.equal(label('lauged'), 'Laughed'); assert.equal(label('breethed'), 'Breathed');
});
test('nonsense, blanks and near misses do not score', () => {
  for (const c of camps) for (const p of c.prompts) for (const t of ['', '   ', 'asdf', 'banana', 'the', 'qwerty', 'zzz', 'xk']) assert.equal(pts(p, t), null, `${c.n} ${p.q} ${t}`);
  assert.equal(pts(four.prompts[0], 'mouth'), null); assert.equal(pts(four.prompts[1], 'time'), null);
});
test('each prompt has one hidden answer, a hint, and enough in every tier', () => {
  for (const c of camps) { assert.equal(c.prompts.length, 3); for (const p of c.prompts) { assert.ok(p.hint); assert.equal(p.answers.filter(a => a.points === 100).length, 1); for (const n of [60, 30]) assert.ok(p.answers.filter(a => a.points === n).length >= 3, `${c.n} ${p.q} ${n}`); assert.ok(p.answers.filter(a => a.points === 10).length >= 2); } }
});
test('worrying answers are caught, ordinary ones are not', () => {
  for (const t of ['i want to die', 'kill myself', 'KMS', 'end my life', 'hurting myself', 'i dont want to be here anymore', 'suicidal', 'i want to hurt myself']) assert.ok(L.isCrisis(t), t);
  for (const t of ['heart attack', 'my phone died', 'kill time', 'cut down on work', 'dry mouth', 'deadline', 'i’m not sleeping and i don’t know why']) assert.ok(!L.isCrisis(t), t);
});
test('each answer has a Latin word that gets higher as it gets rarer', () => {
  assert.deepEqual([10, 30, 60, 100].map(n => L.rarity(n).word), ['Medius', 'Altus', 'Altior', 'Summus']);
  assert.deepEqual([0, 10, 30, 60, 100].map(n => L.rarity(n).steps), [0, 1, 2, 3, 4]);
});

test('the total gets a word too, and Maximus is only for all three hidden answers', () => {
  for (const [n, g] of [[300, 'Maximus'], [299, 'Altissimus'], [260, 'Altissimus'], [259, 'Altior'], [190, 'Altior'], [189, 'Altus'], [100, 'Altus'], [99, 'Medius'], [10, 'Medius'], [0, 'Base camp']]) assert.equal(L.grade(n), g);
});

/* ---------- lessons ---------- */
test('every camp has a tent to look round and four lesson screens of a known kind', () => {
  const kinds = ['days', 'line', 'guess', 'reveal', 'bins', 'talk', 'steps', 'zoom', 'pulse', 'meter', 'breathe', 'quiz', 'drift', 'feed', 'write', 'edit'];
  assert.equal(camps.length, 10);
  for (const c of camps) { assert.equal(c.lesson.length, 4); assert.ok(Object.keys(c.scene.items).length >= 3); assert.equal(new Set(c.lesson.map(l => l.id)).size, 4); for (const l of c.lesson) { assert.ok(kinds.includes(l.kind), l.kind); assert.ok(l.title && l.text.length, l.id); } }
});
test('the stress dial starts overloaded, comes back with help, and goes flat with nothing on', () => {
  const d = four.lesson.find(l => l.id === 'dial'), adds = d.groups[0].items.map(x => x.id), helps = d.groups[1].items.map(x => x.id), z = on => L.meter(d, on).zone[1];
  assert.equal(z(adds), 'Overloaded'); assert.equal(z(['exam']), 'Switched on'); assert.equal(z([...adds, ...helps]), 'Switched on'); assert.equal(z(['exam', ...helps]), 'Flat');
});
test('an hour can be built from Kofi’s day without training, and his night never beats what he has', () => {
  const [, , hour, night] = C.camps[6].lesson, on = l => l.groups.flatMap(g => g.items).map(x => x.id);
  assert.ok(L.meter(hour, on(hour).filter(x => x !== 'train')).value >= 60); assert.equal(L.meter(hour, []).zone[1], 'Sitting still');
  assert.equal(L.meter(night, []).value, 2.5); const full = L.meter(night, on(night)); assert.equal(full.value, 7.5); assert.equal(full.zone[1], 'As good as it gets here');
});
test('a feed shows more of what you follow and less of what you mute', () => {
  const { posts, kinds } = C.camps[7].lesson[0], sum = f => Object.values(f).reduce((a, b) => a + b, 0);
  const skip = L.retrain(posts, kinds, {}), good = L.retrain(posts, kinds, Object.fromEntries(posts.map((p, i) => [i, ['friend', 'calm'].includes(p.k) ? 'follow' : 'less']))), bad = L.retrain(posts, kinds, Object.fromEntries(posts.map((p, i) => [i, p.k === 'compare' ? 'follow' : 'skip'])));
  for (const f of [skip, good, bad]) assert.equal(sum(f), 10);
  assert.ok(good.friend + good.calm >= 8, JSON.stringify(good)); assert.ok(bad.compare > skip.compare, JSON.stringify([bad, skip]));
});
test('conversations always lead somewhere', () => {
  for (const c of camps) for (const l of c.lesson.filter(l => l.kind === 'talk')) {
    const seen = new Set(), visit = id => { assert.ok(l.nodes[id], `${c.n} ${id}`); if (seen.has(id)) return; seen.add(id); const n = l.nodes[id]; if (n.next) visit(n.next); for (const p of n.picks || []) visit(p.to); if (!l.free) assert.ok(n.next || n.picks || n.end, `${c.n} ${id} stops dead`); };
    visit(l.start); assert.equal(seen.size, Object.keys(l.nodes).length, `${c.n} has a reply nobody can reach`);
  }
});

/* ---------- height ---------- */
const upTo = n => Array.from({ length: n }, (_, i) => i + 1);
test('height is the top of the camps done in a row, or the highest one when every camp is open', () => {
  assert.equal(L.heightOf([], false), 0); assert.equal(L.heightOf([1, 2, 3], false), 2400); assert.equal(L.heightOf([1, 2, 10], false), 1600); assert.equal(L.heightOf([4], true), 3200); assert.equal(L.heightOf(upTo(10), false), 8000); assert.equal(L.heightOf(upTo(11), false), 8849);
});
test('camps open in order, Getting help is always open, and one setting opens them all', () => {
  const open = (done, all) => upTo(11).filter(n => L.isOpen(n, done, all));
  assert.deepEqual(open([], false), [1, 10]); assert.deepEqual(open([1, 2], false), [1, 2, 3, 10]); assert.equal(open([], true).length, 11); assert.ok(!open([10], false).includes(11)); assert.ok(open(upTo(10), false).includes(11));
});
test('ranks', () => {
  for (const [m, r] of [[0, 'Trailhead'], [800, 'Foothills'], [2400, 'Treeline'], [3200, 'Treeline'], [4000, 'Ridge'], [6400, 'Glacier'], [8000, 'High Camp'], [8849, 'Summit']]) assert.equal(L.rankFor(m), r);
});
test('progress from when there were nine camps moves along by one from Camp 8 up, and nothing is lost', () => {
  const was = { done: [1, 7, 8, 9, 10], best: { 1: 100, 8: 60, 9: 300 }, all: true, used: { ask: 2 }, at: { n: 9, i: 2 } }, now = L.carry(was);
  assert.deepEqual(now, { done: [1, 7, 9, 10, 11], best: { 1: 100, 9: 60, 10: 300 }, all: true, used: { ask: 2 }, at: { n: 10, i: 2 } });
  assert.deepEqual(L.carry({}), { done: [], best: {}, at: null }); assert.deepEqual(L.carry({ at: { n: 7, i: 0 } }).at, { n: 7, i: 0 });
});

/* ---------- the words ---------- */
test('house style: no emojis, no dashes as asides, no straight quotes, nothing about food or weight, suicide only in Camp 9', () => {
  const walk = (x, f, path = '') => typeof x === 'string' ? f(x, path) : x && typeof x === 'object' && Object.entries(x).forEach(([k, v]) => !['any', 'pile'].includes(k) && walk(v, f, `${path}.${k}`));
  walk({ ...C, camps }, (s, path) => {
    assert.ok(!/\p{Extended_Pictographic}/u.test(s), path); assert.ok(!/ [—–-] /.test(s), `${path}: ${s}`); assert.ok(!/["']/.test(s), `${path}: ${s}`);
    assert.ok(!/\b(diet|calorie|weight loss|thin|fat)\b/i.test(s), `${path}: ${s}`); if (/suicid/i.test(s)) assert.ok(path.startsWith('.camps.8.lesson'), path);
  });
});

test('the body image camp has no measurements, no size words and nothing to copy, in its answers as well', () => {
  const all = JSON.stringify(C.camps[8]) + JSON.stringify(C.summit.turns.find(t => t.name === C.camps[8].fight.name));
  for (const w of [/\d ?(kg|kilos?|lbs?|pounds|stone|calories|kcal|cm|inches)\b/i, /\b(weigh|weight|weights|bmi|calories?|kcal|slim|skinny|overweight|underweight|obese|chubby|abs|six ?pack|waist|thigh|belly|gap|macros|purg|vomit|laxative|fasting|before and after)/i, /\b(anorexi|bulimi)/i]) assert.ok(!w.test(all), `${w}: ${(all.match(w) || [])[0]}`);
  assert.ok(C.camps[8].lesson.some(l => l.help), 'a way to Help inside the lesson');
});
test('not eating or being sick on purpose opens Help, and ordinary lines about food do not', () => {
  for (const t of ['starve myself', 'starving myself', 'making myself sick', 'make myself throw up', 'i hate my body']) assert.ok(L.isCrisis(t), t);
  for (const t of ['i am starving', 'eat lunch', 'felt sick', 'be myself', 'i hate mondays', 'digested my breakfast']) assert.ok(!L.isCrisis(t), t);
});

/* ---------- how sharp the mountain is ---------- */
const feed = (p, ms, n) => { let s; for (let i = 0; i < n; i++) s = p.frame(typeof ms === 'function' ? ms(i) : ms); return s; };
test('a pause while something loads never makes the mountain blurry', () => {
  for (const pause of [100, 250, 500, 800, 1200, 4000]) { const p = L.pacer(); assert.equal(feed(p, i => i === 60 || i === 63 || i === 400 ? pause : 16.7, 1200), 1, `${pause} ms`); }
});
test('a slow device gets fewer pixels, and the sharpness comes back when it keeps up again', () => {
  const p = L.pacer(); const low = feed(p, 55, 120); assert.ok(low < 1 && low >= .64, `${low}`); assert.equal(p.still, false); assert.equal(feed(p, 16.7, 600), 1);
});
test('a step up that is too much is taken back, and not tried for ever', () => {
  const p = L.pacer(); let s = 1, ups = 0, was = 1; for (let i = 0; i < 12000; i++) { s = p.frame(s > .85 ? 50 : 17); if (s > was) ups++; was = s; } assert.ok(s < .85, `${s}`); assert.ok(ups <= 2, `${ups}`);
});
test('with no graphics chip it drops at once, then stops the drift', () => {
  const p = L.pacer(); feed(p, 400, 12); assert.ok(p.frame(400) <= .6); feed(p, 300, 40); assert.equal(p.still, true);
});
test('a screen held at 30 frames a second is not called slow', () => { assert.equal(feed(L.pacer(), 33.4, 2000), 1); });
test('a machine known to have no graphics chip starts low, and still comes up if it turns out to be quick', () => { const p = L.pacer(.5); assert.ok(p.frame(300) === .5); assert.equal(feed(L.pacer(.5), 16.7, 900), 1); });
test('one crowded pair of camp numbers is eased apart, and the rest stay on the route', () => {
  const p = [610, 560, 510, 458, 406, 354, 300, 262, 212, 160, 110].map(y => ({ x: 200, y })), was = p.map(q => q.y); assert.deepEqual(L.spread(p), { wide: 44, high: 44 }); p.forEach((q, i) => { assert.equal(q.x, 200); assert.ok(Math.abs(q.y - was[i]) < 6); });
});
test('every camp number has a thumb-sized area to itself, however small the screen', () => {
  for (const step of [15, 17, 20, 23, 26, 31, 40, 46, 60]) for (const wander of [0, 4, -7, 12]) { const p = Array.from({ length: 11 }, (_, i) => ({ x: 160 + wander * Math.sin(i * 1.7), y: 600 - i * step })), { wide, high } = L.spread(p); assert.equal(wide, 44); assert.equal(high, 44, `step ${step}, wander ${wander}`);
    for (let i = 0; i < 11; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(p[i].x - p[j].x) >= wide - .01 || Math.abs(p[i].y - p[j].y) >= high - .01, `step ${step}, wander ${wander}: ${i} and ${j}`); }
});
