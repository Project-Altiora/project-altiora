(() => {
  const chart = document.querySelector('.chart'), field = document.querySelector('.seek-line');
  if (!chart || !field || !chart.querySelector('.star')) return;
  const GAP = 9, REACH = 34, NIL = 1e4, EDGE = 12, NAME = '.star.named>.name', CLEAR = 8;
  const thread = chart.querySelector('.thread'), dial = chart.querySelector('.dial'), wrap = chart.parentNode, still = matchMedia('(prefers-reduced-motion: reduce)');
  const stars = [...chart.querySelectorAll('.star')].map((e, n) => ({ e, n, id: e.dataset.star, disc: e.querySelector('b'), label: e.querySelector('.name'), x: +e.style.getPropertyValue('--x'), y: +e.style.getPropertyValue('--y'), hit: true, w: 0, h: 0, slim: 0, low: 0 }));
  const edges = new Map(), ink = document.createRange();
  let sought = false, over = null, room = null, links = [], total = stars.length, was = '', finger = false, last = 0, timer = 0, seen = true, due = null;

  function measure() {
    const box = chart.getBoundingClientRect(), u = box.width / 43.2, line = field.getBoundingClientRect(), wide = document.documentElement.clientWidth, rtl = document.dir === 'rtl';
    const beside = line.right < box.left + box.width / 2 || line.left > box.right - box.width / 2;
    const words = beside ? [...wrap.children].filter((e) => e !== chart).map((e) => e.getBoundingClientRect()) : [];
    const from = words.length && !rtl ? Math.max(...words.map((b) => b.right)) + 14 : EDGE, to = words.length && rtl ? Math.min(...words.map((b) => b.left)) - 14 : wide - EDGE;
    room = { x: box.width / 2, y: box.height / 2, left: from - box.left, right: to - box.left, top: beside ? -20 : 4, bottom: box.height + (beside ? 20 : -4), most: beside ? 5 : 3, crowd: beside ? 7 : 4, start: { x: (rtl ? line.left : line.right) - box.left, y: line.bottom - 1 - box.top } };
    for (const s of stars) {
      s.at = { x: box.width / 2 + s.x * u, y: box.height / 2 - s.y * u };
      s.arm = s.disc.offsetWidth / 2;
      s.r = s.arm * .8;
    }
    const point = ([x, y]) => ({ x: box.width / 2 + x * u, y: box.height / 2 + y * u });
    links = chart.querySelector('.figure').getAttribute('d').split('M').slice(1).flatMap((run) => {
      const n = run.match(/-?[\d.]+/g).map(Number), at = Array.from({ length: n.length / 2 }, (_, i) => point([n[2 * i], n[2 * i + 1]]));
      return at.slice(1).map((b, i) => [at[i], b]);
    });
  }

  const crosses = ([a, b], r) => {
    let from = 0, to = 1;
    for (const [p, d, low, high] of [[a.x, b.x - a.x, r.left, r.right], [a.y, b.y - a.y, r.top, r.bottom]]) {
      if (Math.abs(d) < .01) {
        if (p < low || p > high) return false;
        continue;
      }
      const one = (low - p) / d, two = (high - p) / d;
      from = Math.max(from, Math.min(one, two));
      to = Math.min(to, Math.max(one, two));
    }
    return from < to;
  };
  const meet = (a, b, by = 0) => a.left < b.right + by && a.right > b.left - by && a.top < b.bottom + by && a.bottom > b.top - by;
  const round = (s) => ({ left: s.at.x - s.r, right: s.at.x + s.r, top: s.at.y - s.r, bottom: s.at.y + s.r });

  function seat(s, taken, lines, short) {
    const { at, arm } = s, w = short ? s.slim : s.w, h = short ? s.low : s.h, d = arm + GAP, k = d * .72;
    const kept = Math.min(Math.max(at.x - w / 2, room.left), room.right - w) - at.x;
    const spots = [[d, -h / 2], [-d - w, -h / 2], [-w / 2, d], [-w / 2, -d - h], [k, k - 4], [-k - w, k - 4], [k, -k - h + 4], [-k - w, -k - h + 4], [kept, d], [kept, -d - h], [d, 4 - h], [d, -4], [-d - w, 4 - h], [-d - w, -4]];
    let best = null;
    for (const [i, [x, y]] of spots.entries()) {
      const box = { left: at.x + x, right: at.x + x + w, top: at.y + y, bottom: at.y + y + h };
      const dx = Math.max(box.left - room.x, room.x - box.right, 0), dy = Math.max(box.top - room.y, room.y - box.bottom, 0), wx = Math.max(room.x - box.left, box.right - room.x), wy = Math.max(room.y - box.top, box.bottom - room.y);
      let cost = i * .3;
      if (Math.hypot(wx, wy) > room.x * .985 && Math.hypot(dx, dy) < room.x * 1.08) continue;
      if (box.left < room.left || box.right > room.right || box.top < room.top || box.bottom > room.bottom || taken.some((t) => meet(t, box, 6))) continue;
      for (const o of stars) if (o !== s && meet(round(o), box, o.hit ? 2 : -1)) cost += o.hit ? NIL : 5;
      for (const l of lines) if (crosses(l, box)) cost += 4;
      if (!best || cost < best.cost) best = { cost, x, y, box };
    }
    return best && best.cost < NIL ? best : null;
  }

  function name() {
    if (!room) measure();
    const shown = stars.filter((s) => s.hit), all = shown.length <= room.crowd, few = all ? shown.length : room.most;
    const lines = sought ? [...edges.values()].map((e) => [e.a, e.b]) : links, taken = [], named = new Set(), asked = [...new Set([...(over ? [over] : []), ...shown.slice(0, all ? few : 40)])];
    const fresh = asked.filter((s) => !s.w);
    for (const s of fresh) { s.label.style.width = ''; s.label.classList.remove('short'); s.e.classList.add('named'); }
    for (const s of fresh) [s.slim, s.w] = [...s.label.children].map((el) => { ink.selectNodeContents(el); return Math.ceil(ink.getBoundingClientRect().width) + 14; }).map((w, i, all) => (i ? Math.max(...all) : w));
    for (const s of fresh) s.label.style.width = s.w + 'px';
    for (const s of fresh) { s.h = s.label.offsetHeight; s.low = s.label.firstElementChild.offsetHeight + 4; }
    for (const s of asked) {
      if (named.size >= few && s !== over) break;
      const short = !all && !sought && s !== over;
      let spot = seat(s, taken, lines, short);
      if (!spot && s === over) {
        const x = Math.min(Math.max(s.at.x - s.w / 2, room.left), room.right - s.w), below = s.at.y + s.r + GAP + s.h < room.bottom;
        const y = below ? s.at.y + s.r + GAP : s.at.y - s.r - GAP - s.h;
        spot = { x: x - s.at.x, y: y - s.at.y, box: { left: x, right: x + s.w, top: y, bottom: y + s.h } };
      }
      if (!spot || (!all && s !== over && spot.cost > CLEAR)) continue;
      taken.push(spot.box);
      named.add(s);
      s.label.classList.toggle('short', short);
      s.label.style.width = (short ? s.slim : s.w) + 'px';
      s.label.style.transform = `translate(${Math.round(spot.x)}px,${Math.round(spot.y)}px)`;
      s.label.dataset.side = spot.x + (short ? s.slim : s.w) <= 0 ? 'left' : spot.x > 0 ? 'right' : 'middle';
    }
    for (const s of stars) {
      s.e.classList.toggle('named', named.has(s));
      s.e.classList.toggle('over', s === over);
    }
    chart.classList.toggle('near', !!over);
  }

  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function route(hits) {
    const left = [...hits], way = [];
    let at = room.start;
    while (left.length) {
      const next = left.reduce((a, b) => (far(b.at, at) < far(a.at, at) ? b : a));
      left.splice(left.indexOf(next), 1);
      way.push(next);
      at = next.at;
    }
    const spot = (i) => (i < 0 ? room.start : way[i].at);
    for (let again = true, turns = 0; again && turns < 12; turns++) {
      again = false;
      for (let i = 0; i < way.length - 1; i++) for (let k = i + 1; k < way.length; k++) {
        const gain = far(spot(i - 1), spot(i)) + (k + 1 < way.length ? far(spot(k), spot(k + 1)) : 0) - far(spot(i - 1), spot(k)) - (k + 1 < way.length ? far(spot(i), spot(k + 1)) : 0);
        if (gain > .5) {
          way.splice(i, k - i + 1, ...way.slice(i, k + 1).reverse());
          again = true;
        }
      }
    }
    return way;
  }
  const lay = ({ a, b }, k) => `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) rotate(${Math.atan2(b.y - a.y, b.x - a.x).toFixed(4)}rad) scaleX(${k.toFixed(4)})`;
  function spin(way, quick) {
    const wanted = new Map(), stops = way.map((s) => s.at), late = new Map();
    let sum = 0, before = room.start, last = 'q';
    way.forEach((s, i) => {
      const key = [last, s.id].sort().join('>');
      wanted.set(key, { a: before, b: s.at, from: sum, to: sum += far(before, s.at), star: s });
      before = s.at;
      last = s.id;
    });
    for (const [key, edge] of edges) if (!wanted.has(key)) {
      edge.e.animate({ opacity: [1, 0] }, { duration: quick ? 0 : 140, fill: 'forwards' }).finished.then(() => edge.e.remove(), () => edge.e.remove());
      edges.delete(key);
    }
    const T = quick ? 0 : 420 + 560 * Math.min(1, sum / (room.right - room.left + 900)), when = (length) => 1 - Math.cbrt(1 - Math.min(1, length / (sum || 1)));
    for (const [key, edge] of wanted) {
      const had = edges.get(key);
      if (had) {
        late.set(edge.star, 0);
        continue;
      }
      const e = document.createElement('i'), t0 = when(edge.from), t1 = when(edge.to), span = Math.max(.001, t1 - t0);
      e.style.width = far(edge.a, edge.b).toFixed(1) + 'px';
      e.style.transform = lay(edge, 1);
      thread.append(e);
      edges.set(key, { e, ...edge });
      if (T) e.animate(Array.from({ length: 9 }, (_, i) => { const t = t0 + span * i / 8, p = (1 - (1 - t) ** 3) * sum; return { transform: lay(edge, Math.min(1, Math.max(.0001, (p - edge.from) / (edge.to - edge.from || 1)))) }; }), { duration: Math.max(16, span * T), delay: t0 * T, fill: 'backwards' });
      late.set(edge.star, t1 * T);
    }
    return late;
  }

  function light(late) {
    for (const s of stars) {
      s.e.style.setProperty('--late', Math.round(late.get(s) || 0) + 'ms');
      s.e.classList.toggle('hit', sought && s.hit);
      s.e.classList.toggle('dim', !s.hit);
    }
  }
  function show(ids, count = total) {
    const key = ids ? [...ids].sort().join() : '*', now = performance.now(), quick = !was || still.matches, hasty = now - last < 300 && !quick;
    if (key === was && room) return;
    was = key;
    last = now;
    sought = !!ids;
    if (!room) measure();
    for (const s of stars) s.hit = !ids || ids.has(s.id);
    chart.classList.toggle('sought', sought);
    dial.style.rotate = sought ? (-60 * (1 - ids.size / count)).toFixed(2) + 'deg' : '';
    if (over && !over.hit) over = null;
    due = () => {
      clearTimeout(timer);
      if (!due || !chart.isConnected) return;
      due = null;
      light(spin(sought ? route(stars.filter((s) => s.hit)) : [], quick || !seen));
      name();
    };
    clearTimeout(timer);
    if (!seen) return void (timer = setTimeout(due, 1400));
    if (!hasty) return due();
    light(new Map());
    for (const s of stars) if (!s.hit) s.e.classList.remove('named');
    timer = setTimeout(due, 140);
  }

  const nearest = (e) => {
    const box = chart.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    let best = null, least = REACH;
    for (const s of stars) {
      const d = Math.hypot(s.at.x - x, s.at.y - y) + (s.hit ? 0 : 12);
      if (d < least) [best, least] = [s, d];
    }
    return best;
  };
  const point = (s) => {
    if (s === over) return;
    over = s;
    name();
  };
  chart.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !room) return;
    const label = e.target.closest(NAME);
    point(label ? stars.find((s) => s.label === label) : nearest(e));
  }, { passive: true });
  chart.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && point(null));
  chart.addEventListener('click', (e) => {
    const label = e.target.closest(NAME), s = label ? stars.find((o) => o.label === label) : nearest(e);
    if (!s) return point(null);
    if (finger && !s.e.classList.contains('named')) {
      e.preventDefault();
      point(s);
    } else if (!s.e.contains(e.target)) {
      e.preventDefault();
      const { ctrlKey, metaKey, shiftKey } = e;
      s.e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, ctrlKey, metaKey, shiftKey }));
    }
  });
  hear(document, 'pointerdown', (e) => {
    finger = e.pointerType === 'touch';
    if (over && !chart.contains(e.target)) point(null);
  }, { passive: true, capture: true });
  const anew = () => {
    room = null;
    for (const s of stars) s.w = 0;
    for (const { e } of edges.values()) e.remove();
    edges.clear();
    measure();
    if (sought) spin(route(stars.filter((s) => s.hit)), true);
    name();
  };
  new ResizeObserver(anew).observe(wrap);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && due) due(); }).observe(chart);
  setTimeout(() => chart.classList.remove('fresh'), 2600);
  chart.stars = { show };
})();
