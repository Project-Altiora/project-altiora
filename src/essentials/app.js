/* The screens. Everything is kept in this browser under one key; nothing is sent anywhere. */
(function () {
  'use strict';
  const KEY = 'altiora-essentials-v1', C = COURSE, L = LOGIC, $ = (s, r = document) => r.querySelector(s), main = $('#main'), root = document.documentElement;
  let S, preview = null, answers = {}, shownStep = null;
  try { S = L.load(localStorage.getItem(KEY)); } catch (e) { S = L.fresh(); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private window: carry on without saving */ } };
  const say = (t) => { const p = $('#say'); p.textContent = ''; setTimeout(() => { p.textContent = t; }, 60); };
  const light = () => S.set.light || root.classList.contains('light'), still = () => !S.set.motion || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const looks = () => { root.classList.toggle('still', !S.set.motion); if (S.set.light) root.classList.add('light'); };
  const ready = (id) => !!LESSONS[id], lesson = (id) => C.lessons.find((l) => l.id === id);
  const World = window.MARKET, stage = () => preview ?? Math.min(8, S.done.length), have = () => (preview === null ? S.done : C.lessons.slice(0, preview).map((l) => l.id)).map(Number), dress = (quick) => World.pieces(have(), stage(), quick);
  const pic = (name, alt = '', lazy = true) => light() ? (alt ? `<p class="sr">${esc(alt)}</p>` : '') : `<img src="art/${name}.webp" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''} decoding="async">`;
  const nextLesson = () => C.lessons.find((l) => ready(l.id) && !S.done.includes(l.id));
  const top = (el) => { const y = el.getBoundingClientRect().top + scrollY - 84; if (Math.abs(y - scrollY) > 8) scrollTo({ top: y, behavior: still() ? 'auto' : 'smooth' }); };
  const bring = (l) => C.pieces[l.id - 1];
  const ctx = (id) => ({ say, pic, light, top, still, best: S.best[id], done(score) { S.best[id] = Math.max(S.best[id] ?? 0, score); save(); $('.foot .quiet')?.classList.remove('quiet'); } });
  const badgeNews = () => { const b = L.earn(S); save(); if (b.length) say('New badge: ' + b.map((x) => C.badges[x][0]).join(', ')); return b; };
  const STAGE_ALT = ['An empty wooden stall in the middle of a town square on a wet evening.', 'The stall has a lamp and a cloth on the counter.', 'The stall has a lamp and a sign.', 'The stall has a lamp, a sign and three stools.', 'The stall now has a price board too.', 'The stall has a striped awning.', 'Paper lanterns hang along the awning, and more of the square is lit.', 'The counter is stocked with fruit, jars and soup.', 'The whole square is lit with lanterns and busy with people under umbrellas.'];

  function scene(n, extra = '') {
    const name = S.name.trim(), sign = n >= 2 ? `<button class="sign ${name ? '' : 'blank'}" data-name style="--len:${Math.max(9, name.length || 14)}" aria-label="${name ? 'Your sign says ' + esc(name) + '. Change it' : 'Name your stall'}">${esc(name || 'Name your stall')}</button>` : '';
    return `<div class="scene" data-window="home"><div class="pic">${pic('wide-' + n, STAGE_ALT[n], false)}${extra}${light() ? '' : sign}</div></div>`;
  }
  const card = (l) => {
    const r = ready(l.id), d = S.done.includes(l.id), at = S.at[l.id];
    return `<a class="card ${r ? '' : 'plan'}" href="#lesson-${l.id}"><div class="ph">${pic(l.pic)}</div><div class="tx"><b>${esc(l.title)}</b><p>${esc(l.line)}</p><i>${d ? 'Finished' : !r ? 'Outline only' : at > 0 ? 'Started' : `About ${l.time} minutes`}</i></div></a>`;
  };
  // what stands beside the stall: the course, or the lesson whose pin was pressed
  function homeWords() {
    const n = stage(), nx = nextLesson(), started = nx && S.at[nx.id] > 0, line = n === 0 ? 'Learn to start something of your own. You begin with an empty stall, and every lesson adds to it.' : nx ? 'Your stall is coming together. Every lesson adds a piece.' : 'You’ve finished every lesson that’s ready. Your notebook has the start of a real venture in it.';
    return `<h1>${esc(C.title)}</h1><p>${line}</p><div class="row">${nx ? `<a class="main" href="#lesson-${nx.id}">${started ? 'Continue' : 'Start'} lesson ${nx.id}</a>` : '<a class="main" href="#notebook">Open your notebook</a>'}<button class="plain look3" type="button" data-roam>Look around</button><a class="plain not3" href="#lessons">See all lessons</a></div>
      <div class="lamps"><ol aria-hidden="true">${C.pieces.map((_, i) => `<li class="${i < n ? 'on' : ''}"></li>`).join('')}</ol><span>${n} of 8 pieces${n < 8 && nx ? `. Next: ${bring(nx).next}` : ''}</span></div>`;
  }
  function pinWords(id) {
    const l = lesson(id), d = S.done.includes(id), r = ready(id);
    return `<div class="card1 turn"><p class="where"><span>Lesson ${id}</span></p><h2 tabindex="-1">${esc(l.title)}</h2><p>${esc(l.line)} ${d ? '' : `It brings ${bring(l).next}.`}</p>${id === '2' && have().includes(2) ? `<div class="field"><label for="signname">Your sign says</label><input type="text" id="signname" data-stall maxlength="24" autocomplete="off" style="color:var(--ink)" value="${esc(S.name)}"></div>` : ''}<div class="row"><a class="main" href="#lesson-${id}">${d ? 'Open it again' : !r ? 'See the outline' : S.at[id] > 0 ? 'Continue' : 'Start'}</a><button class="plain" type="button" data-pinback>Back to the market</button></div></div>`;
  }
  const pins = () => { const nx = nextLesson(); World.pins(C.lessons.map((l) => `<button class="pin ${S.done.includes(l.id) ? 'done' : nx && nx.id === l.id ? 'next' : ready(l.id) ? '' : 'plan'}" data-pin="${l.id}" aria-label="Lesson ${l.id}: ${esc(l.title)}${S.done.includes(l.id) ? ', finished' : ''}"><i>${l.id}</i></button>`).join('')); };
  const choose = (id) => { const w = $('.hero .words'); if (!w) return; w.innerHTML = id ? pinWords(id) : homeWords(); World.place(id ? ['near', +id] : ['home'], id ? 1500 : 1200); const h = $('h2', w); h ? h.focus({ preventScroll: true }) : 0; };
  const foot = () => `<footer class="noprint"><div class="wrap"><p>A free course from the Youth Innovation &amp; Entrepreneurship programme at Project Altiora. It’s general education, not legal, tax or financial advice, and it can’t promise funding, admission or a successful business.</p><div class="row"><a href="https://projectaltiora.org/">Project Altiora</a><a href="https://projectaltiora.org/contact/">Contact</a><a href="https://projectaltiora.org/privacy/">Privacy</a></div></div></footer>`;

  // ------------------------------------------------ screens
  const VIEW = {};
  VIEW.market = () => {
    const n = stage(), readyN = C.lessons.filter((l) => ready(l.id)).length;
    return { title: C.title, view: ['home'], after: pins, html: `<section class="hero">${scene(n)}<button class="grab" type="button" data-grab aria-label="Your market. Drag to turn it, or use the arrow keys"></button><div class="words">${homeWords()}</div></section>
      <section class="band two"><div class="wrap"><h2>Do as much or as little as you like</h2><div class="ways">
        <a href="#resources"><b>Use the resources</b><span>Worksheets, guides and opportunities. Nothing to sign up for.</span><em>Open now</em></a>
        <a href="#lessons"><b>Take one lesson</b><span>Ten to twenty minutes, in any order. Each one works by itself.</span><em>${readyN} of 8 ready</em></a>
        <a href="#course"><b>Take the full course</b><span>All eight lessons, plus a venture of your own from first problem to final pitch.</span><em>In the works</em></a></div></div></section>
      <section class="band"><div class="wrap"><h2>Lessons you can start now</h2><p>This is an early version. Someone with business experience still has to check the lessons.</p><div class="cards">${C.lessons.filter((l) => ready(l.id)).map(card).join('')}</div></div></section>
      <section class="band two"><div class="wrap"><h2>Planned, not open yet</h2><p>We’re building these next. None of them will be needed to use the lessons.</p><dl class="plans">${C.plans.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div></section>${foot()}` };
  };
  VIEW.lessons = () => {
    const g = C.groups.find((x) => x.id === S.group);
    return { title: 'Lessons', html: `<section class="page"><div class="wrap"><h1 tabindex="-1">Lessons</h1><p class="lead">Take them in any order. If you do all eight, they join up into one venture.</p>
      <div class="pick3" role="group" aria-label="Who the lessons are for">${C.groups.map((x) => `<button data-group="${x.id}" aria-pressed="${x === g}">${esc(x.name)}<i>${x.ready ? 'Open now' : 'Planned'}</i></button>`).join('')}</div>
      <p class="lead">${esc(g.say)}${g.ready ? '' : ' Until then, you’re welcome to try the grades 9–12 lessons below.'}</p>
      <div class="cards">${C.lessons.map(card).join('')}</div></div></section>${foot()}` };
  };
  VIEW.course = () => ({ title: 'The full course', html: `<section class="page"><div class="wrap"><h1 tabindex="-1">The full course</h1><p class="lead">Eight lessons and one venture of your own. You don’t have to spend money or register a business to finish it.</p>
      <ol class="path">${C.capstone.map((c) => `<li><h2>${esc(c.name)}</h2><span>Built in lesson${c.from.length > 1 ? 's' : ''} ${c.from}. ${c.fields.length ? 'Ready to start.' : 'Not written yet.'}</span></li>`).join('')}</ol>
      <div class="row" style="margin-top:26px"><a class="main" href="#notebook">Open your notebook</a></div></div></section>
      <section class="band two"><div class="wrap"><h2>How it will be marked</h2><p>This is the plan for the full course. We’ll settle the details after trying it with a first group. Good evidence and changing your mind count for more than a flashy idea.</p>
      <ul class="bars">${C.grading.map(([a, n]) => `<li><span>${esc(a)}</span><b>${n}%</b><i style="--w:${n}%"></i></li>`).join('')}</ul></div></section>${foot()}` });
  VIEW.resources = (f = 'All') => {
    const kinds = ['All', 'Worksheets', 'Reading and courses', 'Opportunities', 'For teachers'], of = (r) => r.kind === 'Worksheet' ? 'Worksheets' : r.kind === 'Opportunities' ? 'Opportunities' : r.kind === 'For teachers' ? 'For teachers' : 'Reading and courses';
    return { title: 'Resources', html: `<section class="page"><div class="wrap"><h1 tabindex="-1">Resources</h1><p class="lead">Free to use without taking a lesson. Links open other websites, which have their own rules.</p>
      <div class="filter" role="group" aria-label="Show">${kinds.map((k) => `<button data-filter="${k}" aria-pressed="${k === f}">${k}</button>`).join('')}</div>
      <ul class="list">${C.resources.filter((r) => f === 'All' || of(r) === f).map((r) => `<li><a href="${r.sheet ? '#sheet-' + r.sheet : r.url}"${r.sheet ? '' : ' target="_blank" rel="noopener"'}><b>${esc(r.title)}</b><span class="ln">${esc(r.line)}</span><em>${esc(r.kind)}. ${esc(r.who)}.</em></a></li>`).join('')}</ul></div></section>${foot()}` };
  };
  VIEW.sheet = (id) => {
    const s = C.sheets[id]; if (!s) return VIEW.resources();
    return { title: s.title, html: `<section class="page"><div class="wrap print leaf"><div class="awn"></div><div class="paper"><h1 tabindex="-1" style="font-size:42px">${esc(s.title)}</h1><p>${esc(s.intro)}</p>${s.parts.map(([h, li]) => `<div class="cap"><h2>${esc(h)}</h2><ul>${li.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('')}
      <div class="row noprint"><button class="main" data-copysheet="${id}">Copy the text</button>${self === top_() ? '<button class="plain" data-print>Print or save as PDF</button>' : ''}<a class="plain" href="#resources">All resources</a></div></div></div></section>` };
  };
  function top_() { try { return window.top; } catch (e) { return null; } }

  const field = (f) => `<div class="field"><label for="f-${f.id}">${esc(f.label)}</label>${f.hint ? `<small id="h-${f.id}">${esc(f.hint)}</small>` : ''}${f.long ? `<textarea id="f-${f.id}" data-note="${f.id}" maxlength="1200"${f.hint ? ` aria-describedby="h-${f.id}"` : ''}>${esc(S.notes[f.id] || '')}</textarea>` : `<input type="text" id="f-${f.id}" data-note="${f.id}" maxlength="240" autocomplete="off"${f.check ? ' data-check' : ''}${f.hint ? ` aria-describedby="h-${f.id}"` : ''} value="${esc(S.notes[f.id] || '')}">`}${f.check ? `<p class="hint" data-for="${f.id}" aria-live="polite"></p>` : ''}</div>`;
  const allFields = () => { const o = {}; for (const id in LESSONS) { const m = LESSONS[id].make; for (const f of [...m.fields, ...(m.after?.fields || []), m.real?.field, m.real?.field2].filter(Boolean)) o[f.id] = f; if (m.sentence) for (const [k, lab, ph] of m.sentence.parts) o[k] = { id: k, label: lab === 'Who' ? 'Who has the problem?' : lab === 'because' ? 'Because' : 'They need a way to', hint: 'For example: ' + ph }; if (m.sums) for (const [k, lab] of SUMS) o[k] = { id: k, label: lab, num: true }; } return o; };
  const SUMS = [['fixed', 'Fixed costs'], ['cost', 'Cost of making one'], ['price', 'Price of one']];
  const sumField = ([k, lab]) => `<div class="field"><label for="f-${k}">${lab}</label><input type="number" inputmode="decimal" min="0" step="any" id="f-${k}" data-note="${k}" value="${esc(S.notes[k] || '')}"></div>`;
  const sentence = () => { const [w, n, b] = ['who', 'need', 'because'].map((k) => (S.notes[k] || '').trim().replace(/\.$/, '')); return w && n && b ? `${w[0].toUpperCase() + w.slice(1)} need a way to ${n}, because ${b}.` : ''; };
  const sumSay = () => { const v = ['fixed', 'price', 'cost'].map((k) => S.notes[k] === undefined || S.notes[k] === '' ? NaN : +S.notes[k]); if (v.some(Number.isNaN)) return 'Fill in all three to see your break-even point.'; const b = L.breakEven(...v), left = Math.round((v[1] - v[2]) * 100) / 100; return b === null ? 'At that price each sale leaves nothing, so no number of sales covers your costs. Raise the price or lower the cost.' : `Each sale leaves ${left}. You need to sell ${b} to break even.`; };

  VIEW.notebook = () => {
    const F = allFields(), total = C.capstone.length, has = (c) => c.fields.filter((k) => L.filled(S.notes, k) || (F[k]?.num && S.notes[k])).length, started = C.capstone.filter((c) => has(c)).length;
    return { title: 'Notebook', html: `<section class="page"><div class="wrap"><h1 tabindex="-1">Your notebook</h1><p class="lead">Everything you write in a lesson lands here, sorted into the steps of a venture. It stays in this browser, so copy it out if you want to keep it safe.</p>
      <div class="book"><div class="leaf"><div class="awn"></div><div class="paper"><div class="field"><label for="f-name">Name of your stall</label><input type="text" id="f-name" data-stall maxlength="24" autocomplete="off" value="${esc(S.name)}"></div>
      ${C.capstone.map((c) => { const n = has(c); return `<div class="cap"><div class="top"><h2>${esc(c.name)}</h2><span>${c.fields.length ? `${n} of ${c.fields.length}` : ''}</span></div>${!c.fields.length ? `<p>This step comes with lesson ${c.from}, which isn’t written yet.</p>` : `${n ? '' : `<p>Nothing yet. Lesson${c.from.length > 1 ? 's' : ''} ${c.from} will fill this in.</p>`}${c.id === 'problem' && sentence() ? `<p class="said">${esc(sentence())}</p>` : ''}${c.id === 'money' && n ? `<p class="said">${esc(sumSay())}</p>` : ''}<details data-cap="${c.id}"><summary>${n ? 'Read and edit' : 'Write here instead'}</summary><div class="game" style="padding-top:8px">${c.fields.map((k) => F[k].num ? sumField([k, F[k].label]) : field(F[k])).join('')}</div></details>`}</div>`; }).join('')}
      <div class="row"><button class="main" data-copybook>Copy everything as text</button></div></div></div>
      <aside><h2>Badges</h2><p style="color:var(--dim);margin-top:8px">For things you did, not for scores.</p><ul class="medals">${Object.entries(C.badges).map(([k, [a, b]]) => `<li class="${S.badges.includes(k) ? 'got' : ''}"><i></i><b>${esc(a)}${S.badges.includes(k) ? '<span class="sr">, earned</span>' : ''}</b><span>${esc(b)}</span></li>`).join('')}</ul></aside></div></div></section>${foot()}` };
  };

  // ------------------------------------------------ a lesson
  const STEPS = ['A question first', 'The ideas', 'A true story', 'The game', 'Quick check', 'Your venture'];
  const srcs = (s) => `<p class="src">Source${s.length > 1 ? 's' : ''}: ${s.map(([a, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(a)}</a>`).join(', ')}</p>`;
  const PART = [
    (d, a) => `<h1 tabindex="-1">${esc(d.title)}</h1><p class="lead"><strong>${esc(d.ask.q)}</strong></p><div class="opts">${d.ask.options.map((o, i) => `<button class="opt ${d.ask.many ? 'many' : ''} ${a.ask !== undefined && !d.ask.many && i === d.ask.best ? 'yes' : ''}" data-ask="${i}" aria-pressed="${d.ask.many ? !!a.many?.includes(i) : a.ask === i}">${esc(o)}</button>`).join('')}</div>${d.ask.many && a.ask === undefined ? '<button class="main" data-asked>That’s my answer</button>' : ''}<div class="why">${a.ask !== undefined ? `<div class="tell turn"><p>${esc(d.ask.reply)}</p></div>` : ''}</div>`,
    (d) => `<h1 tabindex="-1">The ideas</h1>${d.ideas.map((x) => `<section class="idea"><h2>${esc(x.h)}</h2>${x.p ? `<p>${esc(x.p)}</p>` : ''}${x.list ? `<dl>${x.list.map(([t, y]) => `<div class="${y ? '' : 'one'}"><dt>${esc(t)}</dt>${y ? `<dd>${esc(y)}</dd>` : ''}</div>`).join('')}</dl>` : ''}${x.after ? `<p>${esc(x.after)}</p>` : ''}${x.widget ? `<div data-widget="${x.widget}"></div>` : ''}${x.more ? `<details><summary>Go deeper</summary><p>${esc(x.more)}</p></details>` : ''}</section>`).join('')}`,
    (d, a) => { const s = d.story, K = ['#c98a94', '#a8465f', '#6a7528', '#e59a2c']; return `<div><h1 tabindex="-1">${esc(s.title)}</h1><p class="place" style="margin-top:8px">${esc(s.place)}</p></div>${s.p.map((p) => `<p>${esc(p)}</p>`).join('')}${s.bar ? `<div><div class="money" aria-hidden="true">${s.bar.map(([, n], i) => `<i style="--n:${n};--k:${K[i]}"></i>`).join('')}</div><ul class="mkey" style="margin-top:12px">${s.bar.map(([t, n], i) => `<li><i style="--k:${K[i]}"></i>${esc(t)}<b>${n}</b></li>`).join('')}</ul><p class="src" style="margin-top:8px">${esc(s.barnote)}</p></div>` : ''}<h2 class="q">${esc(s.q)}</h2><div class="opts">${s.options.map((o, i) => `<button class="opt" data-story="${i}" aria-pressed="${a.story === i}">${esc(o[0])}</button>`).join('')}</div>${a.story === undefined ? '' : `<div class="tell turn"><p>${esc(s.options[a.story][1])}</p></div><p>${esc(s.then)}</p><p class="point">${esc(s.point)}</p>${s.fair ? `<p>${esc(s.fair)}</p>` : ''}${srcs(s.src)}`}`; },
    (d) => `<h1 tabindex="-1">${esc(d.game.title)}</h1><p class="lead">${esc(d.game.how)}</p><div class="game" data-game="${d.game.kind}"></div>`,
    (d, a) => { const c = a.check || {}, n = Object.keys(c).filter((k) => c[k].ok).length; return `<h1 tabindex="-1">Quick check</h1><p class="lead">Four questions. Try again as often as you like.</p>${d.check.map((q, i) => { const r = c[i]; return `<section class="idea" data-qn="${i}"><h2 class="q">${esc(q.q)}</h2><div class="opts">${q.o.map((o, k) => `<button class="opt ${r?.tried.includes(k) ? (k === q.a ? 'yes' : 'no') : ''}" data-ans="${i}-${k}" ${r?.ok || r?.tried.includes(k) ? 'disabled' : ''}>${esc(o)}</button>`).join('')}</div><div class="why">${r ? `<div class="tell ${r.ok ? 'yes' : 'no'}"><p>${r.ok ? esc(q.say) : 'Not that one. Have another go.'}</p></div>` : ''}</div></section>`; }).join('')}<p class="sum4" aria-live="polite">${n === 4 ? checkSay(c) : ''}</p>`; },
    (d) => { const m = d.make, r = m.real; return `<h1 tabindex="-1">${esc(m.title)}</h1><p class="lead">${esc(m.intro)}</p>${m.fields.map(field).join('')}${m.sentence ? `<section class="idea"><h2>${esc(m.sentence.title)}</h2>${m.sentence.parts.map(([k, lab, ph]) => `<div class="field"><label for="f-${k}">${lab === 'Who' ? 'Who' : lab === 'need' ? 'need a way to' : lab[0].toUpperCase() + lab.slice(1)}</label><input type="text" id="f-${k}" data-note="${k}" maxlength="160" autocomplete="off" placeholder="${esc(ph)}" value="${esc(S.notes[k] || '')}"></div>`).join('')}<p class="said" data-sentence aria-live="polite">${esc(sentence())}</p></section>` : ''}${m.sums ? `<div class="three">${SUMS.map(sumField).join('')}</div><p class="said" data-sum aria-live="polite">${esc(sumSay())}</p>` : ''}${m.after ? `<section class="idea"><h2>${esc(m.after.title)}</h2>${m.after.p ? `<p>${esc(m.after.p)}</p>` : ''}${m.after.fields.map(field).join('')}</section>` : ''}<section class="real"><h2>${esc(r.title)}</h2><p>${esc(r.p)}</p>${r.sheet ? `<a class="plain" href="#sheet-${r.sheet}">Open the interview card</a>` : ''}${r.field ? field(r.field) : ''}${r.field2 ? field(r.field2) : ''}</section><p class="small">You can leave anything blank and come back to it in your notebook.</p>`; },
  ];
  const checkSay = (c) => { const n = Object.values(c).filter((r) => r.ok && r.tried.length === 1).length; return n === 4 ? 'All four first time.' : `${n} of 4 first time, and all of them in the end.`; };
  VIEW.lesson = (id) => {
    const l = lesson(id); if (!l) return VIEW.lessons(); const d = LESSONS[id];
    const aw = { 1: '#a8465f', 2: '#6a7528', 3: '#b9762a', 5: '#3f7077' }[id] || '#8c5a68', side = `<div class="side ${light() ? 'flat' : ''}" data-window="near">${pic(l.pic, '', false)}</div>`, wrap = (x) => `<article class="lesson" style="--c1:${aw}">${side}<div class="sheet"><div class="awn"></div><div class="paper">${x}</div></div></article>`;
    if (!d) return { title: l.title, inside: true, view: ['near', +id], html: wrap(`<p class="where"><span>Lesson ${id}</span><span>Outline only</span></p><h1 tabindex="-1">${esc(l.title)}</h1><p class="lead">${esc(l.line)} This lesson isn’t written yet. Here’s what’s planned.</p><section class="idea"><h2>What it covers</h2><dl>${l.plan.covers.map((c) => `<div class="one"><dd>${esc(c)}</dd></div>`).join('')}</dl></section><section class="idea"><h2>The game</h2><p>${esc(l.plan.game)}</p></section><section class="idea"><h2>What you’ll make</h2><p>${esc(l.plan.make)}</p></section><div class="foot"><a class="plain" href="#lessons">All lessons</a>${nextLesson() ? `<a class="main" href="#lesson-${nextLesson().id}">Try lesson ${nextLesson().id}</a>` : ''}</div>`) };
    const at = Math.max(0, Math.min(5, S.at[id] || 0)), a = answers[id] = answers[id] || {}, full = { title: l.title, ...d };
    return { title: l.title, inside: true, view: ['near', +id], after: () => mount(id, at), html: wrap(`<div class="steps" role="group" aria-label="Steps in this lesson">${STEPS.map((s, i) => `<button data-step="${i}" class="${i < at ? 'was' : ''}" ${i === at ? 'aria-current="step"' : ''} aria-label="Step ${i + 1}: ${s}"></button>`).join('')}</div><p class="where"><span>Lesson ${id}, step ${at + 1} of 6</span><a href="#lessons">Leave</a></p><div class="body game turn">${PART[at](full, a)}</div><div class="foot">${at ? '<button class="plain" data-step="' + (at - 1) + '">Back</button>' : '<span></span>'}${at < 5 ? `<button class="main ${[0, 2, 3].includes(at) && !(at === 0 ? a.ask !== undefined : at === 2 ? a.story !== undefined : S.best['game' + id] !== undefined) ? 'quiet' : ''}" data-step="${at + 1}">Next: ${STEPS[at + 1].toLowerCase()}</button>` : `<button class="main" data-finish="${id}">${S.done.includes(id) ? 'Save and close' : 'Finish the lesson'}</button>`}</div>`) };
  };
  function mount(id, at) {
    const g = $('[data-game]'); if (g) GAMES[g.dataset.game](g, LESSONS[id].game, ctx('game' + id));
    document.querySelectorAll('[data-widget]').forEach((w) => GAMES[w.dataset.widget](w));
    document.querySelectorAll('[data-check][data-note]').forEach(judge);
    if (S.at[id] !== at) { S.at[id] = at; } S.last = id; save();
  }
  const judge = (i) => { const r = L.readQuestion(i.value), p = $(`[data-for="${i.dataset.note}"]`); if (p) { p.textContent = r ? r.say : ''; p.className = 'hint' + (r ? (r.ok ? ' yes' : ' no') : ''); } };

  // the stall gains a piece
  function gain(id, n) {
    const p = C.pieces[id - 1], prev = S.done.slice(0, -1).map(Number), box = document.createElement('div'); box.className = 'gain'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'gainT');
    const news = L.earn(S); save(); const nx = nextLesson(), nameIt = id === '2' && !S.name;
    box.innerHTML = `<div class="scene" data-window="gain"><div class="pic">${pic('wide-' + (n - 1), '', false)}${light() ? '' : `<img class="new" src="art/wide-${n}.webp" alt="${esc(STAGE_ALT[n])}">${n >= 2 ? `<span class="sign ${n === 2 ? 'fresh' : ''}" aria-hidden="true" style="--len:${Math.max(9, S.name.length)};display:grid;place-items:center">${esc(S.name)}</span>` : ''}`}</div></div><div class="words"><h1 id="gainT" tabindex="-1">${esc(p.say)}</h1>${nameIt ? '<div class="field"><label for="gname">What does your sign say?</label><input type="text" id="gname" data-stall maxlength="24" autocomplete="off" style="color:var(--ink)"></div>' : `<p>${n} of 8 pieces. ${news.length ? `You also earned a badge: ${news.map((b) => C.badges[b][0]).join(', ')}.` : n < 8 && nx ? `The next lesson brings ${bring(nx).next}.` : 'That’s every lesson we’ve written so far.'}</p>`}<div class="row"><button class="main" data-close="#market">See your stall</button>${nx ? `<button class="plain" data-close="#lesson-${nx.id}">Go to lesson ${nx.id}</button>` : '<button class="plain" data-close="#notebook">Open your notebook</button>'}</div></div>`;
    document.body.append(box); main.inert = $('#bar').inert = true; const img = $('.new', box), go = () => requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('on')));
    img && !img.complete ? (img.onload = img.onerror = go) : go(); $('h1', box).focus(); say(p.say); document.body.classList.add('gaining'); World.pins(''); World.pieces(prev, n - 1, true); World.place(['near', +id], still() ? 0 : 1900); setTimeout(() => dress(), still() ? 0 : 1300);
    onIn(box, '[data-close]', (b) => { box.remove(); document.body.classList.remove('gaining'); main.inert = $('#bar').inert = false; go_(b.dataset.close); });
  }

  // ------------------------------------------------ moving around
  const go_ = (h) => { if (location.hash === h) show(); else location.hash = h; };
  function show(keep) {
    const h = location.hash.slice(1) || 'market', [v, id] = h.split('-'), r = (VIEW[v] || VIEW.market)(id || undefined);
    document.title = r.title === C.title ? C.title : `${r.title}, ${C.title}`; document.body.classList.toggle('inside', !!r.inside); main.innerHTML = r.html; const turned = !keep && World.live; if (!r.view || r.view[0] !== 'home') World.pins(''); if (r.view) { dress(); World.place(r.view, turned && shownStep !== null ? 1300 : 0); } else World.seat(); r.after && r.after(); wake();
    const tab = { lesson: 'lessons', course: 'lessons', sheet: 'resources' }[v] || (VIEW[v] ? v : 'market'); document.querySelectorAll('#nav a').forEach((a) => a.getAttribute('href') === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (!keep) { scrollTo(0, 0); if (shownStep !== null) { const t = $('h1', main); t && (t.setAttribute('tabindex', '-1'), t.focus({ preventScroll: true })); } } shownStep = h; stuck();
  }
  const stuck = () => root.classList.toggle('stuck', scrollY > 30);
  const copy = async (t, b) => { const was = b.textContent; try { await navigator.clipboard.writeText(t); b.textContent = 'Copied'; say('Copied'); } catch (e) { b.textContent = 'Couldn’t copy here'; } setTimeout(() => { b.textContent = was; }, 1800); };

  onIn(main, '[data-step]', (b) => { const id = S.last; S.at[id] = +b.dataset.step; save(); show(); });
  onIn(main, '[data-ask]', (b) => { const id = S.last, a = answers[id], d = LESSONS[id].ask, i = +b.dataset.ask; if (d.many) { if (a.ask !== undefined) return; a.many = a.many || []; a.many.includes(i) ? a.many.splice(a.many.indexOf(i), 1) : a.many.push(i); b.setAttribute('aria-pressed', a.many.includes(i)); } else { a.ask = i; show(true); say(d.reply); $(`[data-ask="${i}"]`)?.focus({ preventScroll: true }); } });
  onIn(main, '[data-asked]', () => { const a = answers[S.last]; a.ask = 1; show(true); say(LESSONS[S.last].ask.reply); $('.why .tell')?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); });
  onIn(main, '[data-story]', (b) => { const s = LESSONS[S.last].story, i = +b.dataset.story; answers[S.last].story = i; show(true); say(s.options[i][1] + ' ' + s.then); $(`[data-story="${i}"]`)?.focus({ preventScroll: true }); });
  onIn(main, '[data-ans]', (b) => { const [i, k] = b.dataset.ans.split('-').map(Number), q = LESSONS[S.last].check[i], a = answers[S.last], c = a.check = a.check || {}, r = c[i] = c[i] || { tried: [], ok: false }; r.tried.push(k); r.ok = k === q.a; show(true); say(r.ok ? 'Correct. ' + q.say : 'Not that one. Have another go.'); const all = Object.values(c).filter((x) => x.ok).length === 4; if (all) { S.best['check' + S.last] = Math.max(S.best['check' + S.last] || 0, Object.values(c).filter((x) => x.tried.length === 1).length); save(); } ($(`[data-qn="${i}"] .opt:not([disabled])`) || $(`[data-qn="${i + 1}"] .opt`) || $('.foot .main')).focus({ preventScroll: true }); });
  onIn(main, '[data-finish]', (b) => {
    const id = b.dataset.finish; if (S.done.includes(id)) { badgeNews(); return go_('#notebook'); }
    if (S.best['check' + id] === undefined) { S.at[id] = 4; save(); show(); main.querySelector('.lead').insertAdjacentHTML('afterend', '<div class="tell"><p>Answer these four first, then you can finish the lesson.</p></div>'); return say('Answer these four first, then you can finish the lesson.'); }
    S.done.push(id); S.at[id] = 0; save(); gain(id, Math.min(8, S.done.length));
  });
  onIn(main, '[data-group]', (b) => { S.group = b.dataset.group; save(); show(true); $(`[data-group="${S.group}"]`).focus({ preventScroll: true }); });
  onIn(main, '[data-filter]', (b) => { const f = b.dataset.filter; main.innerHTML = VIEW.resources(f).html; $(`[data-filter="${f}"]`).focus({ preventScroll: true }); });
  onIn(main, '[data-name]', () => { go_('#notebook'); setTimeout(() => $('#f-name')?.focus(), 60); });
  onIn(main, '[data-print]', () => print());
  onIn(main, '[data-copysheet]', (b) => { const s = C.sheets[b.dataset.copysheet]; copy([s.title, s.intro, ...s.parts.map(([h, li]) => h + '\n' + li.map((x) => '- ' + x).join('\n'))].join('\n\n'), b); });
  onIn(main, '[data-copybook]', (b) => { const F = allFields(), out = [S.name || 'My venture', C.title]; for (const c of C.capstone) { const r = c.fields.filter((k) => (S.notes[k] || '').trim()).map((k) => `${F[k].label}: ${S.notes[k].trim()}`); if (c.id === 'problem' && sentence()) r.unshift(sentence()); if (c.id === 'money' && r.length) r.push(sumSay()); if (r.length) out.push(c.name + '\n' + r.join('\n')); } copy(out.join('\n\n'), b); });
  addEventListener('input', (e) => {
    const t = e.target; if (t.matches('[data-note]')) { S.notes[t.dataset.note] = t.value; save(); if (t.matches('[data-check]')) judge(t); const s = $('[data-sentence]'); if (s) s.textContent = sentence(); const m = $('[data-sum]'); if (m) m.textContent = sumSay(); }
    if (t.matches('[data-stall]')) { S.name = t.value.slice(0, 24); save(); World.name(S.name); const g = $('.gain .sign'); if (g) { g.textContent = S.name; g.style.setProperty('--len', Math.max(9, S.name.length)); } }
  });
  addEventListener('change', (e) => { if (e.target.matches('[data-note]')) badgeNews(); });
  addEventListener('hashchange', () => show()); addEventListener('scroll', stuck, { passive: true });

  // settings
  const set = $('#set'), stg = $('#stage'), out = () => { $('#stageOut').textContent = +stg.value === S.done.length ? `${stg.value} of 8, where you are now` : `${stg.value} of 8`; };
  $('#gear').onclick = () => { $('#setMotion').checked = S.set.motion; $('#setLight').checked = light(); $('#setLow').checked = S.set.look === 'low'; $('#lowRow').hidden = !canLive(); stg.value = stage(); out(); delete $('#wipe').dataset.sure; $('#wipe').textContent = 'Clear everything on this device'; set.showModal(); };
  $('#setMotion').onchange = (e) => { S.set.motion = e.target.checked; save(); looks(); World.motion(!still()); };
  $('#setLight').onchange = (e) => { S.set.light = e.target.checked; root.classList.toggle('light', S.set.light); save(); if (S.set.light) { World.stop(); tried = false; } show(true); };
  stg.oninput = () => { preview = +stg.value === S.done.length ? null : +stg.value; out(); if (!location.hash || location.hash === '#market') { World.live ? (dress(), $('.hero .words').innerHTML = homeWords()) : show(true); } };
  $('#wipe').onclick = (e) => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Press again to clear your notes and progress'; return; } S = { ...L.fresh(), set: S.set }; answers = {}; preview = null; World.name(''); set.close(); go_('#market'); };
  set.addEventListener('close', () => { if (preview !== null && location.hash && location.hash !== '#market') location.hash = '#market'; });

  // ---- the 3D market: asked for once, then remembered
  const canLive = () => !light() && !!window.WebGL2RenderingContext, ask = $('#look'), slow = $('#slow'); let tried = false;
  const opts = () => ({ low: S.set.look === 'low', moving: !still(), sign: S.name, onReady: () => { slow.hidden = true; }, onLost: () => show(true), onSlow: () => { slow.hidden = false; } });
  function wake() { if (World.live || tried || !canLive()) return; const home = !location.hash || location.hash === '#market'; if (!S.set.look) { if (home && !ask.open) ask.showModal(); return; } tried = true; World.start(opts()); }
  ask.addEventListener('close', () => { S.set.look = ask.returnValue === 'real' || ask.returnValue === 'low' ? ask.returnValue : World.small ? 'low' : 'real'; save(); wake(); });
  const restyle = (to) => { S.set.look = to; save(); slow.hidden = true; if (canLive()) { tried = true; World.restyle(opts()); } };
  $('#setLow').onchange = (e) => restyle(e.target.checked ? 'low' : 'real'); $('#slowYes').onclick = () => restyle('low'); $('#slowNo').onclick = () => { slow.hidden = true; };
  onIn($('#pins'), '[data-pin]', (b) => choose(b.dataset.pin)); onIn(main, '[data-pinback]', () => choose(null));
  let bar = null; const roam = (on) => { document.body.classList.toggle('roam', on); World.free(on); if (on) { scrollTo(0, 0); bar = document.createElement('div'); bar.className = 'free'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Look around'); bar.innerHTML = '<p>Drag to look around. Pinch or scroll to zoom.</p><button class="round" type="button" data-z="1.18" aria-label="Zoom out">−</button><button class="main" type="button" data-stop>Done</button><button class="round" type="button" data-z=".85" aria-label="Zoom in">+</button>'; document.body.append(bar); onIn(bar, '[data-stop]', () => roam(false)); onIn(bar, '[data-z]', (b) => World.zoom(+b.dataset.z)); $('.grab').focus({ preventScroll: true }); setTimeout(() => { const p = bar && $('p', bar); if (p) p.style.visibility = 'hidden'; }, 5000); } else if (bar) { bar.remove(); bar = null; $('[data-roam]')?.focus({ preventScroll: true }); } };
  onIn(main, '[data-roam]', () => roam(true));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && bar) return roam(false); const k = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[e.key]; if (!World.live || document.activeElement !== $('.grab')) return; if (k && (bar || k[0])) { e.preventDefault(); World.step(...k); } else if (e.key === '+' || e.key === '=') World.zoom(.88); else if (e.key === '-') World.zoom(1.14); });
  for (const d of [set, ask]) d.addEventListener('close', () => World.rest());
  World.name(S.name); looks(); show();
})();
