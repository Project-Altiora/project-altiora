(() => {
  const sky = document.querySelector('.sky');
  if (!sky || !sky.querySelector('.star')) return;
  const NS = 'http://www.w3.org/2000/svg', GAP = 8, REACH = 32, NIL = 1e4, EDGE = 12, NAME = '.star.named>.name', CLEAR = 8;
  const lying = matchMedia('(max-width:960px)'), trail = sky.querySelector('.trail'), wrap = sky.parentNode;
  const stars = [...sky.querySelectorAll('.star')].map((e, n) => ({ e, n, id: e.dataset.star, label: e.querySelector('.name'), x: +e.style.getPropertyValue('--x'), y: +e.style.getPropertyValue('--y'), size: parseFloat(e.style.getPropertyValue('--s')), hit: true, side: null }));
  const edges = new Map();
  let sought = false, over = null, room = null, links = [];
  const came = performance.getEntriesByType('navigation')[0];
  if (came && came.type === 'back_forward') sky.classList.add('still');

  function measure() {
    const flat = lying.matches, box = sky.getBoundingClientRect(), u = box.width / (flat ? 33.4 : 27), wide = document.documentElement.clientWidth, small = flat ? .8 : 1;
    const words = flat ? [] : [...wrap.children].filter((e) => e !== sky).map((e) => e.getBoundingClientRect()), first = document.dir === 'rtl';
    const from = words.length && !first ? Math.max(...words.map((b) => b.right)) + 16 : EDGE, to = words.length && first ? Math.min(...words.map((b) => b.left)) - 16 : wide - EDGE;
    room = { left: from - box.left, right: to - box.left, top: -14, bottom: box.height + 8, most: flat ? 3 : 6, crowd: flat ? 3 : 7 };
    for (const s of stars) {
      s.at = { x: box.width / 2 + (flat ? -s.y : s.x) * u, y: box.height / 2 - (flat ? s.x : s.y) * u };
      s.arm = s.size * small * .5;
      s.r = s.arm * .84;
      s.w = s.label.offsetWidth;
      s.h = s.label.offsetHeight;
    }
    const point = ([x, y]) => ({ x: box.width / 2 + (flat ? y : x) * u, y: box.height / 2 + (flat ? -x : y) * u });
    links = sky.querySelector('.figure>path').getAttribute('d').split('M').slice(1).flatMap((line) => {
      const n = line.match(/-?[\d.]+/g).map(Number), at = Array.from({ length: n.length / 2 }, (_, i) => point([n[2 * i], n[2 * i + 1]]));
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
  const disc = (s) => ({ left: s.at.x - s.r, right: s.at.x + s.r, top: s.at.y - s.r, bottom: s.at.y + s.r });

  function seat(s, taken, lines) {
    const { w, h, at, arm } = s, d = arm + GAP, k = d * .72;
    const kept = Math.min(Math.max(at.x - w / 2, room.left), room.right - w) - at.x;
    const spots = [[d, -h / 2], [-d - w, -h / 2], [-w / 2, d], [-w / 2, -d - h], [k, k - 4], [-k - w, k - 4], [k, -k - h + 4], [-k - w, -k - h + 4], [kept, d], [kept, -d - h]];
    let best = null;
    for (const [i, [x, y]] of spots.entries()) {
      const box = { left: at.x + x, right: at.x + x + w, top: at.y + y, bottom: at.y + y + h };
      let cost = i * .6;
      if (box.left < room.left || box.right > room.right || box.top < room.top || box.bottom > room.bottom || taken.some((t) => meet(t, box, 6))) continue;
      for (const o of stars) if (o !== s && meet(disc(o), box, o.hit ? 2 : -1)) cost += o.hit ? NIL : 5;
      for (const l of lines) if (crosses(l, box)) cost += 4;
      if (!best || cost < best.cost) best = { cost, x, y, box };
    }
    return best && best.cost < NIL ? best : null;
  }

  function name() {
    if (!room) measure();
    const shown = stars.filter((s) => s.hit), all = shown.length <= room.crowd, few = all ? shown.length : room.most;
    const first = over && !shown.slice(0, few).includes(over) ? [over] : [], lines = sought ? [...edges.values()].map((e) => e.line) : links, taken = [];
    const named = new Set();
    for (const s of [...first, ...shown.slice(0, few)]) {
      let spot = seat(s, taken, lines);
      if (!spot && s === over) {
        const x = Math.min(Math.max(s.at.x - s.w / 2, room.left), room.right - s.w), below = s.at.y + s.r + GAP + s.h < room.bottom;
        const y = below ? s.at.y + s.r + GAP : s.at.y - s.r - GAP - s.h;
        spot = { x: x - s.at.x, y: y - s.at.y, box: { left: x, right: x + s.w, top: y, bottom: y + s.h } };
      }
      if (!spot || (!all && s !== over && spot.cost > CLEAR)) continue;
      taken.push(spot.box);
      named.add(s);
      s.label.style.transform = `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px)`;
      s.label.dataset.side = spot.x + s.w < 0 ? 'left' : spot.x > 0 ? 'right' : 'middle';
    }
    for (const s of stars) {
      s.e.classList.toggle('named', named.has(s));
      s.e.classList.toggle('over', s === over);
    }
    sky.classList.toggle('near', !!over);
  }

  function join() {
    const left = sought ? stars.filter((s) => s.hit) : [], wanted = new Map();
    if (left.length > 1) {
      const tree = [Object.assign(left.shift(), { deep: 0 })], near = new Map(left.map((s) => [s, tree[0]]));
      const far = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
      while (near.size) {
        const [s, to] = [...near].reduce((a, b) => (far(...b) < far(...a) ? b : a));
        near.delete(s);
        s.deep = to.deep + 1;
        tree.push(s);
        wanted.set([s.n, to.n].sort((a, b) => a - b).join('-'), [to, s]);
        for (const [o, was] of near) if (far(o, s) < far(o, was)) near.set(o, s);
      }
    }
    for (const [key, edge] of edges) if (!wanted.has(key)) {
      edge.e.style.opacity = 0;
      setTimeout(() => edge.e.remove(), 200);
      edges.delete(key);
    }
    for (const [key, [a, b]] of wanted) if (!edges.has(key)) {
      const e = document.createElementNS(NS, 'line');
      for (const [k, v] of Object.entries({ x1: a.x, y1: -a.y, x2: b.x, y2: -b.y, pathLength: 1 })) e.setAttribute(k, v);
      e.style.setProperty('--late', Math.min(b.deep - 1, 7) * 34 + 'ms');
      trail.append(e);
      edges.set(key, { e, line: null, a, b });
    }
  }

  function show(ids) {
    sought = !!ids;
    for (const s of stars) {
      s.hit = !ids || ids.has(s.id);
      s.e.classList.toggle('hit', s.hit);
    }
    sky.classList.toggle('sought', sought);
    join();
    if (!room) measure();
    for (const edge of edges.values()) edge.line = [edge.a.at, edge.b.at];
    name();
  }

  const nearest = (e) => {
    const box = sky.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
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
  sky.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !room) return;
    const label = e.target.closest(NAME);
    point(label ? stars.find((s) => s.label === label) : nearest(e));
  }, { passive: true });
  sky.addEventListener('pointerleave', (e) => e.pointerType !== 'touch' && point(null));
  sky.addEventListener('click', (e) => {
    const label = e.target.closest(NAME), s = label ? stars.find((o) => o.label === label) : nearest(e);
    if (!s) return point(null);
    if (e.pointerType === 'touch' && !s.e.classList.contains('named')) {
      e.preventDefault();
      point(s);
    } else if (!s.e.contains(e.target)) {
      e.preventDefault();
      const { ctrlKey, metaKey, shiftKey } = e;
      s.e.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, ctrlKey, metaKey, shiftKey }));
    }
  });
  document.addEventListener('pointerdown', (e) => over && !sky.contains(e.target) && point(null), { passive: true });
  const anew = () => {
    room = null;
    measure();
    for (const edge of edges.values()) edge.line = [edge.a.at, edge.b.at];
    name();
  };
  new ResizeObserver(anew).observe(wrap);
  document.fonts.ready.then(anew);
  self.AltioraSky = { show };
})();
