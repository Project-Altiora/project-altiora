(() => {
  const cards = document.getElementById('cards'), none = document.getElementById('empty'), list = cards.parentNode, main = document.getElementById('main');
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const SWEEP = 250, GLIDE = 230, SINK = 100, RISE = 180, AHEAD = 60, BEHIND = 24, NEAR = 70, FAR = .45, DROP = 16, MOST = 3;
  const SOFT = 'cubic-bezier(.33,1,.68,1)', when = (part) => GLIDE * (1 - Math.cbrt(1 - Math.min(.85, Math.max(0, part))));
  const moving = new Map(), ghosts = new Map(), stages = [];
  let turns = 0;
  document.head.append(Object.assign(document.createElement('style'), { textContent: /*STYLE*/'' }));

  const seen = (r) => r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  const rows = () => [...cards.children, none].filter((r) => !r.hidden && seen(r.getBoundingClientRect()));
  const lines = (row) => [...row.children].map((e, i) => ({ e, i, r: e.getBoundingClientRect() })).filter((l) => seen(l.r));

  function look() {
    const was = new Map();
    const note = (card, row, copy) => {
      const states = new Map(lines(row).map(({ e, i, r }) => [i, { top: r.top, bottom: r.bottom, light: copy && !moving.has(e) ? 1 : +getComputedStyle(e).opacity }]));
      was.set(card, { box: row.getBoundingClientRect(), states, copy, late: !copy || [...row.children].some((e) => moving.has(e)) });
    };
    for (const [card, ghost] of ghosts) note(card, ghost, null);
    for (const row of rows()) note(row, row, row.cloneNode(true));
    return was;
  }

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
    return svg;
  }

  function stage(top, high) {
    const box = document.createElement('div'), frame = list.getBoundingClientRect(), out = Math.min(28, frame.left, document.documentElement.clientWidth - frame.right);
    box.className = 'tide';
    box.inert = true;
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = `left:${-out}px;width:${frame.width + 2 * out}px;top:${top - frame.top}px;height:${high}px`;
    list.append(box);
    const it = { box, top, left: frame.left - out, width: frame.width + 2 * out, busy: 0 };
    stages.push(it);
    if (stages.length > MOST) drain(stages[0]);
    return it;
  }
  function drain(it) {
    it.box.remove();
    stages.splice(stages.indexOf(it), 1);
    for (const [card, ghost] of ghosts) if (!ghost.isConnected) ghosts.delete(card);
  }
  function hold(it, motion, after) {
    it.busy++;
    motion.onfinish = () => {
      if (after) after();
      if (!--it.busy && it.box.isConnected) drain(it);
    };
  }

  function move(e, from, to, options) {
    const motion = e.animate([from, to], { fill: 'backwards', easing: SOFT, ...options });
    moving.set(e, motion);
    motion.onfinish = () => moving.get(e) === motion && moving.delete(e);
  }

  function turn(change, before) {
    if (calm.matches || document.hidden) return change();
    if (before) before();
    const was = look();
    for (const motion of moving.values()) motion.cancel();
    moving.clear();
    change();
    const now = rows(), top = Math.max(0, cards.getBoundingClientRect().top), high = Math.min(innerHeight, main.getBoundingClientRect().bottom) - top;
    if (high < 80) return;
    const reach = (y) => Math.max(0, y - top) / high * SWEEP, it = stage(top, high);
    const away = [...was].filter(([card]) => !now.includes(card)).map(([, old]) => old.box);
    const plan = now.map((row) => {
      const old = was.get(row), box = row.getBoundingClientRect(), by = old ? old.box.top - box.top : 0;
      const whole = old && [old.box, box].every((b) => b.top > top - 24 && b.bottom < top + high + 24);
      const blocked = by < 0 && away.some((b) => b.top < box.bottom && b.bottom > old.box.bottom);
      const glides = !!old && row !== none && (old.late || Math.abs(by) <= NEAR || (whole && !blocked && Math.abs(by) < FAR * high));
      return { row, old, box, by, glides, start: !glides || old.late || by < 0 ? 0 : reach(old.box.top) + (by > NEAR ? BEHIND : 0) };
    });
    const sinking = [], leaves = (state) => Math.max(0, reach((state.top + state.bottom) / 2) - AHEAD);
    for (const [card, old] of was) {
      const p = plan.find((q) => q.row === card);
      if (!old.copy || (card === none && p)) continue;
      const kept = p && p.glides ? lines(card).map((l) => l.i) : [];
      old.left = new Set([...old.states.keys()].filter((i) => !kept.includes(i)));
      for (const i of old.left) sinking.push({ ...old.states.get(i), gone: leaves(old.states.get(i)) + SINK * .85 });
    }
    for (const [n, { row, old, box, by, glides, start }] of plan.entries()) {
      if (row === none && old && old.copy) continue;
      const above = plan.slice(0, n).reverse().find((p) => p.glides && p.by > NEAR), below = plan.slice(n + 1).find((p) => p.glides && p.by < -NEAR);
      let fresh = !old;
      for (const { e, i, r } of lines(row)) {
        const state = old && old.states.get(i);
        if (glides && state) {
          const shift = state.top - r.top;
          if (Math.abs(shift) >= 1 || state.light < 1) move(e, { translate: `0 ${shift.toFixed(1)}px`, opacity: state.light }, { translate: '0 0', opacity: 1 }, { duration: GLIDE, delay: start });
          continue;
        }
        fresh = true;
        let wait = sinking.reduce((t, s) => s.top < r.bottom && s.bottom > r.top ? Math.max(t, s.gone) : t, old && old.late ? 0 : reach(r.top) + BEHIND);
        if (glides && old && !old.late) wait = Math.max(wait, start + 50);
        if (above && above.old.box.bottom > r.top) wait = Math.max(wait, above.start + when((above.old.box.bottom - r.top) / above.by));
        if (below && below.old.box.top < r.bottom) wait = Math.max(wait, when((r.bottom - below.old.box.top) / -below.by));
        move(e, { translate: `0 ${DROP}px`, opacity: state && !old.copy ? state.light : 0 }, { translate: '0 0', opacity: 1 }, { duration: RISE, delay: wait });
      }
      if (fresh || by) move(row, { borderBottomColor: 'transparent' }, {}, { duration: SINK, delay: reach(box.bottom) });
    }
    for (const [card, old] of was) {
      const p = plan.find((q) => q.row === card);
      if (!old.copy) {
        if (p) {
          ghosts.get(card).remove();
          ghosts.delete(card);
        }
        continue;
      }
      if (!old.left || !old.left.size) continue;
      const ghost = old.copy;
      for (const e of [ghost, ...ghost.querySelectorAll('[id]')]) e.removeAttribute('id');
      ghost.style.cssText = `top:${old.box.top - top}px;left:${old.box.left - it.left}px;width:${old.box.width}px`;
      it.box.append(ghost);
      if (!p) ghosts.set(card, ghost);
      [...ghost.children].forEach((e, i) => {
        if (!old.left.has(i)) return e.style.setProperty('visibility', 'hidden');
        const state = old.states.get(i);
        hold(it, e.animate([{ opacity: state.light, translate: '0 0' }, { opacity: 0, translate: `0 ${DROP}px` }], { duration: SINK, delay: leaves(state), easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'both' }));
      });
      ghost.animate({ borderBottomColor: 'transparent' }, { duration: SINK, delay: p && p.glides ? 0 : Math.max(0, reach(old.box.bottom) - AHEAD), fill: 'both' });
    }
    const tall = Math.min(230, high * .4), water = wave(it.width, tall, turns++ * 1.7);
    water.style.top = -tall + 'px';
    it.box.append(water);
    hold(it, water.animate({ translate: ['-14px 20px', `14px ${high + tall + 20}px`] }, { duration: SWEEP * (high + tall) / high }), () => water.remove());
  }
  self.AltioraTide = turn;
})();
