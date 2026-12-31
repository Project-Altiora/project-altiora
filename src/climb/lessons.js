/* The things to do on a lesson ledge. Each kind takes the lesson's words and returns { html, start(el) }.
   `t` holds the tools a screen may need: say, still, onLeave, openHelp, esc, L (the rules), W (the mountain), n, i. */
window.ClimbLessons = (() => {
  const $ = (q, el) => el.querySelector(q), $$ = (q, el) => [...el.querySelectorAll(q)];
  const count = (i, n) => `<p class="count">${i} of ${n}</p>`;
  const helpRow = '<button class="line helpHere" type="button">Open Help</button>';
  const done = l => (Array.isArray(l.done) ? l.done : [l.done]).map(p => `<p>${p}</p>`).join('') + (l.help ? helpRow : '');
  const wireHelp = (el, t) => $$('.helpHere', el).forEach(b => { b.onclick = () => t.openHelp(false); });
  const lower = s => s[0].toLowerCase() + s.slice(1);

  /* One question at a time, a note after each answer. Used for "which is it?" and for quick checks. */
  function rounds(l, list, t) {
    return {
      html: '<div class="ask"></div>',
      start(el) {
        const box = $('.ask', el); let i = 0; const picks = [];
        const show = () => {
          const r = list[i];
          box.innerHTML = `${count(i + 1, list.length)}<p class="card quote">${r.q}</p><div class="opts${r.options.length > 2 || r.options.some(o => o.length > 22) ? ' tallOpts' : ''}">${r.options.map((o, k) => `<button class="opt" type="button" data-k="${k}">${o}</button>`).join('')}</div><div class="after" aria-live="polite"></div>`;
          $$('.opt', box).forEach(b => { b.onclick = () => answer(+b.dataset.k); });
        };
        const answer = k => {
          const r = list[i], hit = k === r.right, first = picks[i] === undefined; if (first) picks[i] = k;
          $$('.opt', box).forEach((b, j) => { b.setAttribute('aria-pressed', j === k); b.classList.toggle('good', j === r.right); b.disabled = true; });
          const head = hit ? '' : r.strict ? `<strong>We’d say “${lower(r.options[r.right])}”.</strong> ` : `<strong>We’d put it under “${lower(r.options[r.right])}”, but you could argue it.</strong> `;
          $('.after', box).innerHTML = `<p>${head}${r.note}</p><button class="line more" type="button">${i < list.length - 1 ? 'Next one' : 'Done'}</button>`;
          $('.more', box).onclick = () => { i++; if (i < list.length) { show(); $('.opt', box).focus({ preventScroll: true }); } else end(); };
          $('.more', box).focus({ preventScroll: true });
        };
        const end = () => {
          box.innerHTML = `<div class="after big" tabindex="-1">${done(l)}</div><button class="plain again" type="button">Go through them again</button>`; wireHelp(box, t);
          $('.after', box).focus({ preventScroll: true }); $('.again', box).onclick = () => { i = 0; picks.length = 0; show(); };
        };
        show();
      },
    };
  }

  const kinds = {
    bins: (l, t) => rounds(l, l.items.map(x => ({ q: x.t, options: l.bins, right: x.bin, strict: x.right, note: x.note })), t),
    quiz: (l, t) => rounds(l, l.rounds.map(r => ({ ...r, strict: true })), t),

    /* a week as a ridge line, one day at a time */
    days(l, t) {
      const X = i => 30 + i * 90, Y = v => 150 - v * 1.35, pts = l.days.map((d, i) => [X(i), Y(d.v)]);
      return {
        html: `<svg class="ridge" viewBox="0 0 600 190" aria-hidden="true"><defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a6505e" stop-opacity=".45"/><stop offset="1" stop-color="#a6505e" stop-opacity="0"/></linearGradient></defs><path class="fill" fill="url(#rg)"/><path class="top" fill="none" stroke="#431d2c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="7" data-i="${i}"/><text x="${x}" y="184" text-anchor="middle">${l.days[i].d}</text>`).join('')}</svg>
          <p class="card dayText" aria-live="polite"></p><button class="line step" type="button">${l.button}</button>`,
        start(el) {
          let i = 0; const step = $('.step', el);
          const draw = () => {
            const p = pts.slice(0, i + 1), d = 'M' + p.map(q => q.join(' ')).join('L');
            $('.top', el).setAttribute('d', d); $('.fill', el).setAttribute('d', `${d}L${p[i][0]} 168L${p[0][0]} 168Z`);
            $$('circle', el).forEach((c, k) => c.classList.toggle('on', k <= i)); $('.dayText', el).innerHTML = `<b>${l.days[i].d}</b> ${l.days[i].t}${i === l.days.length - 1 ? `<br><br>${l.done}` : ''}`;
            step.textContent = i === l.days.length - 1 ? 'Start the week again' : l.button;
          };
          step.onclick = () => { i = (i + 1) % l.days.length; draw(); }; draw();
        },
      };
    },

    /* put each situation somewhere on a line; nobody is marked */
    line(l, t) {
      return {
        html: '<div class="ask"></div>',
        start(el) {
          const box = $('.ask', el), put = []; let i = 0;
          const rail = live => `<div class="rail"><div class="stops" ${live ? 'role="group" aria-label="Where would you put it?"' : ''}>${[1, 2, 3, 4, 5].map(k => { const here = put.filter(x => x === k).length; const name = k === 1 ? l.ends[0] : k === 5 ? l.ends[1] : `${k} of 5`; return live ? `<button type="button" data-k="${k}" aria-label="${name}"><i>${here ? '<u></u>'.repeat(here) : ''}</i></button>` : `<span><i>${'<u></u>'.repeat(here)}</i></span>`; }).join('')}</div><div class="ends"><span>${l.ends[0]}</span><span>${l.ends[1]}</span></div></div>`;
          const show = () => {
            const x = l.items[i];
            box.innerHTML = `${count(i + 1, l.items.length)}<p class="card quote">${x.t}</p>${rail(true)}<div class="after" aria-live="polite"></div>`;
            $$('.stops button', box).forEach(b => { b.onclick = () => {
              const k = +b.dataset.k; put[i] = k; const far = Math.abs(k - x.at) >= 2;
              $('.rail', box).outerHTML = rail(false);
              $('.after', box).innerHTML = `<p>${far ? `<strong>We’d put it ${x.at > k ? 'further along' : 'nearer the start'}.</strong> ` : ''}${x.note}</p><button class="line more" type="button">${i < l.items.length - 1 ? 'Next one' : 'Done'}</button>`;
              $('.more', box).onclick = () => { i++; if (i < l.items.length) { show(); $('.stops button', box).focus({ preventScroll: true }); } else { box.innerHTML = `${rail(false)}<div class="after big" tabindex="-1">${done(l)}</div>`; $('.after', box).focus({ preventScroll: true }); } };
              $('.more', box).focus({ preventScroll: true });
            }; });
          };
          show();
        },
      };
    },

    guess(l, t) {
      const [lo, hi] = l.right, bar = l.look === 'bar', word = n => n === 1 ? l.unit[0] : l.unit[1];
      return {
        html: `<div class="${bar ? 'hours' : 'seats'}" aria-hidden="true">${'<i></i>'.repeat(l.max)}</div><div class="slide"><output></output><input type="range" min="0" max="${l.max}" value="${l.start}" aria-label="${l.text[l.text.length - 1]}"></div><button class="line check" type="button">That’s my guess</button><div class="after big" aria-live="polite"></div>`,
        start(el) {
          const input = $('input', el), marks = $$('.seats i,.hours i', el); let open = false;
          const draw = () => { const v = +input.value; $('output', el).textContent = `${v} ${word(v)}`; input.setAttribute('aria-valuetext', `${v} ${word(v)}`); marks.forEach((m, k) => { m.className = open ? (bar ? (k >= lo && k < hi ? 'hit' : k < lo ? 'hit soft' : '') : k < hi ? 'hit' : '') : k < v ? 'on' : ''; }); };
          input.oninput = () => { if (!open) draw(); }; draw();
          $('.check', el).onclick = () => { open = true; input.disabled = true; $('.check', el).hidden = true; const v = +input.value, close = v >= lo && v <= hi; draw(); $('output', el).textContent = `You said ${v}`; $('.after', el).innerHTML = (close ? '<p><strong>Spot on.</strong></p>' : '') + done(l); };
        },
      };
    },

    reveal(l, t) {
      return {
        html: `<ul class="cards">${l.cards.map((c, i) => `<li><button type="button" aria-expanded="false" aria-controls="b${i}"><span>${c.f}</span></button><p id="b${i}" hidden>${c.b}</p></li>`).join('')}</ul>${l.help ? helpRow : ''}`,
        start(el) { $$('.cards button', el).forEach(b => { b.onclick = () => { const on = b.getAttribute('aria-expanded') !== 'true'; b.setAttribute('aria-expanded', on); b.parentNode.classList.toggle('open', on); b.nextElementSibling.hidden = !on; }; }); wireHelp(el, t); },
      };
    },

    /* a message thread where you choose the replies */
    talk(l, t) {
      return {
        html: '<ul class="chat thread" aria-live="polite"></ul><div class="replies"></div>',
        start(el) {
          const list = $('.thread', el), out = $('.replies', el); let asked = new Set(), tick = 0; const wait = []; t.onLeave(() => wait.forEach(clearTimeout));
          const add = (who, text, note) => { const li = document.createElement('li'), me = who === l.me; li.className = me ? 'me' : ''; li.innerHTML = `<b>${who}</b>${text}`; list.append(li); if (note) { const n = document.createElement('li'); n.className = 'aside'; n.textContent = note; list.append(n); } if (tick++) li.scrollIntoView({ block: 'nearest', behavior: t.still() ? 'auto' : 'smooth' }); };
          const visit = id => {
            const n = l.nodes[id]; out.innerHTML = '';
            const says = n.says || [];
            says.forEach((s, k) => wait.push(setTimeout(() => add(n.from, s), t.still() ? 0 : 500 + k * 700)));
            wait.push(setTimeout(() => { if (n.next) visit(n.next); else if (n.end) end(n.end); else choose(n.picks || l.nodes[l.start].picks); }, t.still() ? 0 : says.length ? 400 + says.length * 700 : 200));
          };
          const choose = picks => {
            const left = l.free ? picks.filter(p => !asked.has(p.to)) : picks;
            if (l.free && !left.length) return finish();
            out.innerHTML = left.map((p, k) => `<button class="reply" type="button" data-k="${k}">${p.t}</button>`).join('') + (l.free && asked.size ? '<button class="plain enough" type="button">That’s all I wanted to ask</button>' : '');
            $$('.reply', out).forEach(b => { b.onclick = () => { const p = left[+b.dataset.k]; asked.add(p.to); add(l.me, p.t, p.note); visit(p.to); }; });
            if ($('.enough', out)) $('.enough', out).onclick = finish; if (asked.size) $('button', out).focus({ preventScroll: true });
          };
          const finish = () => { out.innerHTML = `<div class="after big">${done(l)}</div>`; };
          const end = text => { out.innerHTML = `<p class="card">${text}</p><button class="line again" type="button">Play it again</button>`; $('.again', out).onclick = begin; $('.again', out).focus({ preventScroll: true }); };
          const begin = () => { list.innerHTML = ''; tick = 0; asked = new Set(); visit(l.start); };
          begin();
        },
      };
    },

    /* tap through to something smaller, deeper or truer */
    steps(l, t) {
      const n = l.steps.length;
      return {
        html: `<div class="deck ${l.look}"><div class="under" aria-hidden="true">${'<i></i>'.repeat(n - 1)}</div><div class="card top" aria-live="polite"><s></s><strong></strong><p></p></div></div><button class="line step" type="button">${l.button}</button><div class="after big" aria-live="polite" hidden>${done(l)}</div>`,
        start(el) {
          let i = 0; const top = $('.top', el);
          const draw = first => {
            $('strong', top).textContent = l.steps[i].t; $('p', top).textContent = l.steps[i].s; $('s', top).textContent = l.look === 'rewrite' && i ? l.steps[i - 1].t : ''; $('s', top).hidden = !(l.look === 'rewrite' && i);
            $('.deck', el).style.setProperty('--left', n - 1 - i); $$('.under i', el).forEach((u, k) => { u.hidden = k >= n - 1 - i; });
            $('.step', el).textContent = i === n - 1 ? l.again : l.button; $('.after', el).hidden = i < n - 1;
            if (l.look === 'mountain') t.W.closer(t.n, i, first ? 0 : 1300);
            if (!first && !t.still()) { top.classList.remove('flip'); void top.offsetWidth; top.classList.add('flip'); }
          };
          if (l.look === 'mountain') t.W.closer(t.n, 0, 1500);
          $('.step', el).onclick = () => { i = (i + 1) % n; draw(); };
          draw(l.look !== 'mountain' ? true : undefined);
        },
      };
    },

    zoom(l, t) {
      return {
        html: '<nav class="trail" aria-label="Words so far"></nav><div class="words" aria-live="polite"></div>',
        start(el) {
          let path = [];
          const at = () => path.reduce((n, w) => n[w], l.tree);
          const draw = () => {
            const here = at(), leaf = typeof here === 'string';
            t.W.zoom(path.length);
            $('.trail', el).innerHTML = [l.root, ...path].map((w, i) => i === path.length ? `<b>${w}</b>` : `<button type="button" data-i="${i}">${w}</button>`).join('<span aria-hidden="true">›</span>');
            $$('.trail button', el).forEach(b => { b.onclick = () => { path = path.slice(0, +b.dataset.i); draw(); }; });
            $('.words', el).innerHTML = leaf ? `<div class="card"><strong>${path[path.length - 1]}</strong><p>${here}</p>${path[path.length - 1] === 'Unsafe' ? helpRow : ''}</div><p>${l.done}</p><button class="line again" type="button">Try another one</button>` : `<div class="opts words${path.length}">${Object.keys(here).map(w => `<button class="opt" type="button">${w}</button>`).join('')}</div>`;
            $$('.words .opt', el).forEach(b => { b.onclick = () => { path.push(b.textContent); draw(); const f = $('.words .opt,.words .again', el); f && f.focus({ preventScroll: true }); }; });
            if (leaf) { $('.again', el).onclick = () => { path = []; draw(); }; wireHelp(el, t); }
          };
          t.onLeave(() => {}); draw();
        },
      };
    },

    pulse(l, t) {
      const read = s => Object.entries(s).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
      const beats = (gap, high) => { let d = 'M0 60'; for (let x = 0; x < 1200; x += gap) d += `H${x + gap * .4}l${gap * .06} -8 ${gap * .06} 8h${gap * .05}l${gap * .05} 10 ${gap * .07} ${-high - 10} ${gap * .08} ${high + 22} ${gap * .05} -22H${x + gap}`; return d; };
      return {
        html: `<svg class="pulse" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><g class="slow"><path d="${beats(200, 34)}"/></g><g class="fast"><path d="${beats(100, 44)}"/></g></svg><dl class="reads" aria-live="polite">${read(l.calm)}</dl><button class="line send" type="button">${l.button}</button>`,
        start(el) { let up = false; $('.send', el).onclick = () => { up = !up; el.classList.toggle('up', up); $('.reads', el).innerHTML = read(up ? l.up : l.calm); $('.send', el).textContent = up ? l.again : l.button; }; },
      };
    },

    /* a dial with things to switch on and off */
    meter(l, t) {
      const on = new Set(l.groups.flatMap(g => g.items.filter(x => g.on || x.fixed).map(x => x.id)));
      const A = (a, r) => { const q = Math.PI * (1 - a); return `${150 + r * Math.cos(q)} ${150 - r * Math.sin(q)}`; }, arc = (a, b, r) => `M${A(a, r)}A${r} ${r} 0 0 1 ${A(b, r)}`;
      const colours = l.hot ? ['#b3c1df', '#8b9150', '#eab84f', '#c0475b'] : ['#d9c2b8', '#eab84f', '#b3b36a', '#7d8443'];
      const bands = l.zones.map((z, i) => { const a = z[0] / l.of, b = Math.min(1, (l.zones[i + 1] ? l.zones[i + 1][0] : l.of) / l.of); return a >= 1 ? '' : `<path d="${arc(a + (i ? .008 : 0), b - (b < 1 ? .008 : 0), 118)}" stroke="${colours[i]}"/>`; }).join('');
      const btn = (g, x) => `<button class="pick" type="button" data-id="${x.id}" aria-pressed="${on.has(x.id)}"${x.fixed ? ' disabled' : ''}>${x.name}</button>`;
      return {
        wide: true,
        html: `<div class="dial"><div class="meter"><svg class="gauge" viewBox="0 0 300 166" aria-hidden="true"><g fill="none" stroke-width="28">${bands}</g><g class="needle"><path d="M150 143L52 150L150 157z" fill="#431d2c"/></g><circle cx="150" cy="150" r="13" fill="#431d2c"/></svg><div class="zone" aria-live="polite"></div></div><div class="picks">${l.groups.map(g => `<div class="${g.side}"><h3>${g.name}</h3>${g.items.map(x => btn(g, x)).join('')}</div>`).join('')}</div></div>`,
        start(el) {
          const draw = () => { const m = t.L.meter(l, [...on]); $('.needle', el).style.transform = `rotate(${m.value / l.of * 180}deg)`; $('.zone', el).innerHTML = `<h2>${m.zone[1]}</h2>${l.hot ? '' : `<p class="value">${m.value} ${l.label}</p>`}<p>${m.zone[2]}</p>`; };
          $$('.pick', el).forEach(b => { b.onclick = () => { const id = b.dataset.id; on.has(id) ? on.delete(id) : on.add(id); b.setAttribute('aria-pressed', on.has(id)); draw(); }; }); draw();
        },
      };
    },

    /* the light on the mountain rises as you breathe in and falls as you breathe out */
    breathe(l, t) {
      return {
        html: `<div class="breath" aria-hidden="true"><i></i></div><p class="cue">Ready?</p><button class="line go" type="button">Start</button><p class="small aftr">${l.skip}</p>`,
        start(el) {
          let raf = 0, t0 = 0; const orb = $('.breath i', el), cue = $('.cue', el), btn = $('.go', el), low = .62, high = 1.16;
          const set = k => { if (t.still()) return; orb.style.transform = `scale(${.34 + .66 * k})`; t.W.tint(low + (high - low) * k); };
          const stop = () => { cancelAnimationFrame(raf); raf = 0; };
          const tick = now => {
            if (!t0) t0 = now; const s = (now - t0) / 1000, n = Math.floor(s / 10), q = s % 10;
            if (n >= 3) { stop(); set(.5); t.W.tint(1); cue.textContent = 'Done'; btn.textContent = 'Again'; $('.aftr', el).textContent = l.done; t.say(l.done); return; }
            const out = q >= 4, text = out ? `Out, ${Math.floor(q - 4) + 1}` : `In, ${Math.floor(q) + 1}`; if (cue.textContent !== text) cue.textContent = text;
            const k = out ? 1 - (q - 4) / 6 : q / 4; set(.5 - Math.cos(Math.PI * k) / 2); raf = requestAnimationFrame(tick);
          };
          btn.onclick = () => { if (raf) { stop(); set(.5); t.W.tint(1); cue.textContent = 'Ready?'; btn.textContent = 'Start'; } else { t0 = 0; btn.textContent = 'Stop'; $('.aftr', el).textContent = l.skip; t.say('In for four, out for six, three times.'); raf = requestAnimationFrame(tick); } };
          set(.5); t.W.tint(1); t.onLeave(() => { stop(); t.W.tint(1); });
        },
      };
    },

    /* thoughts blow past the mountain; arguing with one brings it back bigger */
    drift(l, t) {
      return {
        html: '<p class="card saying" aria-live="polite"></p><div class="row two"><button class="line leave" type="button">Let it go past</button><button class="plain argue" type="button">Argue with it</button></div>',
        start(el) {
          const air = document.createElement('div'); air.id = 'air'; air.setAttribute('aria-hidden', 'true'); document.body.append(air);
          let i = -1, back = false, timer = 0, argued = 0; t.onLeave(() => { clearTimeout(timer); air.remove(); });
          const row = $('.row', el), saying = $('.saying', el);
          const fly = (text, big) => { air.innerHTML = ''; const s = document.createElement('span'); s.textContent = text; s.className = big ? 'big' : ''; s.style.top = `${18 + (i * 29) % 50}%`; air.append(s); };
          const show = () => { const x = l.items[i], text = back ? x.back : x.t; saying.innerHTML = `${count(i + 1, l.items.length)}<strong>“${text}”</strong>${back ? '<br>It came back, and it’s louder.' : ''}`; fly(text, back); clearTimeout(timer); if (!t.still()) timer = setTimeout(pass, back ? 9500 : 7500); };
          const pass = () => { clearTimeout(timer); back = false; i++; if (i < l.items.length) show(); else end(); };
          const end = () => { air.innerHTML = ''; row.hidden = true; saying.innerHTML = `${argued ? `You argued with ${argued === 1 ? 'one' : argued} of them, and ${argued === 1 ? 'it' : 'they'} got bigger. ` : 'They all went past. '}They might come round again later, and that’s allowed.<br><br>${l.done}<br><button class="plain again" type="button">Watch them again</button>`; $('.again', saying).onclick = () => { i = -1; argued = 0; row.hidden = false; pass(); }; };
          $('.leave', el).onclick = pass; $('.argue', el).onclick = () => { if (!back) argued++; back = true; show(); };
          pass();
        },
      };
    },

    /* everything that gets done to a picture before it is posted, done to a messy tent */
    edit(l, t) {
      return {
        wide: true,
        html: `<div class="editor"><figure class="post2"><div class="frame"><span class="turn"><img src="${l.img}" alt="${l.alt}" width="1400" height="1050"></span><i aria-hidden="true"></i><b hidden>just woke up here</b></div><figcaption>${l.name}</figcaption></figure><div class="side"><div class="picks tools">${l.tools.map(x => `<button class="pick" type="button" data-id="${x.id}" aria-pressed="false">${x.name}</button>`).join('')}</div><div class="after" aria-live="polite"><p>${l.left}</p></div><button class="line real" type="button" aria-pressed="false" hidden>${l.real}</button></div></div>`,
        start(el) {
          const on = new Set(), frame = $('.frame', el), out = $('.after', el), real = $('.real', el); let all = false;
          const draw = () => { frame.className = `frame ${[...on].join(' ')}`; $('b', frame).hidden = !on.has('caption'); };
          const peek = v => { real.setAttribute('aria-pressed', v); real.textContent = v ? l.back : l.real; if (v) { frame.className = 'frame'; $('b', frame).hidden = true; } else draw(); };
          $$('.pick', el).forEach(b => { b.onclick = () => { const x = l.tools.find(q => q.id === b.dataset.id), was = on.has(x.id); was ? on.delete(x.id) : on.add(x.id); b.setAttribute('aria-pressed', !was); peek(false); real.hidden = !on.size; if (on.size === l.tools.length) all = true; out.innerHTML = all && on.size === l.tools.length ? done(l) : `<p>${was ? l.left : x.note}</p>`; }; });
          real.onclick = () => peek(real.getAttribute('aria-pressed') !== 'true');
        },
      };
    },

    feed(l, t) {
      return {
        html: '<div class="phone"></div>',
        start(el) {
          const box = $('.phone', el), acts = {}; let i = 0;
          const act = a => { acts[i] = a; i++; i < l.posts.length ? show() : end(); };
          const show = () => {
            const p = l.posts[i];
            box.innerHTML = `${count(i + 1, l.posts.length)}<article class="post ${p.k}"><b>${p.by}</b><p>${p.t}</p></article><div class="bar3"><button type="button" data-a="follow">Follow</button><button type="button" data-a="skip">Skip</button><button type="button" class="dots" aria-expanded="false">More</button></div><div class="menu" hidden><button type="button" data-a="less">Not interested</button><button type="button" data-a="less">Mute this account</button></div>`;
            $$('[data-a]', box).forEach(b => { b.onclick = () => { act(b.dataset.a); const f = $('button', box); f && f.focus({ preventScroll: true }); }; });
            $('.dots', box).onclick = e => { const m = $('.menu', box); m.hidden = !m.hidden; e.currentTarget.setAttribute('aria-expanded', !m.hidden); if (!m.hidden) $('button', m).focus({ preventScroll: true }); };
          };
          const end = () => {
            const f = t.L.retrain(l.posts, l.kinds, acts), rows = Object.entries(f).sort((a, b) => b[1] - a[1]), bad = (f.compare || 0) + (f.drama || 0) + (f.selling || 0);
            box.innerHTML = `<h3>Her next ten posts</h3><ul class="tally" tabindex="-1">${rows.map(([k, n]) => `<li class="${k}"><span>${l.kinds[k]}</span><i aria-hidden="true">${'<u></u>'.repeat(n)}</i><b>${n}</b></li>`).join('')}</ul><p>${bad >= 6 ? 'That’s a rough ten minutes on a Sunday.' : bad <= 2 ? 'That’s a feed you could put down again.' : 'A bit of everything. It’ll lean whichever way she leans.'} ${l.done}</p><button class="line again" type="button">Train it again</button>`;
            $('.again', box).onclick = () => { i = 0; for (const k in acts) delete acts[k]; show(); }; $('.tally', box).focus({ preventScroll: true });
          };
          show();
        },
      };
    },

    write(l, t) {
      const chips = (name, list, head) => `<fieldset><legend>${head}</legend>${list.map((s, i) => `<label class="chip"><input type="radio" name="${name}" value="${i}"${i ? '' : ' checked'}><span>${s}</span></label>`).join('')}</fieldset>`;
      return {
        html: `${chips('one', l.first, 'What’s going on')}${chips('two', l.second, 'What you’re asking for')}<label class="own" for="mine">Yours. Change anything you like.</label><textarea id="mine" rows="4" maxlength="400"></textarea><p class="small">${l.note}</p><button class="line copy" type="button">Copy my two sentences</button><p class="after" aria-live="polite"></p>`,
        start(el) {
          const box = $('textarea', el), fill = () => { const v = n => +$(`input[name=${n}]:checked`, el).value; box.value = `${l.first[v('one')]} ${l.second[v('two')]}`; };
          $$('input', el).forEach(r => { r.onchange = fill; }); fill(); let warned = false;
          box.oninput = () => { if (!warned && t.L.isCrisis(box.value)) { warned = true; t.openHelp(true); } };
          $('.copy', el).onclick = async () => { let ok = false; try { await navigator.clipboard.writeText(box.value); ok = true; } catch { box.focus(); box.select(); try { ok = document.execCommand('copy'); } catch { /* leave it selected */ } } $('.after', el).textContent = ok ? l.copied : l.manual; };
        },
      };
    },
  };

  return kinds;
})();
