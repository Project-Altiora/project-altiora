/* The rules of the course. No page needed: node tests/essentials_logic.test.js runs them alone. */
(function (root) {
  'use strict';
  const fresh = () => ({ v: 1, name: '', group: 'senior', done: [], at: {}, notes: {}, badges: [], best: {}, set: { motion: true, light: false, look: '' }, last: null });

  // Anything saved by an earlier version must still load. Unknown or broken parts fall back to empty ones.
  function load(text) {
    const s = fresh(); let o;
    try { o = JSON.parse(text); } catch (e) { return s; }
    if (!o || typeof o !== 'object') return s;
    const str = (x) => typeof x === 'string', obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
    if (str(o.name)) s.name = o.name.slice(0, 24);
    if (['junior', 'senior', 'adult'].includes(o.group)) s.group = o.group;
    for (const k of ['done', 'badges']) if (Array.isArray(o[k])) s[k] = [...new Set(o[k].filter(str))];
    if (obj(o.notes)) for (const k in o.notes) if (str(o.notes[k])) s.notes[k] = o.notes[k];
    if (obj(o.at)) for (const k in o.at) if (Number.isInteger(o.at[k])) s.at[k] = o.at[k];
    if (obj(o.best)) for (const k in o.best) if (Number.isFinite(o.best[k])) s.best[k] = o.best[k];
    if (obj(o.set)) for (const k of ['motion', 'light']) if (typeof o.set[k] === 'boolean') s.set[k] = o.set[k];
    if (obj(o.set) && ['real', 'low'].includes(o.set.look)) s.set.look = o.set.look;
    if (str(o.last)) s.last = o.last;
    return s;
  }

  const filled = (notes, id) => (notes[id] || '').trim().length > 1;

  // Badges are for things people did, never for a score.
  const BADGES = {
    light: (s) => s.done.length > 0,
    spotter: (s) => ['p1', 'p2', 'p3', 'p4', 'p5'].every((k) => filled(s.notes, k)),
    listener: (s) => filled(s.notes, 'heard'),
    changed: (s) => filled(s.notes, 'changed'),
    sums: (s) => breakEven(+s.notes.fixed, +s.notes.price, +s.notes.cost) !== null,
    asked: (s) => filled(s.notes, 'asked'),
  };
  function earn(s) {
    const now = Object.keys(BADGES).filter((b) => !s.badges.includes(b) && BADGES[b](s));
    s.badges.push(...now); return now;
  }

  // How many sales cover the fixed costs. null when no number of sales ever would.
  function breakEven(fixed, price, cost) {
    if (![fixed, price, cost].every(Number.isFinite) || fixed < 0 || cost < 0 || price <= cost) return null;
    return Math.max(0, Math.ceil(fixed / (price - cost) - 1e-9));
  }

  // ---- Three nights at the market
  const MARKET = { cash: 60, fee: 20, cost: 2, low: 3, high: 8,
    nights: [
      { name: 'Friday', crowd: 30, say: 'Dry and mild. About 30 people usually stop to look on a night like this.' },
      { name: 'Saturday', crowd: 14, say: 'Rain is forecast. Last time it rained, half the street stayed home.' },
      { name: 'Sunday', crowd: 46, say: 'The last night before a holiday. Expect the biggest crowd of the three.' }] };
  const WANT = { 3: 1, 4: .85, 5: .7, 6: .5, 7: .32, 8: .2 };
  const buyers = (night, price) => Math.round(MARKET.nights[night].crowd * WANT[price]);
  const canMake = (cash) => Math.max(0, Math.floor((cash - MARKET.fee) / MARKET.cost));
  function trade(night, cash, price, made) {
    made = Math.max(0, Math.min(Math.round(made), canMake(cash)));
    const want = buyers(night, price), sold = Math.min(made, want), spent = MARKET.fee + made * MARKET.cost, taken = sold * price;
    return { night, price, made, want, sold, spent, taken, profit: taken - spent, left: made - sold, missed: want - sold, cash: cash - spent + taken, need: Math.ceil(spent / price) };
  }
  function bestRun() {
    const go = (n, cash) => {
      if (n === 3) return cash; let top = -1;
      for (let p = MARKET.low; p <= MARKET.high; p++) top = Math.max(top, go(n + 1, trade(n, cash, p, buyers(n, p)).cash));
      return top;
    };
    return go(0, MARKET.cash);
  }

  // ---- Question checker for customer interviews
  function readQuestion(q) {
    const t = ' ' + q.toLowerCase().replace(/[’]/g, "'").trim() + ' ';
    if (t.trim().length < 6) return null;
    if (/\b(don't you|isn't it|wouldn't|great idea|good idea)\b/.test(t)) return { ok: false, say: 'This asks for a compliment. People will give you one, and you’ll learn nothing.' };
    if (/\b(would|will) (you|people|your)\b|\bif (i|we|there)\b|\bhow much would\b/.test(t)) return { ok: false, say: 'This asks for a guess about the future. Ask about the last time it happened.' };
    if (/\b(do you (like|want|think)|do you need)\b/.test(t)) return { ok: false, say: 'This asks for an opinion, and opinions are easy to be polite with. Ask what they did.' };
    if (/\b(last time|when did|what did|how did|where did|who did|why did|tell me about|talk me through|show me|how often|how long|what have you|what happened|yesterday|last week)\b/.test(t)) return { ok: true, say: 'Good. This asks about something that really happened.' };
    if (/^ (do|did|is|are|can|have|has|does|was|were) /.test(t)) return { ok: false, say: 'They could answer with yes or no. Try starting with “When did you last” or “Tell me about”.' };
    return { ok: true, say: 'That could work. It’s stronger if it asks about a real time in the past.' };
  }

  const api = { fresh, load, filled, BADGES, earn, breakEven, MARKET, buyers, canMake, trade, bestRun, readQuestion };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LOGIC = api;
})(this);
