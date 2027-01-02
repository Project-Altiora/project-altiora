/* The activities inside the lessons. Each gets an element, its words, and done(), which it calls once when it has been played. */
(function () {
  'use strict';
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const on = (el, sel, fn, type = 'click') => el.addEventListener(type, (e) => { const t = e.target.closest(sel); if (t && el.contains(t)) fn(t, e); });
  const GAMES = {};

  // ---- which kinds does each venture belong to?
  GAMES.sort = (el, g, ctx) => {
    let i = 0, mine = new Set(), right = 0;
    const draw = () => {
      if (i === g.cards.length) {
        el.innerHTML = `<div class="tell yes"><p><strong>You matched ${right} of ${g.cards.length} exactly.</strong></p><p>Real ventures rarely fit one box, so a near miss is usually a fair argument.</p></div><button class="plain" data-again>Play again</button>`;
        ctx.say(`You matched ${right} of ${g.cards.length} exactly.`); return ctx.done(right);
      }
      const c = g.cards[i]; mine = new Set();
      el.innerHTML = `<p class="where"><span>Venture ${i + 1} of ${g.cards.length}</span></p><div class="bigcard turn"><b>${esc(c.t)}</b><p>${esc(c.d)}</p></div>
        <div class="chips" role="group" aria-label="Kinds of venture">${g.kinds.map((k, n) => `<button class="opt many" data-k="${n}" aria-pressed="false">${esc(k)}</button>`).join('')}</div><div class="out"></div><button class="main" data-check disabled>Check</button>`;
    };
    on(el, '[data-k]', (b) => { const k = +b.dataset.k; mine.has(k) ? mine.delete(k) : mine.add(k); b.setAttribute('aria-pressed', mine.has(k)); el.querySelector('[data-check]').disabled = !mine.size; });
    on(el, '[data-check]', (b) => {
      const c = g.cards[i], wrong = [...mine].filter((k) => !c.a.includes(k) && !c.maybe.includes(k)), missed = c.a.filter((k) => !mine.has(k)), ok = !wrong.length && !missed.length; right += ok;
      el.querySelectorAll('[data-k]').forEach((x) => { const k = +x.dataset.k; x.disabled = true; if (c.a.includes(k)) x.classList.add('yes'); else if (wrong.includes(k)) x.classList.add('no'); });
      el.querySelector('.out').innerHTML = `<div class="tell ${ok ? 'yes' : ''} turn"><p><strong>${ok ? 'Yes.' : wrong.length ? 'Not quite.' : 'You found part of it.'}</strong> ${esc(c.say)}</p></div>`; ctx.say(el.querySelector('.out').textContent);
      b.outerHTML = `<button class="main" data-next>${i + 1 < g.cards.length ? 'Next venture' : 'See how you did'}</button>`; el.querySelector('[data-next]').focus({ preventScroll: true });
    });
    on(el, '[data-next]', () => { i++; draw(); ctx.top(el); });
    on(el, '[data-again]', () => { i = right = 0; draw(); });
    draw();
  };

  // ---- problems hidden in the picture
  GAMES.spot = (el, g, ctx) => {
    const seen = []; let chosen = null; const MANY = ['', 'A few people', 'Quite a few people', 'Almost everybody'], OFTEN = ['', 'now and then', 'most weeks', 'every night'];
    const plain = ctx.light();   // pictures off: the same places as a list
    el.innerHTML = `${plain ? `<p>Pictures are off, so choose a place to look at.</p><div class="chips">${g.spots.map((s, n) => `<button class="opt many" data-n="${n}">${esc(s.t)}</button>`).join('')}</div>` : `<div class="look">${ctx.pic('wide-8', 'A busy night market: a stall with a striped awning, three stools, baskets of fruit and jars on the counter, a price board, and people walking on the wet street behind it.')}
      ${g.spots.map((s, n) => `<button class="hot" data-n="${n}" style="left:${s.x}%;top:${s.y}%;width:${s.w}%;height:${Math.max(10, s.w * .55)}%" aria-label="Look closer, place ${n + 1} of ${g.spots.length}"></button>`).join('')}</div>`}
      <p class="where"><span class="count"></span><button class="plain hintb" type="button" ${plain ? 'hidden' : ''}>Show me one</button></p><div class="out"></div>`;
    const out = el.querySelector('.out'), count = () => { el.querySelector('.count').textContent = `${seen.length} found${seen.length < g.need ? `, ${g.need - seen.length} to go` : ''}`; };
    const choose = () => {
      let box = el.querySelector('.choose'); if (!box) { box = document.createElement('div'); box.className = 'choose game'; el.append(box); }
      box.innerHTML = `<h2>${esc(g.pick)}</h2><div class="opts">${seen.map((n) => `<button class="opt" data-pick="${n}" aria-pressed="${chosen === n}">${esc(g.spots[n].t)}</button>`).join('')}</div><div class="why"></div>`;
      if (chosen !== null) why();
    };
    const why = () => {
      const s = g.spots[chosen], strong = s.often === 3 && s.many >= 2, pays = /pay/.test(s.now) && !/^People pay quickly/.test(s.now);
      el.querySelector('.why').innerHTML = `<div class="tell ${strong || pays ? 'yes' : ''} turn"><p><strong>Who:</strong> ${MANY[s.many].toLowerCase()}, ${OFTEN[s.often]}.</p><p><strong>What they do now:</strong> ${esc(s.now)}</p><p>${pays ? 'People already spend money on this, so it’s a strong one to look into.' : strong ? 'It happens often and to several people. Next, find out how much they mind.' : 'It matters to the people it happens to. Before you build anything, find out how often it happens.'}</p></div>`; ctx.say(el.querySelector('.why').textContent);
    };
    on(el, '[data-n]', (b) => {
      const n = +b.dataset.n, s = g.spots[n], first = !seen.includes(n); b.classList.add('seen'); b.classList.remove('hint'); if (plain) b.setAttribute('aria-pressed', 'true'); plain || b.setAttribute('aria-label', s.t + ', found'); if (first) seen.push(n); count();
      out.innerHTML = `<div class="tell turn"><p><strong>${esc(s.t)}.</strong> ${esc(s.d)}</p></div>`; ctx.say(`${s.t}. ${s.d}`);
      if (seen.length >= g.need) { choose(); if (first && seen.length === g.need) ctx.done(seen.length); }
      if (seen.length === g.spots.length) el.querySelector('.hintb').hidden = true;
    });
    on(el, '.hintb', () => { const n = g.spots.findIndex((_, k) => !seen.includes(k)); const b = el.querySelector(`[data-n="${n}"]`); if (b) { el.querySelectorAll('.hint').forEach((x) => x.classList.remove('hint')); b.classList.add('hint'); b.focus({ preventScroll: true }); ctx.top(el); } });
    on(el, '[data-pick]', (b) => { chosen = +b.dataset.pick; el.querySelectorAll('[data-pick]').forEach((x) => x.setAttribute('aria-pressed', x === b)); why(); });
    count();
  };

  // ---- the practice interview
  GAMES.talk = (el, g, ctx) => {
    let r = 0, facts = [];
    const NAME = { fact: 'A fact', nice: 'Politeness', guess: 'A guess' };
    const ask = () => {
      el.querySelector('.ask').innerHTML = r < g.rounds.length ? `<h2 class="q">Question ${r + 1} of ${g.rounds.length}</h2><div class="opts">${g.rounds[r].map((q, n) => `<button class="opt" data-q="${n}">${esc(q[0])}</button>`).join('')}</div>` :
        `<h2>${facts.length ? 'What you know now' : 'You know very little'}</h2>${facts.length ? `<ul class="facts">${facts.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : `<p>Every answer was kind or made up. That happens to nearly everyone the first time.</p>`}
        ${facts.length < 4 ? '<button class="plain" data-again>Talk to her again</button>' : ''}<h3>${esc(g.end.q)}</h3><div class="opts">${g.end.options.map((o, n) => `<button class="opt" data-end="${n}">${esc(o[0])}</button>`).join('')}</div><div class="why"></div>`;
    };
    const start = () => { r = 0; facts = []; el.innerHTML = `<p class="small">${esc(g.note)}</p><div class="chat"></div><div class="ask game"></div>`; ask(); };
    on(el, '[data-q]', (b) => {
      const [q, a, kind, note] = g.rounds[r][+b.dataset.q]; if (kind === 'fact') facts.push(note); r++;
      el.querySelector('.chat').insertAdjacentHTML('beforeend', `<p class="me turn">${esc(q)}</p><p class="her turn"><span class="sr">${esc(g.who)}: </span>${esc(a)}</p><p class="note ${kind} turn">${NAME[kind]}. ${esc(note)}</p>`);
      ctx.say(`${g.who} says: ${a} ${NAME[kind]}. ${note}`); ask(); el.querySelector('.chat').lastElementChild.previousElementSibling.previousElementSibling.scrollIntoView({ block: 'center', behavior: ctx.still() ? 'auto' : 'smooth' });
      const f = el.querySelector('.ask .opt'); if (f) f.focus({ preventScroll: true }); if (r === g.rounds.length) ctx.done(facts.length);
    });
    on(el, '[data-end]', (b) => { const o = g.end.options[+b.dataset.end]; el.querySelectorAll('[data-end]').forEach((x) => x.classList.remove('yes', 'no')); b.classList.add(o[2] ? 'yes' : 'no'); el.querySelector('.why').innerHTML = `<div class="tell ${o[2] ? 'yes' : 'no'} turn"><p>${esc(o[1])}</p></div>`; ctx.say(o[1]); });
    on(el, '[data-again]', () => { start(); ctx.top(el); });
    start();
  };

  // ---- three nights of selling soup
  GAMES.nights = (el, g, ctx) => {
    const L = LOGIC, M = L.MARKET; let n, cash, price, made, log;
    const dots = (k, c) => `<i class="${c}"></i>`.repeat(k), coins = (k) => `${k} coin${k === 1 ? '' : 's'}`;
    const plan = () => {
      const N = M.nights[n], max = L.canMake(cash); price = price || 5; made = Math.min(made ?? 15, max);
      el.innerHTML = `<p class="cashline"><span>${N.name}, night ${n + 1} of 3</span><span>You have <b>${cash}</b> coins</span></p><div class="night turn"><p>${esc(N.say)}</p>
        <div class="step"><span class="lab" style="flex:1" id="pl">Price of a bowl</span><button type="button" data-p="-1" aria-label="Lower the price">−</button><output aria-labelledby="pl" class="pv"></output><button type="button" data-p="1" aria-label="Raise the price">+</button></div>
        <div class="slide"><label class="lab" for="soup">Bowls to make</label><output for="soup" class="mv"></output><input type="range" id="soup" min="0" max="${max}" value="${made}"></div>
        <p class="calc"></p></div><button class="main" data-open>Open the stall</button>${n === 0 ? '<p class="small">A higher price earns more per bowl, but fewer people buy.</p>' : ''}`; calc();
    };
    const calc = () => { const t = L.trade(n, cash, price, made); el.querySelector('.pv').textContent = price; el.querySelector('.mv').textContent = made; el.querySelector('#soup').setAttribute('aria-valuetext', `${made} bowls`);
      el.querySelector('.calc').innerHTML = `You pay ${M.fee} for the stall and ${made * M.cost} for ingredients, so <strong>${coins(t.spent)}</strong> before you sell anything. ${made === 0 ? 'With nothing to sell, you lose the fee.' : t.need > made ? `<strong>Even if you sell every bowl, you lose money.</strong>` : `You need to sell <strong>${t.need} of ${made}</strong> to cover that.`}`; };
    const show = () => {
      const t = L.trade(n, cash, price, made); log.push(t); cash = t.cash; const good = t.profit > 0;
      el.innerHTML = `<p class="cashline"><span>${M.nights[n].name} is over</span><span>You have <b>${cash}</b> coins</span></p><div class="night turn"><div class="dots" aria-hidden="true">${dots(t.sold, 'b')}${dots(t.left, 'a')}${dots(t.missed, 'c')}</div>
        <p>${t.want} people wanted soup at ${t.price} coins and you sold ${t.sold}. ${t.left ? `${t.left} bowls went in the bin.` : t.missed ? `${t.missed} people left with nothing.` : 'You made exactly enough.'}</p>
        <div class="sum"><div><span>Taken</span><span>${t.taken}</span></div><div><span>Stall and ingredients</span><span>−${t.spent}</span></div><div class="tot"><span>${good ? 'Profit' : t.profit ? 'Loss' : 'Broke even'}</span><span>${t.profit < 0 ? '−' : ''}${Math.abs(t.profit)}</span></div></div>
        <p>${t.left > 4 ? 'Every bowl you throw away still cost 2 coins.' : t.missed > 4 ? (t.made === L.canMake(t.cash - t.profit) ? 'You couldn’t afford to make more. That’s cash flow.' : 'You could have sold more, or charged a little extra.') : 'You read the night well.'}</p></div><button class="main" data-go>${n < 2 ? (cash < M.fee ? 'See how it ends' : M.nights[n + 1].name) : 'See how you did'}</button>`; ctx.say(el.querySelector('.night').textContent);
    };
    const end = () => {
      const best = L.bestRun(), up = cash - M.cash, broke = cash < M.fee && log.length < 3, top = Math.max(cash, ctx.best || 0);
      el.innerHTML = `<div class="tell ${up > 0 ? 'yes' : ''} turn"><p><strong>${broke ? 'You can’t pay for the next stall, so the market is over for you.' : `You started with ${M.cash} coins and finished with ${cash}.`}</strong></p><p>${broke ? 'Lots of real ventures end this way: they run out of cash before they run out of ideas.' : `A perfect guess every night would have ended with ${best}. ${cash > best * .75 ? 'That’s hard to beat.' : 'Nobody guesses perfectly, which is why the break-even number matters.'}`}</p>${top > cash ? `<p>Your best so far is ${top}.</p>` : ''}</div>
        <div class="sum">${log.map((t) => `<div><span>${M.nights[t.night].name}: sold ${t.sold} of ${t.made} at ${t.price}</span><span>${t.profit < 0 ? '−' : t.profit ? '+' : ''}${Math.abs(t.profit)}</span></div>`).join('')}</div><button class="plain" data-again>Play again</button>`; ctx.done(cash); ctx.best = top;
    };
    const start = () => { n = 0; cash = M.cash; price = 5; made = 15; log = []; plan(); };
    on(el, '[data-p]', (b) => { price = Math.max(M.low, Math.min(M.high, price + +b.dataset.p)); calc(); ctx.say(`${price} coins`); });
    on(el, '#soup', (b) => { made = +b.value; calc(); }, 'input');
    on(el, '[data-open]', () => { show(); ctx.top(el); }); on(el, '[data-go]', () => { n++; (n > 2 || cash < M.fee) ? end() : plan(); ctx.top(el); }); on(el, '[data-again]', () => { start(); ctx.top(el); });
    start();
  };

  // ---- break-even you can push around
  GAMES.even = (el) => {
    const v = { fixed: 60, price: 5, cost: 2 }, row = (k, label, min, max) => `<div class="slide"><label for="ev-${k}">${label}</label><output for="ev-${k}"></output><input type="range" id="ev-${k}" data-v="${k}" min="${min}" max="${max}" value="${v[k]}"></div>`;
    el.innerHTML = `<div class="night"><h3>Try it</h3>${row('fixed', 'Stall fee', 0, 120)}${row('cost', 'Cost of one bowl', 0, 9)}${row('price', 'Price of one bowl', 1, 10)}<div class="dots" aria-hidden="true"></div><p class="res" aria-live="polite"></p></div>`;
    const draw = () => { const b = LOGIC.breakEven(v.fixed, v.price, v.cost); for (const k in v) el.querySelector(`[for="ev-${k}"] + output, output[for="ev-${k}"]`).textContent = v[k];
      const cap = 60; el.querySelector('.dots').innerHTML = b === null ? '' : '<i class="a"></i>'.repeat(Math.min(b, cap)) + '<i class="b"></i>'.repeat(Math.max(0, Math.min(5, cap - b)));
      el.querySelector('.res').innerHTML = b === null ? (v.price === v.cost ? 'Each sale leaves nothing, so no number of sales will pay the fee.' : 'Each sale loses money. Selling more makes it worse.') : `Each sale leaves ${v.price - v.cost}. You need <strong>${b} sale${b === 1 ? '' : 's'}</strong> to break even${b > cap ? ', more than fit in this picture' : ''}. After that, each sale earns you ${v.price - v.cost}.`; };
    on(el, '[data-v]', (i) => { v[i.dataset.v] = +i.value; draw(); }, 'input'); draw();
  };
  window.GAMES = GAMES; window.esc = esc; window.onIn = on;
})();
