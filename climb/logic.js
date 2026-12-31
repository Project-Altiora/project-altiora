/* The rules of the climb. Nothing in here touches the page, so tests/logic.test.js can run it on its own. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.ClimbLogic = make();
})(this, function () {

  /* ---------- Rare Finds ---------- */

  const words = text => String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);

  const stem = w => w.length > 5 ? w.replace(/(ing|ers|ed|es|er|s)$/, '') : w.length > 3 ? w.replace(/s$/, '') : w;

  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  }

  /* `loose` lets a three-letter word be one letter out, which is only safe when another word has to match too. */
  function same(want, got, loose) {
    if (want === got || stem(want) === stem(got)) return true;
    const room = want.length >= 8 ? 2 : want.length >= 5 ? 1 : (loose && want.length === 3 ? 1 : 0);
    return room > 0 && got.length >= 3 && distance(want, got) <= room;
  }

  /* An answer lists phrases. A phrase matches when each of its words is somewhere in what was typed, in any order.
     A word this prompt already knows is never taken for a misspelling of another one: “walked” isn't “talked” with a typo. */
  function matchAnswer(prompt, text) {
    const known = new Set(prompt.answers.flatMap(a => a.any.flatMap(p => p.split(' ').map(stem)))), typed = words(text).map(w => ({ w, sure: known.has(stem(w)) }));
    let found = null;
    for (const a of prompt.answers) {
      if (found && a.points <= found.points) continue;
      if (a.any.some(p => { const need = p.split(' '); return need.every(n => typed.some(t => t.sure ? stem(n) === stem(t.w) : same(n, t.w, need.length > 1))); })) found = a;
    }
    return found && { points: found.points, label: found.label };
  }

  const CRISIS = [
    /\bsuicid/, /\bkms\b/, /\bkill(ing)? (my ?self|me)\b/, /\b(want|wanna|going|gonna|wish i could|ready) (to )?die\b/, /\bwish i (was|were) dead\b/,
    /\bend(ing)? (my life|it all)\b/, /\b(hurt|harm|cut)(t?ing)? (my ?self)\b/, /\bself ?harm/, /\b(dont|do not) want to (be here|live|be alive|exist)\b/, /\bbetter off (dead|without me)\b/,
  ];
  /* Not eating, or being sick on purpose, opens Help as well. */
  CRISIS.push(/\bstarv(e|ing) my ?self\b/, /\bmak(e|ing) my ?self (be )?(sick|throw up|vomit|puke)\b/, /\bhate my (own )?body\b/);
  const isCrisis = text => { const t = words(text).join(' '); return CRISIS.some(r => r.test(t)); };

  /* The rarer the answer, the more ledges the climber goes up. Three of the rarest make twelve, which is the top. The words are Latin: middling, high, higher, highest. */
  const RARITY = { 0: { word: '', steps: 0, means: '' }, 10: { word: 'Medius', steps: 1, means: 'Middling' }, 30: { word: 'Altus', steps: 2, means: 'High' }, 60: { word: 'Altior', steps: 3, means: 'Higher' }, 100: { word: 'Summus', steps: 4, means: 'Highest' } };
  const rarity = points => RARITY[points] || RARITY[0];
  const meaning = total => total >= 300 ? 'Greatest. You climbed all the way to the top.' : total >= 260 ? 'Very high.' : total >= 190 ? 'Higher.' : total >= 100 ? 'High.' : total > 0 ? 'Middling.' : 'You stayed at camp this time.';
  const grade = total => total >= 300 ? 'Maximus' : total >= 260 ? 'Altissimus' : total >= 190 ? 'Altior' : total >= 100 ? 'Altus' : total > 0 ? 'Medius' : 'Base camp';

  /* ---------- Fights ----------
     Each turn: strike() is the pressure's move, play() is yours. A move is worth a number (health back),
     or {now, later} for a quick fix that is paid for on the next strike.
     relief {move, by}: once that move has been played, every later hit is multiplied by `by`.
     stopOn: playing that move ends the fight there and then. */

  const newFight = ({ turns, relief = null, stopOn = null }) => ({ turns, relief, stopOn, turn: 0, health: 100, owed: 0, last: null, rests: 0, over: false, relieved: false, stopped: false, used: {} });

  function strike(s) {
    const full = s.turns[s.turn].damage, damage = s.relieved ? Math.round(full * s.relief.by) : full, before = s.health;
    let health = before - damage - s.owed;
    const rested = health <= 0;
    if (rested) health = 50;
    return { ...s, health, before, damage, spared: full - damage, paid: s.owed, owed: 0, rested, rests: s.rests + (rested ? 1 : 0) };
  }

  function play(s, id) {
    const worth = s.turns[s.turn].moves[id], quick = typeof worth === 'object', halved = s.last === id, stopped = s.stopOn === id;
    const give = Math.round((quick ? worth.now : worth) * (halved ? 0.5 : 1));
    const health = Math.min(100, s.health + give), gained = health - s.health, first = !s.relieved && !!s.relief && s.relief.move === id;
    return {
      ...s, health, before: s.health, gained, halved, quick, stopped, first, relieved: s.relieved || first, owed: quick ? worth.later : 0, last: id, turn: s.turn + 1,
      over: stopped || s.turn + 1 >= s.turns.length, used: { ...s.used, [id]: { times: (s.used[id]?.times || 0) + 1, gained: (s.used[id]?.gained || 0) + gained } },
    };
  }

  /* A quick fix on the last turn still has to be paid for. */
  const finish = s => ({ ...s, health: Math.max(1, s.health - s.owed), paid: s.owed, owed: 0 });

  /* The summit: everything you own is on offer every turn. What fits the pressure is worth more; the rest is worth a little. */
  const summitFight = (summit, owned) => ({
    turns: summit.turns.map(t => {
      const [quick, now, later, line] = t.quick, fits = Object.entries(t.fits).filter(([id]) => owned.includes(id));
      return { ...t, moves: { ...Object.fromEntries(owned.map(id => [id, summit.fallback])), ...Object.fromEntries(fits.map(([id, v]) => [id, v[0]])), [quick]: { now, later } }, lines: { ...Object.fromEntries(fits.map(([id, v]) => [id, v[1]])), [quick]: line } };
    }),
  });

  /* ---------- Lesson screens ---------- */

  function meter(m, on) {
    const sum = m.groups.flatMap(g => g.items).filter(x => on.includes(x.id)).reduce((n, x) => n + x.by, m.base);
    const value = Math.max(m.min || 0, Math.min(m.of, sum));
    return { value, zone: [...m.zones].reverse().find(z => value >= z[0]) || m.zones[0] };
  }

  /* What the next ten posts look like. Following a kind brings a lot more of it, "less" takes nearly all of it away. */
  function retrain(posts, kinds, acts) {
    const weight = Object.fromEntries(Object.keys(kinds).map(k => [k, 1.5]));
    posts.forEach((p, i) => { weight[p.k] += acts[i] === 'follow' ? 5 : acts[i] === 'less' ? -2 : .5; });
    const all = Object.entries(weight).map(([k, w]) => [k, Math.max(.05, w)]), total = all.reduce((n, [, w]) => n + w, 0);
    const share = all.map(([k, w]) => ({ k, n: Math.floor(w / total * 10), rest: w / total * 10 % 1 }));
    let left = 10 - share.reduce((n, x) => n + x.n, 0);
    for (const x of [...share].sort((a, b) => b.rest - a.rest)) if (left > 0) { x.n++; left--; }
    return Object.fromEntries(share.map(x => [x.k, x.n]));
  }

  /* ---------- Height, ranks, what is open ---------- */

  /* Ten camps, then the summit. Camp 10 is getting help. */
  const CAMPS = 10, SUMMIT = CAMPS + 1, STAGE = 800, TOP = 8849, metresAt = n => n > CAMPS ? TOP : n * STAGE;
  const climbed = (done, everything) => { if (everything) return Math.max(0, ...done); let n = 0; while (done.includes(n + 1)) n++; return n; };
  const heightOf = (done, everything) => metresAt(climbed(done, everything));
  /* Getting help is never locked. */
  const isOpen = (n, done, everything) => everything || n === CAMPS || n <= climbed(done, false) + 1 || done.includes(n);

  const RANKS = [[8849, 'Summit'], [8000, 'High Camp'], [6400, 'Glacier'], [4000, 'Ridge'], [2400, 'Treeline'], [800, 'Foothills'], [0, 'Trailhead']];
  /* Progress saved when there were nine camps: the body image camp went in as number 8, so everything from there up moves one along. */
  const carry = old => { const to = n => n < 8 ? n : n + 1, best = {}; for (const n in old.best || {}) best[to(+n)] = old.best[n]; return { ...old, done: (old.done || []).map(to), best, at: old.at ? { ...old.at, n: to(old.at.n) } : null }; };
  const rankFor = metres => RANKS.find(r => metres >= r[0])[1];

  /* How sharp the mountain is drawn, from how long its frames take: 1 is full. It goes by what most frames take, so a pause while something loads changes nothing.
     It comes back up once the device keeps up, and if a step up turns out to be too much it goes back down and stays there. */
  function pacer(start = 1) {
    let scale = start, top = 1, last = [], slow = 0, easy = 0, sinceUp = 1e9;
    const me = { still: false, frame(ms) {
      if (!(ms > 0)) return scale; last.push(ms); sinceUp++; const n = last.length; if (n !== 5 && n < 12) return scale;
      const s = [...last].sort((a, b) => a - b), usual = s[n >> 1], best = s[1]; if (n < 12 && usual <= 90) return scale; last = [];
      const down = (to, by) => { if (sinceUp < 200) top = scale / 1.25; sinceUp = 1e9; slow = easy = 0; scale = Math.max(to, scale * by); };
      if (usual > 90) { if (scale <= .5) me.still = true; else down(.45, .6); }
      else if (usual > 38) { easy = 0; if (++slow >= 4 && scale > .64) down(.64, .8); }
      else { slow = 0; if ((usual < 22 || best > 30) && scale < Math.min(1, top) - .01) { if (++easy >= 8) { easy = 0; sinceUp = 0; scale = Math.min(1, top, scale * 1.25); } } else easy = 0; }
      return scale;
    } };
    return me;
  }

  /* Camp numbers on a small screen: each needs a thumb's width of its own. When they lie closer than that, ease them apart along the route, and where that leaves too
     little room, step them left and right of it in turn, like signs on either side of a path. On the very smallest screens that isn't enough either, so
     they go in three columns. Moves the spots ({x,y}) and answers how big a touch area each has to itself. */
  function spread(spots, thumb = 44) {
    const last = spots.length - 1, from = spots.map(p => p.x), rise = i => spots[i - 1].y - spots[i].y, closest = () => { let d = thumb; for (let i = 1; i <= last; i++) d = Math.min(d, rise(i)); return d; };
    if (closest() >= thumb) return { wide: thumb, high: thumb };
    if ((spots[0].y - spots[last].y) / last > thumb + 1) { for (let k = 0; k < 90 && closest() < thumb; k++) for (let i = 1; i <= last; i++) { const short = (thumb + .4 - rise(i)) / 2; if (short > 0) { spots[i - 1].y += short; spots[i].y -= short; } } return { wide: thumb, high: Math.floor(closest() + .01) }; }
    let lean = 0, step = 0; const way = i => i % 2 ? 1 : -1, over = i => spots[i].x - spots[i - 1].x; for (let i = 1; i <= last; i++) lean += way(i) * over(i); const side = lean < 0 ? -1 : 1;
    for (let i = 1; i <= last; i++) if (rise(i) < thumb) step = Math.max(step, (thumb + .4 - side * way(i) * over(i)) / 2); spots.forEach((p, i) => { p.x += side * way(i) * step; });
    const near = (i, j) => Math.abs(spots[i].x - spots[j].x) < thumb, room = () => { let d = thumb; for (let i = 2; i <= last; i++) for (let j = 2; j <= 6 && j <= i; j += 2) if (near(i, i - j)) d = Math.min(d, Math.abs(spots[i].y - spots[i - j].y)); return d; };
    if ((spots[0].y - spots[last].y) / last * 2 > thumb + 1) for (let k = 0; k < 120 && room() < thumb; k++) for (let i = 2; i <= last; i++) { const short = (thumb + .4 - spots[i - 2].y + spots[i].y) / 2; if (short > 0 && near(i, i - 2)) { spots[i - 2].y += short; spots[i].y -= short; } }
    let high = room();
    if (high < thumb) { const mid = (Math.min(...from) + Math.max(...from)) / 2; high = thumb; spots.forEach((p, i) => { p.x = mid + (i % 3 - 1) * (thumb + .4); if (i > 2) high = Math.min(high, spots[i - 3].y - p.y); }); }
    return { wide: thumb, high: Math.max(24, Math.floor(high)) };
  }

  return { CAMPS, SUMMIT, carry, spread, pacer, matchAnswer, isCrisis, rarity, meaning, grade, newFight, strike, play, finish, summitFight, meter, retrain, TOP, metresAt, climbed, heightOf, isOpen, rankFor };
});
