/* Screens, fights and saving. Rules are in logic.js, words in content.js and camps/, activities in lessons.js, the mountain in world.js. */
{
  const L = window.ClimbLogic, C = window.ClimbContent, W = window.ClimbWorld, K = window.ClimbLessons, SPOTS = window.CLIMB_SPOTS || {};
  const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
  const stage = $('#stage'), KEY = 'altiora-climb-v3', NINE = 'altiora-climb-v2', fmt = n => Math.round(n).toLocaleString('en');
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* ---------- what is remembered, only on this device ---------- */
  const store = { read() { try { const now = localStorage.getItem(KEY), was = !now && localStorage.getItem(NINE); return now ? JSON.parse(now) || {} : was ? L.carry(JSON.parse(was) || {}) : {}; } catch { return {}; } }, write(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window: play on without saving */ } } };
  const FRESH = { done: [], best: {}, at: null, timer: true, motion: !matchMedia('(prefers-reduced-motion: reduce)').matches, everything: false };
  let save = { ...FRESH, ...store.read() };
  const keep = change => { save = { ...save, ...change }; store.write(save); };
  const best = (n, k, v) => { const b = { ...save.best }, old = b[n] || {}; if (old[k] === undefined || v > old[k]) { b[n] = { ...old, [k]: v }; keep({ best: b }); return true; } return false; };
  const still = () => !save.motion;
  const owned = () => Object.keys(C.moves).filter(id => save.everything || !C.moves[id].camp || save.done.includes(C.moves[id].camp));

  let stops = [];
  const onLeave = f => stops.push(f);
  const say = text => { $('#say').textContent = ''; setTimeout(() => { $('#say').textContent = text; }, 60); };
  const { CAMPS, SUMMIT } = L, camp = n => n > CAMPS ? { ...C.summit, n: SUMMIT } : C.camps[n];
  const place = n => n > CAMPS ? 'Summit' : `Camp ${n}`;

  /* ---------- height: the altimeter ---------- */
  const STEPS = ['tent', 'l0', 'l1', 'l2', 'l3', 'rare', 'fight'], PEAK = ['brief', 'climb', 'rope', 'top'];
  const UP = { tent: 0, l0: 112, l1: 240, l2: 376, l3: 512, rare: 624, fight: 680, done: 800, brief: 0, climb: 160, rope: 700, top: 849 };
  const TITLE = { tent: 'The tent', l0: 'Ledge 1 of 4', l1: 'Ledge 2 of 4', l2: 'Ledge 3 of 4', l3: 'Ledge 4 of 4', rare: 'Supply cache', fight: 'The storm', brief: 'High Camp', climb: 'The week', rope: 'The rope', top: 'Summit' };
  let height = L.heightOf(save.done, save.everything), climb = 0;
  function altimeter(n, step) {
    const box = $('#alt'), list = n > CAMPS ? PEAK : STEPS, i = list.indexOf(step), to = L.metresAt(n - 1) + UP[step];
    box.hidden = false; box.setAttribute('aria-label', `${place(n)}. ${TITLE[step] || 'Arrived'}, ${fmt(to)} metres`);
    $('ol', box).innerHTML = list.map((s, k) => `<li class="${step === 'done' || k < i ? 'past' : k === i ? 'now' : ''}"></li>`).join('');
    rise(to);
  }
  function rise(to) {
    cancelAnimationFrame(climb); const from = height, t0 = performance.now(), out = $('#alt b'), span = still() ? 0 : 1300;
    const tick = now => { const k = span ? Math.min(1, (now - t0) / span) : 1; height = from + (to - from) * (1 - Math.pow(1 - k, 3)); out.textContent = fmt(height); if (k < 1) climb = requestAnimationFrame(tick); }; tick(t0);
  }

  /* ---------- moving between screens ---------- */
  let now = { n: 0, step: 'map' };
  function go(n, step) {
    stops.forEach(f => f()); stops = []; document.body.className = document.body.className.split(' ').filter(c => ['live', 'loading'].includes(c)).join(' '); now = { n, step }; delete document.body.dataset.near;
    const on = step !== 'map'; document.body.dataset.screen = !on ? 'map' : /^l\d/.test(step) ? 'ledge' : step; $('#home').hidden = !on; $('#kitBtn').hidden = on; $('#logo').hidden = on; $('#pins').hidden = on; $('#alt').hidden = !on;
    if (step === 'map') map(n); else {
      altimeter(n, step); keep({ at: step === 'done' || step === 'top' ? null : { n, step } });
      if (n > CAMPS) peak[step](); else if (/^l\d/.test(step)) ledge(C.camps[n], +step[1]); else screens[step](C.camps[n]);
    }
    scrollTo(0, 0); const h = $('h1', stage); if (h && on) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  const panel = (inner, cls = '') => { stage.innerHTML = `<section class="view"><div class="panel ${cls}">${inner}</div></section>`; return $('.panel', stage); };

  /* ---------- the mountain ---------- */
  function map(picked) {
    const top = L.climbed(save.done, save.everything), at = save.at && L.isOpen(save.at.n, save.done, save.everything) ? save.at : null;
    const next = at ? at.n : [...Array(SUMMIT)].map((_, i) => i + 1).find(n => !save.done.includes(n) && L.isOpen(n, save.done, save.everything)) || SUMMIT;
    let near = 0, fitted = 0; height = L.metresAt(top); W.lights(save.done); W.reach(at ? Math.max(top, at.n - 1) : top);
    stage.innerHTML = `<section class="map"><div class="title"><h1>The Climb</h1><p>A short course on looking after your head, one camp at a time.</p></div><div class="card" id="card" aria-live="polite"></div></section>`;
    const pins = $('#pins'); pins.innerHTML = '';
    const all = [...C.camps.filter(Boolean), camp(SUMMIT)], els = all.map(c => {
      const b = document.createElement('button'), open = L.isOpen(c.n, save.done, save.everything), done = save.done.includes(c.n); b.type = 'button'; b.className = `pin${done ? ' lit' : open ? ' open' : ' shut'}${c.n === next ? ' next' : ''}${c.n > CAMPS ? ' top' : ''}`;
      b.innerHTML = `<b class="sr-only">${place(c.n)}: ${c.name}.${done ? ' Done.' : open ? '' : ' Not open yet.'}</b><i aria-hidden="true">${c.n > CAMPS ? '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 2v17M5 3h11l-3 4 3 4H5z"/></svg>' : c.n}</i><span aria-hidden="true">${c.name}</span>`;
      b.onclick = () => zoom(c.n); pins.append(b); return b;
    });
    W.pins((project, m) => { if (now.step !== 'map') return; const spots = all.map(({ n }) => { const c = m.at(n); return project(n === near && n <= CAMPS ? [c[0], c[1], c[2] + 74] : c); }), room = near ? { wide: 44, high: 44 } : L.spread(spots); els.forEach((b, i) => { const p = spots[i], off = near && (!p.front || p.x < -20 || p.x > innerWidth + 20 || p.y < 40 || p.y > innerHeight); b.style.visibility = off ? 'hidden' : ''; b.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; b.style.setProperty('--high', room.high + 'px'); b.style.setProperty('--wide', room.wide + 'px'); b.classList.toggle('left', p.x > innerWidth - 330); }); });

    /* what the camera has to work round: the title above and the card below or beside */
    W.box = () => { const c = $('#card'), t = $('.map .title h1'); if (!c || now.step !== 'map') return null; const r = c.getBoundingClientRect(); fitted = c.offsetHeight; return { across: r.width > innerWidth * .7, card: r.top, top: t.getBoundingClientRect().bottom + 30, bottom: r.top - 38, left: r.right + 48 }; };
    /* press a camp and fly in to it; the button at the top goes back out */
    function zoom(n) { near = n; now.n = n; card(n); $('.map').classList.add('near'); document.body.dataset.near = n; $('#home').hidden = false; $('#logo').hidden = true; W.near(n); }
    function card(n) {
      const c = camp(n), open = L.isOpen(n, save.done, save.everything), done = save.done.includes(n), mid = at && at.n === n && at.step !== 'tent' && at.step !== 'brief', b = save.best[n] || {};
      els.forEach((e, i) => { e.classList.toggle('sel', i + 1 === n); if (i + 1 === n) e.setAttribute('aria-current', 'true'); else e.removeAttribute('aria-current'); });
      $('#card').innerHTML = `<p class="where"><span>${place(n)}</span><span>${fmt(L.metresAt(n))} m, ${L.rankFor(L.metresAt(n))}</span></p><h2>${c.name}</h2>` + (open
        ? `${done ? `<p>Done.${b.rare !== undefined ? ` Rare Finds ${L.grade(b.rare)}.` : ''}${b.fight !== undefined ? ` Best health ${b.fight}.` : ''}</p>` : n === CAMPS && L.climbed(save.done, false) < CAMPS - 1 ? '<p>This one is always open. You don’t have to climb to it first.</p>' : ''}<div class="row"><button class="main" id="start" type="button">${mid ? 'Carry on' : done ? 'Climb it again' : `Start, about ${c.minutes} minutes`}</button>${mid ? '<button class="plain" id="over" type="button">Start over</button>' : ''}</div>`
        : `<p>${n > CAMPS ? 'Opens when all ten camps are done.' : `Opens after Camp ${n - 1}.`}</p>`); if (!save.done.length && n === next) $('#card h2').insertAdjacentHTML('afterend', '<p class="tag">A short course on looking after your head, one camp at a time.</p>');
      if (open) { const first = n > CAMPS ? 'brief' : 'tent'; $('#start').onclick = () => go(n, mid ? at.step : first); if (mid) $('#over').onclick = () => go(n, first); }
    }
    card(picked && picked > 0 ? picked : next); W.map(1600); { const o = new ResizeObserver(() => { const c = $('#card'); if (c && Math.abs(c.offsetHeight - fitted) > 2) W.again(350); }); o.observe($('#card')); onLeave(() => o.disconnect()); }
    if (!W.live) { const sel = els[(picked || next) - 1]; sel.scrollIntoView({ block: 'nearest', inline: 'center' }); }
  }
  /* drag to look around */
  { let p = null; const el = document; el.addEventListener('pointerdown', e => { if (e.target.id !== 'mountain') return; p = [e.clientX, e.clientY]; e.target.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', e => { if (!p) return; W.turn((e.clientX - p[0]) / innerWidth * -.7, (e.clientY - p[1]) / innerHeight * .25); p = [e.clientX, e.clientY]; }); const up = () => { p = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); }

  const screens = {
    /* ---------- the tent ---------- */
    tent(c) {
      const s = c.scene, ids = Object.keys(s.items), spots = SPOTS[c.n] || {}; W.tent(c.n);
      const el = panel(`<div class="room"><div class="pic"><img src="art/tent-${c.n}.webp" alt="" width="1400" height="1050">${ids.map(id => { const [x, y, w, h] = spots[id] || [.5, .5, .1, .1]; return `<button class="spot" type="button" data-id="${id}" aria-pressed="false" aria-label="Look at: ${s.items[id].name}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%"></button>`; }).join('')}</div></div>
        <div class="words"><p class="where">${place(c.n)}. ${c.name}</p><h1>${s.title}</h1><p>${s.text}</p><div class="paper empty" aria-live="polite"><p>${s.ask}</p></div><div class="row"><button class="main" id="next" type="button">Set off</button></div></div>`, 'tent');
      $$('.spot', el).forEach(b => { b.onclick = () => {
        $$('.spot', el).forEach(o => o.setAttribute('aria-pressed', o === b)); b.classList.add('seen'); const it = s.items[b.dataset.id], me = it.me || c.who, paper = $('.paper', el); paper.className = 'paper';
        paper.innerHTML = `<h2>${it.title}</h2>${it.chat ? `<ul class="chat">${it.chat.map(([who, t]) => `<li class="${who === 'You' ? 'me' : ''}"><b>${who === 'You' ? me : who}</b>${t}</li>`).join('')}</ul>` : ''}${(it.body || []).map(t => `<p>${t}</p>`).join('')}${it.after ? `<p>${it.after}</p>` : ''}`;
        if (W.narrow()) paper.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
      }; });
      $('#next').onclick = () => go(c.n, 'l0');
    },

    /* ---------- Rare Finds: one mountain, three answers. Each one climbs on from the last, and the rarer it is, the further it goes ---------- */
    rare(c) {
      let halt = () => {}, left = false; onLeave(() => { left = true; halt(); }); const got = []; W.cache(c.n); W.nap(1700);
      const px = pixels(onLeave);
      const shell = inner => { panel(inner, 'cache'); px.see(); const h = $('h1', stage); h.tabIndex = -1; scrollTo(0, 0); return h; }, sum = () => got.reduce((a, b) => a + b.points, 0);
      const clock = () => save.timer ? 'You get 20 seconds for each. You can turn the timer off in settings.' : 'The timer is off, so take as long as you like.', SAY = { 10: 'Everyone says it', 30: 'A good one', 60: 'Few people say it', 100: 'Hidden in this camp' };
      shell(`<p class="where">Supply cache</p><h1>Rare Finds</h1><p>Three quick prompts. Each answer climbs on from the last, and rarer ones go further.</p>
        <ul class="how">${[100, 60, 30, 10].map(n => `<li><b>${L.rarity(n).word}</b><i>${n}</i><span>${SAY[n]}</span></li>`).join('')}</ul><p id="clockNote">${clock()}</p>
        <div class="row"><button class="main" id="start" type="button">Start</button><button class="line" id="look" type="button">Look round the tent again</button></div>`);
      $('#start').onclick = () => ask(0); $('#look').onclick = () => go(c.n, 'tent');

      function ask(i) {
        const p = c.prompts[i], timed = save.timer; px.ready();
        shell(`<p class="meta"><span>${i + 1} of 3</span><span>${sum()} points</span></p><h1 id="q">${p.q}</h1>${timed ? '<div class="time"><i></i></div>' : ''}
          <form class="ask"><input id="answer" aria-labelledby="q" autocomplete="off" autocapitalize="none" enterkeyhint="go" maxlength="80" placeholder="Type one answer"><button class="main">Go</button></form><p class="miss" id="miss" aria-live="polite"></p><div class="row"><button class="plain" id="skip" type="button">Skip this one</button></div>`);
        const input = $('#answer'); input.focus({ preventScroll: true });
        let secs = 20, last = performance.now(), held = false;
        const id = timed ? setInterval(() => {
          const t = performance.now(), wait = $('#helpBox').open || $('#setBox').open || document.hidden || held; if (!wait) secs -= (t - last) / 1000; last = t; px.wind(secs < 8 ? 1 - secs / 8 : 0);
          $('.time i').style.transform = `scaleX(${Math.max(0, secs / 20)})`; $('.time').classList.toggle('low', secs < 5); if (secs <= 0) end(null, 'Time’s up');
        }, 100) : 0;
        halt = () => { clearInterval(id); px.wind(0); };
        const end = (hit, head) => { halt(); got[i] = hit || { points: 0, label: null }; if (!hit) { px.sit(); shelf(i, head); } else rise(i); };
        $('.ask').onsubmit = e => {
          e.preventDefault(); const text = input.value.trim(); if (!text) return;
          if (L.isCrisis(text)) { held = true; input.value = ''; openHelp(true); return; }
          const hit = L.matchAnswer(p, text); if (hit) return end(hit);
          px.slip(); $('#miss').innerHTML = `“${esc(text)}” isn’t on our list. Try it another way, or try something else.`; input.select();
        };
        $('#skip').onclick = () => end(null, 'Skipped');
      }
      /* the climb itself: under four seconds, and one press skips it */
      function rise(i) {
        const mine = got[i], r = L.rarity(mine.points), trip = () => px.up(r.steps, { points: mine.points, n: i, word: r.word.toUpperCase() }); if (still() || !px.on) { trip(); return shelf(i, r.word); }
        shell(`<p class="meta"><span>${i + 1} of 3</span><span>${sum() - mine.points} points</span></p><h1>${mine.label}</h1><p>How far up does that take you?</p><div class="row"><button class="plain" id="hurry" type="button">Skip the climb</button></div>`).focus({ preventScroll: true });
        $('#hurry').onclick = () => px.hurry(); trip().then(() => { if (!left) { shelf(i, r.word); say(`${r.word}, ${mine.points} points`); } });
      }
      function shelf(i, head) {
        const p = c.prompts[i], mine = got[i], BECAUSE = { 0: '', 10: 'Middling. Everyone says it.', 30: 'High. A good one.', 60: 'Higher. Few people say it.', 100: 'Highest. The hidden one.' }[mine.points];
        const rows = [100, 60, 30, 10].map(n => {
          const all = p.answers.filter(a => a.points === n).map(a => a.label), you = mine.points === n, rest = all.filter(a => a !== mine.label).slice(0, 3).map(a => a).join('. '), key = `<b>${L.rarity(n).word}<i>${n}</i></b>`;
          if (n === 100 && !you) return `<li class="lost">${key}<span>Still hidden. ${p.hint}</span></li>`;
          return `<li class="${you ? 'yours' : ''}">${key}<span>${you ? mine.label + (rest ? `<small>Also: ${rest}</small>` : '') : rest}</span></li>`;
        }).join('');
        shell(`<p class="where">${p.q}</p><div class="landed"><h1${mine.points ? ' class="latin"' : ''}>${head}</h1>${BECAUSE ? `<p>${BECAUSE}</p>` : ''}</div><ul class="shelf">${rows}</ul><div class="row"><button class="main" id="next" type="button">${i < 2 ? 'Next prompt' : 'See how high you got'}</button><p class="so">${sum()} points${i < 2 ? ' so far' : ''}</p></div>`).focus({ preventScroll: true });
        $('#next').onclick = () => i < 2 ? ask(i + 1) : total();
      }
      function total() {
        const s = sum(), g = L.grade(s), found = got.filter(x => x.points === 100).length, better = best(c.n, 'rare', s), b = save.best[c.n].rare; px.look();
        shell(`<p class="meta"><span>All three together</span><span>${s} out of 300</span></p><h1 class="got">${g}</h1><p class="lead">${L.meaning(s)} ${found === 3 ? 'You found all three hidden answers.' : found ? `You found ${found} of the 3 hidden answers.` : 'The hidden answers are still out there.'}${better ? '' : ` Your best here is ${b}, ${L.grade(b)}.`}</p>
          <p>${found === 3 ? 'You read everything, or you’re a very good guesser.' : 'You can come back for them whenever you like. They’re in the tent, in the lesson, and once or twice on the screen itself.'}</p>
          <div class="row"><button class="main" id="next" type="button">Into the storm</button><button class="line" id="again" type="button">Play again</button>${found === 3 ? '' : '<button class="line" id="look" type="button">Back to the tent</button>'}</div>`).focus({ preventScroll: true });
        $('#next').onclick = () => go(c.n, 'fight'); $('#again').onclick = () => go(c.n, 'rare'); if ($('#look')) $('#look').onclick = () => go(c.n, 'tent');
      }
    },

    fight(c) { battle({ n: c.n, fight: c.fight, name: c.fight.name, intro: c.fight.intro, next: () => go(c.n, 'done'), again: () => go(c.n, 'fight') }); },

    /* ---------- arriving ---------- */
    done(c) {
      const n = c.n, first = !save.done.includes(n); if (first) keep({ done: [...save.done, n].sort((a, b) => a - b) });
      W.lights(save.done); W.camp(n); const b = save.best[n] || {}, top = L.climbed(save.done, save.everything), there = top >= n, rank = L.rankFor(L.metresAt(top)), left = CAMPS - save.done.filter(x => x <= CAMPS).length;
      const nxt = [...Array(SUMMIT)].map((_, i) => i + 1).find(x => !save.done.includes(x) && L.isOpen(x, save.done, save.everything));
      panel(`<p class="where">${place(n)}. ${c.name}</p><h1>${there ? `${fmt(L.metresAt(n))} metres` : `Camp ${n} is lit`}</h1><p>${there ? `You’re at Camp ${n} and the lamp’s on. Your rank is ${rank}.` : 'You came here first, and that’s fine. The rest of the route is there whenever you want it.'} ${left ? `${left} ${left === 1 ? 'camp' : 'camps'} to go, and then the summit.` : 'That’s all ten. Only the summit is left.'}</p>
        <dl class="sum"><div><dt>Rare Finds, best</dt><dd>${b.rare === undefined ? 'Not played' : `${L.grade(b.rare)} <small>${b.rare}</small>`}</dd></div><div><dt>Health after ${c.fight.name}, best</dt><dd>${b.fight === undefined ? 'Not played' : b.fight}</dd></div></dl>
        <h2>${first ? 'New in your kit' : 'In your kit'}</h2><ul class="new">${c.unlocks.map(id => `<li><b>${C.moves[id].name}</b>${C.moves[id].how}</li>`).join('')}</ul>
        <div class="row"><button class="main" id="up" type="button">${nxt ? nxt > CAMPS ? 'Look up at the summit' : `On to Camp ${nxt}` : 'Back to the mountain'}</button><button class="line" id="rareAgain" type="button">Replay Rare Finds</button><button class="line" id="fightAgain" type="button">Replay ${c.fight.name}</button></div>
        <p class="tell">This is a test version. If anything felt boring, confusing or cringe, tell whoever sent you the link.</p>`, 'arrive');
      $('#up').onclick = () => go(nxt || n, 'map'); $('#rareAgain').onclick = () => go(n, 'rare'); $('#fightAgain').onclick = () => go(n, 'fight');
    },
  };

  /* The 8-bit mountain covers the 3D one while Rare Finds is on. If it can't be drawn, the game plays the same without it. */
  function pixels(onLeave) {
    let g = null; const el = document.createElement('canvas'); el.id = 'pixels'; el.setAttribute('aria-hidden', 'true');
    try { g = window.ClimbPixel && el.getContext('2d') ? window.ClimbPixel.create(el, { calm: still() }) : null; } catch { g = null; }
    if (!g) return { on: false, see() {}, up: () => Promise.resolve(), sit() {}, ready() {}, look() {}, slip() {}, wind() {}, hurry() {} };
    $('#pins').before(el); el.onclick = () => g.hurry(); document.body.classList.add('eightbit');
    const see = () => { const p = $('.panel', stage); if (!p) return; let left = 0, down = 0; for (let e = p; e; e = e.offsetParent) { left += e.offsetLeft; down += e.offsetTop; } /* not the drawn box: the panel is still sliding in */
      const top = $('#bar').offsetHeight, beside = p.offsetWidth < innerWidth * .7; g.calm(still()); g.fit(beside ? { x: 0, y: top, w: left, h: innerHeight - top } : { x: 0, y: top, w: innerWidth, h: Math.max(60, down - top) }); };
    const o = new ResizeObserver(see); o.observe(el); onLeave(() => { o.disconnect(); g.stop(); });
    return { on: true, see, up: (...a) => g.up(...a), sit: () => g.sit(), ready: () => g.ready(), look: () => g.look(), slip: () => g.slip(), wind: v => g.wind(v), hurry: () => g.hurry() };
  }

  /* ---------- a ledge: one lesson screen ---------- */
  function ledge(c, i) {
    const l = c.lesson[i]; if (l.look !== 'mountain') W.ledge(c.n, i);
    const t = { say, still, onLeave, openHelp, esc, L, W, n: c.n, i }, k = K[l.kind](l, t);
    const el = panel(`<p class="where">Ledge ${i + 1} of 4</p><h1>${l.title}</h1>${l.text.map(p => `<p class="lead">${p}</p>`).join('')}<div class="act ${l.kind}">${k.html}</div><div class="row foot"><button class="plain" id="prev" type="button">Back</button><button class="main" id="next" type="button">${i < 3 ? 'Climb on' : 'To the supply cache'}</button></div>`, k.wide ? 'wide' : '');
    k.start($('.act', el)); $('#next').onclick = () => go(c.n, i < 3 ? `l${i + 1}` : 'rare'); $('#prev').onclick = () => go(c.n, i ? `l${i - 1}` : 'tent');
  }

  /* ---------- fights ---------- */
  const TURN = [[-2, 0], [3, 7], [-5, 16], [2, 25], [6, 34], [-3, 43], [4, 52], [-6, 60], [1, 68], [5, 76], [-2, 83]];
  const INK = ['Bio', 'essay', 'Hist', 'mock', 'Mat', 'essay', 'Bio', 'Port', 'shift', 'Hist', 'essay', 'Mat', 'Bio', 'mock', 'Port', 'Hist', 'shift', 'Mat', 'essay', 'EXAM'], CELLS = [2, 7, 11, 4, 9, 13, 1, 6, 16, 3, 12, 8, 14, 5, 17, 0, 10, 15, 18, 19];
  function battle({ n, fight, name, intro, next, again, summit }) {
    let s = L.newFight(fight), placed = 0, inked = 0; const wait = []; onLeave(() => wait.forEach(clearTimeout)); const later = (f, ms) => wait.push(setTimeout(f, still() ? 0 : ms));
    const moveOf = id => C.moves[id] || { name: C.quick[id], quick: true };
    stage.innerHTML = `<section class="view fight"><div class="heap" id="heap" aria-hidden="true">${fight.look === 'calendar' ? `<div class="cal"><h3>Exam Week</h3><ol>${[...Array(20)].map((_, i) => `<li><small>${i + 1}</small><b></b></li>`).join('')}</ol></div>` : ''}</div>
      <div class="panel storm"><p class="where" id="when"></p><h1 id="head"></h1><div class="hp" id="hp"><span>Health</span><div><i class="ghosted"></i><i class="now"></i></div><b id="num">100</b></div><p class="change" id="change"></p><div id="slot"></div></div></section>`;
    const heap = $('#heap'), box = $('.fight'), hp = v => { $('#num').textContent = v; $$('#hp i').forEach(i => { i.style.transform = `scaleX(${v / 100})`; }); $('#hp').className = `hp${v < 30 ? ' low' : v < 60 ? ' mid' : ''}`; };
    const head = (when, text) => { $('#when').textContent = when; const h = $('#head'); h.textContent = text; h.tabIndex = -1; };
    const slot = (html, act, label = '') => { $('#slot').innerHTML = `${html}<div class="row"><button class="main" id="next" type="button">${label}</button></div>`; $('#next').onclick = act; };
    const throwOn = t => {
      if (fight.look === 'calendar') { const cells = $$('.cal li b', heap); for (let k = 0; k < t.marks; k++) { const i = inked++, cell = cells[CELLS[i]]; later(() => { cell.textContent = INK[i]; cell.className = `on c${i % 4}${i === 19 ? ' exam' : ''}`; }, 100 + k * 120); } return; }
      const look = t.look || fight.look, ping = look === 'ping';
      t.pile.forEach((text, k) => { const [r, y] = TURN[placed % TURN.length], el = document.createElement('p'); el.className = `bit ${ping ? 'ping' : look === 'glass' ? 'glass' : 'slip'}`; el.innerHTML = ping ? `<b>${esc(t.from || (summit ? t.name : name))}</b>${esc(text)}` : esc(text); el.style.cssText = `--r:${r * (ping ? .35 : 1)}deg;--y:${y}%;--x:${(placed * 37) % 23 - 7}%;z-index:${placed}`; placed++; later(() => heap.append(el), 100 + k * 220); });
    };
    /* a move that works blows some of it away */
    const blow = count => { if (fight.look === 'calendar') { const c = $('.cal', heap); c.classList.remove('lift'); void c.offsetWidth; c.classList.add('lift'); return; } const all = $$('.bit:not(.off)', heap); all.slice(-count).forEach((b, k) => later(() => { b.classList.add('off'); placed = Math.max(0, placed - 1); later(() => b.remove(), 900); }, k * 140)); };
    hp(100); W.fight(n, 0); W.storm(.35);
    head(summit ? 'High Camp' : 'The storm', name);
    slot(`<p class="lead">${intro}</p><p>Each turn the pressure takes some health, then you pick something from your kit. At zero you rest, and then you carry on. Nobody loses a climber here.</p>`, strike, 'Start');

    function strike() {
      s = L.strike(s); const t = s.turns[s.turn], i = s.turn; W.storm(Math.min(1, .5 + i / s.turns.length * .55)); W.fight(n, summit ? i * .55 : i, s.rested, 1100);
      head(summit ? `${t.when}. ${t.name}` : t.when, t.says); $('#head').focus({ preventScroll: true }); box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit'); throwOn(t); hp(s.health);
      const cost = `<span class="down">−${s.damage}</span>${s.paid ? ` and <span class="down">−${s.paid}</span> for the quick fix` : ''}${s.spared ? `. ${fight.relief.say}` : ''}`;
      if (s.rested) {
        $('#change').innerHTML = `${cost}. That took you to zero.`.replace('..', '.');
        slot(`<p class="lead">${C.rest}</p>`, () => { $('#change').textContent = ''; W.fight(n, summit ? i * .55 : i, false, 900); choose(); $('.move').focus({ preventScroll: true }); }, 'Carry on'); say(C.rest); return;
      }
      $('#change').innerHTML = cost; choose(); say(`${t.when}. ${t.says} Minus ${s.damage + s.paid}. Health ${s.health}.`);
    }
    function choose() {
      const t = s.turns[s.turn];
      $('#slot').innerHTML = `<div class="moves${summit ? ' whole' : ''}">${Object.keys(t.moves).map(id => { const m = moveOf(id), tag = s.last === id ? summit ? 'half' : 'Half, used last turn' : m.quick ? 'Quick fix' : summit ? '' : m.camp ? place(m.camp) : 'Always yours'; return `<button class="move${m.quick ? ' quick' : ''}" type="button" data-id="${id}">${m.name}${tag ? `<small>${tag}</small>` : ''}</button>`; }).join('')}</div>`;
      $$('.move').forEach(b => { b.onclick = () => pick(b.dataset.id); });
    }
    function pick(id) {
      const t = s.turns[s.turn], m = moveOf(id); s = L.play(s, id); hp(s.health); if (!s.quick) blow(s.gained >= 25 ? 3 : s.gained >= 14 ? 2 : 1);
      const line = t.lines[id] || m.weak;
      $('#change').innerHTML = `<span class="plus">+${s.gained}</span> ${m.name}${s.halved ? ', half as much the second time in a row' : ''}`;
      slot(`<p class="lead">${line}</p>${s.quick ? `<p class="small">This will take ${s.owed} off you ${s.over ? 'at the end' : 'next turn'}.</p>` : ''}${s.first ? `<p class="small">From here on, everything hits a bit less hard.</p>` : ''}${s.stopped ? `<p class="small">${fight.stopSay}</p>` : ''}`, s.over ? over : strike, s.over ? (summit ? 'Carry on up' : s.stopped ? 'Carry on' : fight.leave) : s.turns[s.turn].when);
      say(`Plus ${s.gained}. Health ${s.health}. ${line}`); $('#next').focus({ preventScroll: true });
    }
    function over() {
      s = L.finish(s); hp(s.health); box.classList.add('gone'); W.storm(0); W.fight(n, summit ? 5 : 4, false, 900); best(n, 'fight', s.health);
      const real = Object.entries(s.used).filter(([id]) => C.moves[id]).sort((a, b) => b[1].gained - a[1].gained || b[1].times - a[1].times);
      if (summit) return next(s, real);
      head(fight.after, fight.stopOn && !s.stopped ? 'Nobody’s been asked yet' : fight.over); $('#head').focus({ preventScroll: true });
      $('#change').innerHTML = `${s.health} health left${s.paid ? `, after <span class="down">−${s.paid}</span> for the quick fix` : ''}`;
      slot(`<p class="lead">${fight.stopOn && !s.stopped ? fight.last : fight.ends.find(e => s.health >= e[0])[1]}${real[0] && real[0][1].gained ? ` What gave you the most back: ${C.moves[real[0][0]].name.toLowerCase()}.` : ''}</p>`, next, 'Up to camp');
      const b = document.createElement('button'); b.className = 'line'; b.type = 'button'; b.textContent = 'Play it again'; b.onclick = again; $('#slot .row').append(b);
    }
  }

  /* ---------- the summit ---------- */
  let week = null;
  const peak = {
    brief() {
      W.ledge(SUMMIT, 0); const missing = Object.keys(C.moves).length - owned().length;
      panel(`<p class="where">High Camp. The final fight</p><h1>${C.summit.title}</h1>${C.summit.text.map(p => `<p class="lead">${p}</p>`).join('')}<p>${missing ? `You’ve packed ${owned().length} of ${Object.keys(C.moves).length} moves. You can go now or come back with more.` : 'You’ve packed all of them.'}</p><div class="row"><button class="main" id="next" type="button">Start the week</button><button class="line" id="kit2" type="button">Look through your kit</button></div>`);
      $('#next').onclick = () => go(SUMMIT, 'climb'); $('#kit2').onclick = openKit;
    },
    climb() {
      const f = L.summitFight(C.summit, owned()); f.turns.forEach(t => { const c = C.camps.find(x => x && x.fight.name === t.name); t.look = ['ping', 'glass'].includes(c.fight.look) ? c.fight.look : 'slip'; });
      battle({ n: SUMMIT, fight: f, name: C.summit.title, intro: 'Ten pressures in one week. Read what each one says before you choose.', summit: true, next: (s, real) => { week = { health: s.health, real }; go(SUMMIT, 'rope'); }, again: () => go(SUMMIT, 'climb') });
    },
    rope() {
      const R = C.summit.rope, used = week ? week.real.map(r => r[0]) : [], key = ['friend', 'talk', 'ask', 'adult'].filter(k => used.includes(k)).sort((a, b) => used.indexOf(a) - used.indexOf(b))[0] || 'none', [who, why] = R.why[key], put = t => t.replaceAll('{who}', who); let i = 0;
      panel(`<p class="where">${C.summit.done}. ${week ? `${week.health} health left` : ''}</p><h1>${R.title}</h1><p class="lead">${put(R.text)} ${why}</p><p class="card" id="bit" aria-live="polite"></p><div class="row"><button class="main" id="next" type="button"></button></div>`);
      const draw = () => { $('#bit').textContent = put(R.steps[i].t); $('#next').textContent = put(R.steps[i].b); W.pair(...[[.60, .70], [.655, .70], [.74, .70], [.76, .72], [.80, .775]][i].map(x => CAMPS + x)); };
      $('#next').onclick = () => { i++; if (i < R.steps.length) draw(); else { if (!save.done.includes(SUMMIT)) keep({ done: [...save.done, SUMMIT] }); go(SUMMIT, 'top'); } }; draw();
    },
    top() {
      W.lights(save.done); W.top(); const T = C.summit.top;
      const picks = (week ? week.real.map(r => r[0]) : owned()).slice(0, 4);
      const el = panel(`<p class="where">Summit</p><h1>${T.title}</h1>${T.text.map(p => `<p class="lead">${p}</p>`).join('')}<figure class="keep"><img id="shot" alt="${esc(`Your card: ${picks.map(id => C.moves[id].name).join(', ')}`)}"><figcaption>${T.card}</figcaption></figure><div class="row"><button class="main" id="saveCard" type="button">Save the card</button><button class="line" id="next" type="button">Back to the mountain</button></div><p class="small" id="saved" aria-live="polite"></p><p class="tell">This is a test version. If anything felt boring, confusing or cringe, tell whoever sent you the link.</p>`, 'arrive');
      $('#next').onclick = () => go(0, 'map'); const wait = setTimeout(() => cardPicture(picks).then(url => { if (!$('#shot', el)) return; $('#shot', el).src = url; $('#saveCard').onclick = () => { const a = document.createElement('a'); a.href = url; a.download = 'the-climb.png'; document.body.append(a); a.click(); a.remove(); $('#saved').textContent = 'If nothing happened, press and hold the picture to save it.'; }; }), still() || !W.live ? 100 : 3400); onLeave(() => clearTimeout(wait));
    },
  };

  /* The card at the top: your moves on the front, where to find help along the bottom. Drawn here, never sent anywhere. */
  async function cardPicture(ids) {
    const c = document.createElement('canvas'), w = c.width = 1080, h = c.height = 1350, g = c.getContext('2d'); try { await Promise.all([document.fonts.load('60px Display'), document.fonts.load('600 30px Text')]); } catch { /* the fallback fonts are fine */ }
    g.fillStyle = '#2a1a2c'; g.fillRect(0, 0, w, h); let photo = W.photo(); if (!photo) { photo = new Image(); photo.src = 'still-map.webp'; await photo.decode().catch(() => { photo = null; }); }
    if (photo) { const pw = photo.width, ph = photo.height, k = Math.max(w / pw, 760 / ph); g.drawImage(photo, (w - pw * k) / 2, 0, pw * k, ph * k); }
    const s = g.createLinearGradient(0, 330, 0, 760); s.addColorStop(0, '#2a1a2c00'); s.addColorStop(1, '#2a1a2c'); g.fillStyle = s; g.fillRect(0, 330, w, h - 330);
    const text = (t, x, y, font, fill) => { g.font = font; g.fillStyle = fill; g.fillText(t, x, y); }, wrap = (t, x, y, font, fill, max, lead) => { g.font = font; let line = ''; for (const q of t.split(' ')) { if (g.measureText(`${line} ${q}`).width > max && line) { text(line, x, y, font, fill); y += lead; line = q; } else line = line ? `${line} ${q}` : q; } text(line, x, y, font, fill); return y + lead; };
    text('8,849 metres', 72, 600, '118px Display, Georgia, serif', '#fff8f0'); text('One rough week. These are the moves that got me through it.', 74, 656, '500 30px Text, sans-serif', '#f1d3cd');
    let y = 740; for (const id of ids) { text(C.moves[id].name, 72, y, '52px Display, Georgia, serif', '#f5dc9e'); y = wrap(C.moves[id].how, 74, y + 40, '450 27px Text, sans-serif', '#f6e6de', 930, 35) + 32; }
    g.fillStyle = '#ffffff30'; g.fillRect(72, 1236, 936, 2); text('Need to talk to someone? findahelpline.com', 72, 1286, '600 29px Text, sans-serif', '#fff8f0'); g.textAlign = 'right'; text('The Climb, Project Altiora', 1008, 1286, '450 25px Text, sans-serif', '#f1d3cd');
    return c.toDataURL('image/png');
  }

  /* ---------- bar and dialogs ---------- */
  function openHelp(typed) { $('#helpNote').hidden = !typed; $('#helpBox').showModal(); }
  function openKit() {
    const have = owned(); $('#kitList').innerHTML = Object.entries(C.moves).map(([id, m]) => have.includes(id) ? `<li><b>${m.name}</b><span>${m.how}</span></li>` : `<li class="not"><b>${m.name}</b><span>${place(m.camp)}</span></li>`).join(''); $('#kitCount').textContent = `${have.length} of ${Object.keys(C.moves).length} packed. ${C.ranks}`; $('#kitBox').showModal(); $('#kitBox').scrollTop = 0; $('#kitTitle').focus({ preventScroll: true });
  }
  $('#help').onclick = () => openHelp(false); $('#kitBtn').onclick = openKit; $('#home').onclick = () => { const n = now.n, out = now.step === 'map'; go(n, 'map'); if (out && $('#pins').children[n - 1]) $('#pins').children[n - 1].focus({ preventScroll: true }); };
  $('#gear').onclick = () => { $('#setTimer').checked = save.timer; $('#setMotion').checked = save.motion; $('#setAll').checked = save.everything; $('#setLow').checked = save.look === 'low'; $('#setLowRow').hidden = !able; $('#setBox').showModal(); };
  const motion = () => { document.documentElement.classList.toggle('still', !save.motion); W.motion(save.motion); };
  $('#setTimer').onchange = e => { keep({ timer: e.target.checked }); if ($('#clockNote')) $('#clockNote').textContent = save.timer ? 'You get 20 seconds for each. You can turn the timer off in settings.' : 'The timer is off, so take as long as you like.'; };
  $('#setMotion').onchange = e => { keep({ motion: e.target.checked }); motion(); };
  $('#setAll').onchange = e => { keep({ everything: e.target.checked }); if (now.step === 'map') go(0, 'map'); };
  $('#wipe').onclick = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(NINE); } catch { /* nothing was saved */ } save = { ...FRESH, timer: save.timer, motion: save.motion, look: save.look }; $('#setBox').close(); go(0, 'map'); };
  $$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d) d.close(); }));
  addEventListener('scroll', () => $('#bar').classList.toggle('stuck', scrollY > 24), { passive: true });

  /* Which mountain: asked once, before anything heavy is fetched, and changed later in Settings. Where neither can be shown, there is nothing to ask. */
  const able = !document.documentElement.hasAttribute('data-light') && (() => { try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false; const x = g.getExtension('WEBGL_lose_context'); x && x.loseContext(); return true; } catch { return false; } })();
  const opts = () => ({ motion: save.motion, look: save.look, onReady: () => { document.body.classList.remove('loading'); if (now.step === 'map') go(now.n, 'map'); else W.again(); }, onLost: () => { if (now.step === 'map') go(0, 'map'); } });
  const begin = f => f.call(W, opts()).then(ok => { if (!ok) { document.body.classList.remove('loading'); if (now.step === 'map') go(now.n, 'map'); } });
  $('#setLow').onchange = e => { keep({ look: e.target.checked ? 'low' : 'real' }); begin(W.restyle); };
  $$('#lookBox button').forEach(b => { b.onclick = () => { $('#lookBox').returnValue = b.value; }; });
  $('#lookBox').addEventListener('close', () => { keep({ look: $('#lookBox').returnValue === 'low' ? 'low' : 'real' }); begin(W.start); });

  motion(); go(0, 'map');
  if (able && !save.look) { $('#lookBox').returnValue = ''; $('#lookBox').showModal(); } else begin(W.start);
}
