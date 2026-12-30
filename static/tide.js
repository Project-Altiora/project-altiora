(() => {
  const box = document.getElementById('cards'), found = document.getElementById('found'), none = document.getElementById('empty');
  if (!box || !found || !none) return;
  const shelf = box.parentNode, sheet = found.parentNode, form = document.getElementById('filters'), deep = document.createElement('div'), floor = document.createElement('i'), calm = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)'), slim = matchMedia('(max-width:960px)');
  const SPREAD = 180, SLIDE = 600, SINK = 280, RISE = 430, WAVE = 780, DEEP = 88, EDGE = 60, TALL = 52, FLAT = 27, NS = 'http://www.w3.org/2000/svg', DAMP = { keel: 'wet', brim: 'damp' };
  const moves = new Map(), ghosts = new Set(), lines = new Map(), art = new Map();
  let breadth = [0, 0];
  const clock = () => Math.max(document.timeline.currentTime || 0, performance.now() - 17), part = (x) => Math.min(1, Math.max(0, x));
  deep.className = 'deep';
  floor.className = 'floor';
  deep.inert = true;
  deep.setAttribute('aria-hidden', 'true');
  shelf.prepend(deep);

  function along(m, now) {
    const u = part((now - m.t0) / m.D), w = 1 - u;
    return w * w * (1 + 2 * u) * m.p0 + u * w * w * m.D * m.v0 + u * u * (3 - 2 * u) * m.p1;
  }
  function state(el, name, now) {
    const m = (moves.get(el) || {})[name];
    return m ? { at: along(m, now), pace: (along(m, now + 1) - along(m, now - 1)) / 2 } : { at: 0, pace: 0 };
  }
  function run(el, name, { p0, p1 = 0, v0, D, wait = 0 }, frame, done) {
    const now = clock(), all = moves.get(el) || {}, m = { p0, p1, v0: v0 === undefined ? 1.8 * (p1 - p0) / D : v0, D, t0: now + wait }, n = Math.ceil(D / 16);
    m.play = el.animate(Array.from({ length: n + 1 }, (_, i) => frame(along(m, m.t0 + D * i / n))), { duration: D, delay: wait, fill: 'both' });
    m.play.startTime = now;
    m.play.onfinish = () => {
      if (all[name] !== m) return;
      m.play.cancel();
      delete all[name];
      if (!Object.keys(all).length) moves.delete(el);
      if (done) done();
    };
    all[name] = m;
    moves.set(el, all);
  }
  const slide = (y) => ({ transform: `translateY(${y.toFixed(2)}px)` });
  const sunk = (d) => ({ transform: `translateY(${(DEEP * d).toFixed(2)}px)`, opacity: part(1 - d * 1.15).toFixed(3) });

  function crests(small, long, kind) {
    const key = kind + long, had = art.get(key);
    if (had) return had;
    const high = small ? 15 : 21, waves = [[.2, .62], [.43, 1], [.665, .74], [.85, .36]], out = [];
    const bell = (u) => part(u) && part(1 - u) && Math.sin(Math.PI * part(u)) ** 1.1, open = { go: (u) => part(u * 3), come: (u) => part((1 - u) * 3), stay: () => 1 }[kind];
    const height = (u, lag, k) => waves.reduce((y, [at, tall]) => {
      const d = (u - at + lag) / .118;
      return y + tall * k * Math.exp(-(Math.abs(d * (d < 0 ? 1.15 : .8)) ** 1.25) * 1.9);
    }, 0) * part(u * 9) * part((1 - u) * 9) - .34 * k * bell(u);
    for (let i = 0; i < 5; i++) {
      const k = .9 ** i * (1 - i * .13), room = .055 * i, up = [], down = [];
      for (let j = 0; j <= 170; j++) {
        const u = room + (1 - 2 * room) * j / 170, x = (u * long).toFixed(1), y = FLAT + i * (small ? 3.1 : 4.1) * bell(u) - high * height(u, i * .012, k);
        const t = open(u) * (i ? (1.75 - i * .22) * bell((u - room) / (1 - 2 * room)) ** .6 : 2 + .9 * bell(u)) / 2;
        up.push(`${x} ${(y - t).toFixed(2)}`);
        down.unshift(`${x} ${(y + t).toFixed(2)}`);
      }
      out.push(`M${up.concat(down).join('L')}Z`);
    }
    art.set(key, out.join(''));
    return art.get(key);
  }
  const shape = (svg, name, set) => {
    const e = document.createElementNS(NS, name);
    for (const k in set) e.setAttribute(k, set[k]);
    svg.append(e);
    return e;
  };
  function swell(host, edge, kind, wait) {
    const all = lines.get(host) || {}, row = all[edge] || (all[edge] = []), last = row[row.length - 1], wide = Math.round(breadth[host === found && edge === 'brim' ? 1 : 0]), small = wide < 520, long = small ? 250 : 420;
    const pace = (wide + long) / WAVE, now = clock(), start = Math.max(now + wait, last ? last.t0 + long / pace + 1 : 0), gap = last ? (start - last.t0) * pace - long : 0;
    if (last && kind === 'stay' && now + wait < start) return last.el;
    const late = start - now, lead = late ? 0 : 48, el = document.createElement('i'), svg = document.createElementNS(NS, 'svg'), whole = wide + long, ahead = kind === 'come' && !last ? 0 : last ? gap + .5 : wide * 1.6, wave = { t0: start - lead / pace, el };
    svg.setAttribute('width', Math.ceil(whole + ahead));
    svg.setAttribute('height', TALL);
    if (kind !== 'go') wave.tail = shape(svg, 'rect', { x: 0, y: FLAT - 1, width: wide + .5, height: 2 });
    shape(svg, 'path', { d: crests(small, long, kind), transform: `translate(${wide} 0)` });
    if (ahead) shape(svg, 'rect', { x: whole - .5, y: FLAT - 1, width: ahead + .5, height: 2 });
    if (last && last.tail) last.tail.remove();
    el.className = 'swell ' + edge;
    el.setAttribute('aria-hidden', 'true');
    el.append(svg);
    host.append(el);
    host.classList.add(DAMP[edge]);
    row.push(wave);
    lines.set(host, all);
    const play = svg.animate({ transform: [`translateX(${(lead - whole - late * pace).toFixed(2)}px)`, 'translateX(0)'] }, { duration: (whole - lead) / pace + late, fill: 'both' });
    play.startTime = now;
    play.onfinish = () => {
      row.splice(row.indexOf(wave), 1);
      el.remove();
      if (!row.length) host.classList.remove(DAMP[edge]);
    };
    return el;
  }

  function after() {
    const out = [];
    for (let n = none; n && n !== document.body; n = n.parentElement) for (let e = n.nextElementSibling; e; e = e.nextElementSibling) {
      if (!e.matches('script,style,template,dialog,canvas,.tray,[data-stay]')) out.push(e);
    }
    return out;
  }
  function before() {
    const out = [document.querySelector('.brand')];
    for (let n = sheet.parentNode; n && n.id !== 'main'; n = n.parentElement) for (let e = n.previousElementSibling; e; e = e.previousElementSibling) out.push(e);
    return out;
  }
  const tail = (card) => [...card.querySelectorAll('.checked,.opp-actions')], words = (el) => (el.parentNode === box ? el.querySelector('.opp-in') : el);
  const notes = [...sheet.children].slice([...sheet.children].indexOf(found) + 1, [...sheet.children].indexOf(shelf)).filter((e) => !e.matches('.sr-only'));
  const rows = () => [found, ...notes, ...box.children, none, ...after()].filter((el) => !el.hidden && el.firstChild);
  function halt(els) {
    for (const el of els) {
      const all = moves.get(el);
      for (const name in all) all[name].play.cancel();
      el.classList.remove('afloat');
      moves.delete(el);
    }
  }
  function lose(ghost) {
    halt([ghost.words]);
    ghosts.delete(ghost);
    lines.delete(ghost.el);
    ghost.el.remove();
  }
  function settle() {
    release();
    for (const ghost of [...ghosts]) lose(ghost);
    halt([...moves.keys()]);
    for (const [host, all] of lines) {
      for (const edge in all) for (const wave of all[edge]) wave.el.remove();
      host.classList.remove('wet', 'damp');
    }
    lines.clear();
  }
  const lies = () => slim.matches && !form.classList.contains('closed');
  function hold(top) {
    const edge = sheet.parentNode.getBoundingClientRect().top;
    sheet.parentNode.style.paddingTop = sheet.getBoundingClientRect().top - edge + 'px';
    form.classList.add('held');
    form.inert = true;
    form.style.setProperty('--at', top - edge + 'px');
  }
  function release() {
    form.classList.remove('held');
    form.inert = false;
    form.style.removeProperty('--at');
    sheet.parentNode.style.paddingTop = '';
    floor.remove();
  }
  function lay(gap) {
    const top = sheet.getBoundingClientRect().top - gap;
    floor.style.cssText = `top:${-gap}px;height:${Math.min(innerHeight + EDGE, document.documentElement.scrollHeight - scrollY - top)}px`;
    sheet.prepend(floor);
  }
  function drown(card, old, top, wait) {
    const copy = old.copy, el = document.createElement('div'), ghost = { card, el, words: copy.querySelector('.opp-in') || copy };
    for (const e of [copy, ...copy.querySelectorAll('[id]')]) e.removeAttribute('id');
    for (const e of copy.querySelectorAll('.swell')) e.remove();
    if (old.card) copy.className = 'opp wet';
    el.className = 'ghost';
    el.style.cssText = `top:${top}px;height:${old.bottom - old.top}px`;
    el.append(copy);
    deep.append(el);
    ghosts.add(ghost);
    run(ghost.words, 'depth', { p0: old.depth.at, p1: 1, v0: Math.max(old.depth.pace, .5 / SINK), D: SINK, wait }, sunk, () => {
      copy.style.visibility = 'hidden';
      setTimeout(() => lose(ghost), WAVE + SPREAD);
    });
    return el;
  }

  function sift(change, open) {
    const high = innerHeight, start = found.getBoundingClientRect(), end = shelf.getBoundingClientRect(), seen = (r) => r.bottom > r.top && r.bottom > -EDGE && r.top < high + EDGE, turns = open !== undefined;
    if (calm.matches || document.hidden || start.top > high - 40 || end.bottom < 40) {
      settle();
      return change();
    }
    const now = clock(), was = new Map(), is = new Map(), under = new Map();
    const look = (el) => {
      const { top, bottom } = el.getBoundingClientRect(), r = { top, bottom, card: el.parentNode === box };
      if (r.card && seen(r)) r.tail = tail(el).map((e) => e.getBoundingClientRect().top - top).pop();
      return r;
    };
    for (const el of rows()) {
      const r = look(el);
      r.slide = state(el, 'slide', now);
      r.depth = state(words(el), 'depth', now);
      if ((r.card || el === none || notes.includes(el)) && seen(r)) r.copy = el.cloneNode(true);
      was.set(el, r);
    }
    const heads = [form, ...before()], folded = open && form.offsetHeight ? form.getBoundingClientRect().bottom : high * 9, stood = turns && heads.map((el) => [el, el.offsetHeight ? look(el) : { top: start.top, bottom: high }, state(el, 'slide', now).pace]);
    for (const ghost of ghosts) under.set(ghost, { top: ghost.el.getBoundingClientRect().top, ...state(ghost.words, 'depth', now) });
    halt([...moves.keys()].filter((el) => !deep.contains(el) && (turns || !heads.includes(el))));
    if (turns) release();
    change();
    const base = shelf.getBoundingClientRect().top, from = Math.max(0, found.getBoundingClientRect().bottom), when = (y) => SPREAD * part((y - from) / Math.max(1, high - from));
    for (const el of rows()) is.set(el, { ...look(el), bare: el !== found && /, 0\)$|^transparent$/.test(getComputedStyle(el).backgroundColor) });
    breadth = [box.clientWidth, sheet.clientWidth];
    if (turns) {
      const gap = open ? start.top - Math.min(start.top, folded) : form.offsetHeight ? found.getBoundingClientRect().top - form.getBoundingClientRect().bottom : 0;
      if (!open) hold(stood[0][1].top);
      lay(gap);
      for (const [el, r, pace] of stood.slice(open ? 0 : 1)) {
        const to = look(el), by = r.top - to.top;
        if (Math.abs(by) > .5 && (seen(r) || seen(to))) run(el, 'slide', { p0: by, v0: pace || undefined, D: SLIDE }, slide);
      }
    }

    for (const [ghost, { top }] of under) ghost.el.style.top = top - base + 'px';
    for (const [el, old] of was) if (old.copy && (el.hidden || !el.firstChild || old.depth.at > .6)) {
      const wait = old.depth.at ? 0 : when(old.top) + 50, ghost = drown(el, old, old.top - base, wait), waves = lines.get(el);
      if (waves && waves.keel) {
        lines.set(ghost, { keel: waves.keel });
        for (const wave of waves.keel) ghost.append(wave.el);
        delete waves.keel;
        el.classList.remove('wet');
      }
      if (old.card) swell(ghost, 'keel', 'go', when(old.bottom));
      old.gone = true;
    }
    let far = 0;
    for (const [el, r] of is) {
      const old = was.get(el), { top, bottom, card } = r, by = old ? old.top - top : 0;
      if (!seen(r) && !(old && seen(old))) continue;
      if (!old || old.gone || (!turns && !seen(old) && Math.abs(by) > high)) {
        const back = [...ghosts].filter((g) => g.card === el && under.has(g)), d = back.length && under.get(back[back.length - 1]);
        if (!seen(r)) continue;
        back.forEach(lose);
        run(words(el), 'depth', d ? { p0: Math.min(1, d.at), v0: Math.min(0, d.pace), D: RISE } : { p0: 1, D: RISE, wait: when(top) + 230 }, sunk);
        if (card) swell(el, 'keel', 'come', when(bottom));
        continue;
      }
      const going = Math.abs(old.slide.pace) > .02 || Math.abs(old.slide.at) > .5, wait = going || turns ? 0 : by < 0 ? 40 : when(Math.min(top, old.top)) * .8 + 40, grown = old.tail === undefined || r.tail === undefined ? 0 : old.tail - r.tail;
      const p0 = turns ? by : Math.max(-bottom - EDGE, Math.min(high + EDGE - top, by)), p1 = turns || seen(r) ? 0 : top > 0 ? Math.min(0, Math.max(high + EDGE - top, p0 + far)) : -bottom - EDGE;
      far = Math.max(0, p1 - p0);
      if (Math.abs(p0 - p1) > .5 || going) {
        if (!turns && r.bare) el.classList.add('afloat');
        const how = { p0, p1, v0: old.slide.pace || undefined, D: SLIDE, wait };
        run(el, 'slide', how, slide, () => el.classList.remove('afloat'));
        if (el === found && floor.parentNode) run(floor, 'slide', how, slide, release);
        if (card && !turns) swell(el, 'brim', 'stay', when(old.top));
      }
      if (old.depth.at > .001) run(words(el), 'depth', { p0: old.depth.at, v0: old.depth.pace, D: RISE }, sunk);
      if (!card || turns) continue;
      const keel = swell(el, 'keel', 'stay', when(old.bottom)), why = el.querySelector('.why');
      if (Math.abs(grown) < .5) continue;
      for (const e of [...tail(el), keel]) run(e, 'tail', { p0: grown, D: SLIDE, wait }, slide);
      if (grown < 0) run(why, 'said', { p0: 0, p1: 1, D: 260, wait: wait + 230 }, (o) => ({ opacity: part(o).toFixed(3) }));
    }
    if (floor.parentNode && !moves.has(floor)) release();
    if (turns || lies()) swell(found, 'brim', turns ? (open ? 'come' : 'go') : 'stay', 0);
    if (!lies()) swell(found, 'keel', 'stay', turns ? 160 : 0);
  }
  hear(document, 'leave', settle);
  hear(window, 'resize', () => { if (lines.size) settle(); });
  box.tide = { sift, settle };
})();
