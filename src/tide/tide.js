(() => {
  const cards = document.getElementById('cards'), none = document.getElementById('empty'), list = cards.parentNode, notes = list.querySelector('.notes'), main = document.getElementById('main');
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const SWEEP = 250, GLIDE = 230, SINK = 100, RISE = 180, AHEAD = 60, BEHIND = 24, NEXT = 40, NEAR = 70, FAR = .45, DROP = 16, ROOM = 80, MOST = 3;
  const SOFT = 'cubic-bezier(.33,1,.68,1)', HEAVY = 'cubic-bezier(.4,0,.8,.6)';
  const moving = new Map(), ghosts = new Map(), stages = [];
  let turns = 0;
  document.head.append(Object.assign(document.createElement('style'), { textContent: /*STYLE*/'' }));

  function read(row) {
    const lines = new Map();
    [...row.children].forEach((e, i) => {
      const { top, bottom } = e.getBoundingClientRect(), style = getComputedStyle(e);
      if (style.visibility !== 'hidden' && bottom > top && bottom > 0 && top < innerHeight) lines.set(i, { e, top, bottom, light: +style.opacity, drift: parseFloat(String(style.translate).split(' ')[1]) || 0 });
    });
    const box = row.getBoundingClientRect(), drift = lines.size ? [...lines.values()][0].drift : 0;
    return { row, lines, box, seen: { top: box.top + drift, bottom: box.bottom + drift }, rim: getComputedStyle(row).borderBottomColor };
  }
  const shown = () => [...cards.children, none, notes].filter((row) => !row.hidden).map(read).filter((r) => r.lines.size);
  const left = (e) => e.getAnimations().reduce((t, m) => Math.max(t, m.effect.getComputedTiming().endTime - m.currentTime), 0);
  const above = (a, b) => a.bottom <= b.top + DROP;
  const alike = (a, b) => Math.abs(a.bottom - a.top - b.bottom + b.top) < 3;
  const when = (part) => GLIDE * (1 - Math.cbrt(1 - Math.min(.96, Math.max(0, part))));

  function wave(width, tall, swing) {
    const NS = 'http://www.w3.org/2000/svg', id = 'tide' + turns, long = Math.min(74, 30 + width * .05), svg = document.createElementNS(NS, 'svg');
    const line = (lag, high, shift) => Array.from({ length: 65 }, (_, i) => {
      const x = width * i / 64, t = x / long + shift + swing;
      return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + (tall - 8 - lag - high * (.62 * Math.abs(Math.sin(t)) + .28 * Math.sin(t * 2.3 + 1.1) + .16 * Math.sin(t * 4.1))).toFixed(1);
    }).join('');
    const crest = line(0, 20, .4), soft = Math.min(46, width * .05) / width;
    const stop = (at, colour, light = 1) => `<stop offset="${at}" stop-color="${colour}" stop-opacity="${light}"/>`;
    const trace = (d, colour, wide, light, low = 0) => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${wide}" stroke-opacity="${light}" transform="translate(0 ${low})"/>`;
    svg.setAttribute('width', width);
    svg.setAttribute('height', tall);
    svg.innerHTML = `<linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1">${stop(0, '#e7b9c9', 0)}${stop(.55, '#e7b9c9', .26)}${stop(1, '#8d84cf', .38)}</linearGradient>`
      + `<linearGradient id="${id}b">${stop(0, '#000')}${stop(soft, '#fff')}${stop(1 - soft, '#fff')}${stop(1, '#000')}</linearGradient>`
      + `<mask id="${id}c" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${tall + 20}"><rect width="${width}" height="${tall + 20}" fill="url(#${id}b)"/></mask>`
      + `<g mask="url(#${id}c)"><path d="${crest}L${width} 0L0 0Z" fill="url(#${id}a)"/>${trace(crest, '#4b3a78', 9, .1, 4)}${trace(crest, '#4b3a78', 4, .16, 2.5)}`
      + `${trace(line(24, 17, 1.3), '#fff', 1.4, .5)}${trace(line(58, 14, 2.2), '#fff', 1, .32)}${trace(crest, '#fff', 7, .42)}${trace(crest, '#fffdf6', 2.6, .98)}</g>`;
    svg.style.top = -tall + 'px';
    return svg;
  }

  function stage(top, high) {
    const box = document.createElement('div'), frame = list.getBoundingClientRect(), out = Math.min(28, frame.left, document.documentElement.clientWidth - frame.right);
    const it = { box, left: frame.left - out, width: frame.width + 2 * out };
    box.className = 'tide';
    box.inert = true;
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = `left:${-out}px;width:${it.width}px;top:${top - frame.top}px;height:${high}px`;
    list.append(box);
    stages.push(it);
    if (stages.length > MOST) drain(stages[0]);
    return it;
  }
  function drain(it) {
    if (!stages.includes(it)) return;
    it.box.remove();
    stages.splice(stages.indexOf(it), 1);
    for (const ghost of ghosts.keys()) if (!ghost.isConnected) ghosts.delete(ghost);
  }

  function move(e, from, to, options) {
    const motion = e.animate([from, to], { fill: 'backwards', easing: SOFT, ...options });
    moving.set(e, motion);
    motion.onfinish = () => moving.get(e) === motion && moving.delete(e);
  }

  function turn(change, before) {
    if (calm.matches || document.hidden) return change();
    if (before) before();
    const was = shown().map((old) => ({ ...old, copy: old.row.cloneNode(true) })), under = [...ghosts].map(([ghost, card]) => ({ ...read(ghost), card }));
    for (const motion of moving.values()) motion.cancel();
    moving.clear();
    change();
    const now = shown(), top = Math.max(0, cards.getBoundingClientRect().top), high = Math.min(innerHeight, main.getBoundingClientRect().bottom) - top;
    if (high < ROOM) return [...stages].forEach(drain);

    const reach = (y) => Math.max(0, y - top) / high * SWEEP, inside = (b) => b.top > top - 24 && b.bottom < top + high + 24;
    for (const p of now) {
      const old = p.old = was.find((o) => o.row === p.row) || [...under].reverse().find((o) => o.card === p.row);
      p.by = old ? old.seen.top - p.box.top : 0;
      p.far = Math.abs(p.by);
      p.rests = p.row === none && !!old && !!old.copy && [...old.lines.values()].every((l) => l.light === 1);
    }
    const near = now.filter((p) => p.old && (p.row !== none || p.old.copy) && (p.far <= NEAR || (p.far < FAR * high && inside(p.old.seen) && inside(p.box)))).sort((a, b) => a.far - b.far);
    const steady = near.reduce((kept, p) => kept.some((q) => !(p.box.top < q.box.top ? above(p.old.seen, q.old.seen) : above(q.old.seen, p.old.seen))) ? kept : [...kept, p], []);
    const stuck = was.filter((old) => !steady.some((p) => p.old === old)).map((old) => old.seen), sinking = [];
    for (const p of [...now].reverse()) {
      p.glides = steady.includes(p) && (p.far <= NEAR || p.by > 0 || !stuck.some((b) => b.top < p.box.bottom && b.bottom > p.old.seen.bottom));
      p.kept = new Set([...p.lines.keys()].filter((i) => p.glides && p.old.lines.has(i) && alike(p.old.lines.get(i), p.lines.get(i))));
      if (p.old && !p.glides) stuck.push(p.old.seen);
    }
    for (const old of under) {
      if (now.some((p) => p.old === old && p.glides)) {
        old.row.remove();
        ghosts.delete(old.row);
      } else for (const line of old.lines.values()) sinking.push({ ...line, gone: left(line.e) });
    }
    for (const old of was) {
      const p = now.find((q) => q.old === old);
      old.sinks = p && p.rests ? [] : [...old.lines].filter(([i, line]) => line.top < top + high && !(p && p.kept.has(i)));
      let last = Infinity;
      for (const [, line] of old.sinks) {
        line.leaves = last = line.light < 1 ? 0 : Math.max(0, Math.min(last + NEXT, reach((line.top + line.bottom) / 2) - AHEAD));
        sinking.push({ ...line, gone: line.leaves + SINK });
      }
    }
    const clear = (from, to) => sinking.reduce((t, s) => s.top < to && s.bottom + DROP > from ? Math.max(t, s.gone) : t, 0);

    const going = [], coming = [], standing = [];
    for (const p of now) {
      if (p.rests) continue;
      for (const [i, line] of p.lines) {
        const { top: from, light } = p.kept.has(i) ? p.old.lines.get(i) : { light: 0 };
        if (light < .1) {
          coming.push({ ...line, due: p.kept.has(i) ? 0 : reach(line.top) + BEHIND });
          continue;
        }
        const by = from - line.top, high = line.bottom - line.top;
        standing.push(line.top);
        if (Math.abs(by) >= 1 || light < 1) going.push({ e: line.e, by, light, high, from, low: Math.min(from, line.top), end: Math.max(from, line.top) + high, due: light < 1 ? 0 : reach(p.old.seen.top) + (by > NEAR ? BEHIND : 0) });
      }
      if (p.kept.size < p.lines.size || p.far > 1) move(p.row, { borderBottomColor: 'transparent' }, {}, { duration: SINK, delay: reach(p.box.bottom) });
    }
    going.sort((a, b) => a.by < 0 !== b.by < 0 ? a.by - b.by : a.by < 0 ? b.from - a.from : a.from - b.from);
    for (const [n, g] of going.entries()) {
      g.start = Math.max(g.due, clear(g.low, g.end));
      for (const q of going.slice(0, n)) if (q.by < 0 === g.by < 0 && q.from < g.end && q.from + q.high > g.low) g.start = Math.max(g.start, q.start);
      move(g.e, { translate: `0 ${g.by.toFixed(1)}px`, opacity: g.light }, { translate: '0 0', opacity: 1 }, { duration: GLIDE, delay: g.start });
    }
    for (const c of coming) {
      c.start = Math.max(c.due, clear(c.top, c.bottom + DROP));
      for (const g of going) if (Math.abs(g.by) >= 1 && g.low < c.bottom + DROP && g.end > c.top) c.start = Math.max(c.start, g.start + when((g.by < 0 ? c.bottom + DROP / 2 - g.from : g.from + g.high - c.top) / Math.abs(g.by)));
    }
    for (const c of coming.sort((a, b) => a.start - b.start)) {
      const room = standing.reduce((least, y) => y < c.top ? least : Math.min(least, Math.max(0, y - c.bottom)), DROP);
      move(c.e, { translate: `0 ${room}px`, opacity: 0 }, { translate: '0 0', opacity: 1 }, { duration: RISE, delay: c.start });
      standing.push(c.top);
    }

    const it = stage(top, high), tall = Math.min(230, high * .4), water = wave(it.width, tall, turns++ * 1.7);
    let end = SWEEP * (high + tall) / high;
    for (const { row, box, rim, lines, sinks, copy } of was) {
      if (!sinks.length) continue;
      for (const e of [copy, ...copy.querySelectorAll('[id]')]) e.removeAttribute('id');
      copy.style.cssText = `top:${box.top - top}px;left:${box.left - it.left}px;width:${box.width}px`;
      it.box.append(copy);
      ghosts.set(copy, row);
      [...copy.children].forEach((e, i) => {
        if (!sinks.some(([k]) => k === i)) return e.style.setProperty('visibility', 'hidden');
        const { light, drift, leaves } = lines.get(i);
        e.animate([{ opacity: light, translate: `0 ${drift}px` }, { opacity: 0, translate: `0 ${drift + DROP * light}px` }], { duration: SINK, delay: leaves, easing: HEAVY, fill: 'both' });
        end = Math.max(end, leaves + SINK);
      });
      copy.animate({ borderBottomColor: [rim, 'transparent'] }, { duration: SINK, delay: sinks.length < lines.size ? 0 : Math.max(0, reach(box.bottom) - AHEAD), fill: 'both' });
    }
    it.box.append(water);
    water.animate({ translate: ['-14px 20px', `14px ${high + tall + 20}px`] }, SWEEP * (high + tall) / high);
    it.box.animate([], end).onfinish = () => drain(it);
  }
  self.AltioraTide = turn;
})();
