function createSheet(host, peek, ready = () => {}) {
  const root = document.documentElement, layer = document.createElement('div'), crest = host.querySelector('.brand'), slim = matchMedia('(max-width: 1020px), (max-height: 500px)');
  const swing = createSwing((e, now) => stand(shape(e, now))), PAGE = /\/opportunities\/([^/]+)\/$/;
  let state = 'off', W = 0, H = 0, from = null, goal = null, gone = null, turn = 0;
  layer.className = 'cover slip';
  layer.setAttribute('aria-hidden', 'true');
  const paper = put(layer, 's-paper'), words = put(layer, 's-words'), wake = put(layer, 's-wake s-low'), foot = put(layer, 's-foot'), night = put(layer, 's-night'), surf = put(layer, 's-wake'), grounds = [ground('#f6ecdc'), ground('#0b0a2a')];
  host.append(layer);

  const id = (url) => (PAGE.exec(url.pathname) || [])[1], page = (n, y = 0) => ({ l: 0, t: Math.max(-y, -n - 60), r: W, b: H + 2, n: Math.max(n - y, -60) });
  const opens = (link) => !!link && !!link.closest('.opp,.star,[data-step]') && !!id(new URL(link.href));
  function mate(kept, { link }, url) {
    const name = id(url), all = name && link && link.closest('.opp,.star') ? kept.nodes.flatMap((n) => [...n.querySelectorAll('.opp a,.star')]).filter((a) => id(new URL(a.href, kept.url)) === name) : [];
    return all.find((a) => a.matches('.star') === link.matches('.star')) || all[0] || null;
  }
  function beyond(step, url) {
    const list = (window.altioraList || []).map((row) => row[0]), at = list.indexOf(id(url)), got = at < 0 && peek(url), a = got && got.nodes.map((n) => n.querySelector(`.pager [data-step="${step}"][href]`)).find(Boolean), next = list[at + (step === 'next' ? 1 : -1)];
    return at < 0 ? a && new URL(a.getAttribute('href'), url) : next && new URL(`../${next}/`, url);
  }
  function measure() {
    W = root.clientWidth;
    H = layer.offsetHeight || innerHeight;
    for (const el of [paper, night]) el.style.height = H + 'px';
  }
  function lair(link) {
    if (link.dataset.step) return link.dataset.step === 'next' ? { l: 0, t: H, r: W, b: H + 2, n: H + 2, up: true } : { l: 0, t: -2, r: W, b: 0, n: 0 };
    if (link.matches('.star')) {
      const { left, top } = link.getBoundingClientRect();
      return { l: left, t: top - 1, r: left, b: top + 1, n: top - 1, star: true };
    }
    const { left, top, right, bottom } = link.closest('.opp').getBoundingClientRect();
    return { l: left, t: top - 2, r: right, b: bottom, n: top };
  }
  function tall(link) {
    const next = peek(new URL(link.href)), known = next && next.nodes.map((n) => (n.matches('.page-head') ? n : n.querySelector('.page-head'))).find(Boolean), head = (known || document.querySelector('.page-head')).cloneNode(true), box = document.createElement('div');
    if (!known) {
      const card = document.getElementById('o-' + id(new URL(link.href))), say = (s, text) => { const el = head.querySelector(s); if (el && text) el.textContent = text; };
      head.className = 'page-head';
      for (const el of head.querySelectorAll('.seek,.chart')) el.remove();
      say('.page-title', card ? card.querySelector('h3').textContent : link.textContent);
      say('.lede', card && card.querySelector('.sum').textContent);
      if (!head.querySelector('.pager')) head.querySelector('.wrap').append(Object.assign(document.createElement('nav'), { className: 'pager', innerHTML: '<a></a>' }));
    }
    for (const el of head.querySelectorAll('[id]')) el.removeAttribute('id');
    box.style.cssText = 'position:absolute;left:0;top:0;width:100%;visibility:hidden;pointer-events:none';
    box.setAttribute('aria-hidden', 'true');
    box.append(head);
    document.body.append(box);
    const { height } = box.getBoundingClientRect();
    box.remove();
    return height;
  }

  function shape(e, now) {
    const k = goal.next ? soft(part((now - goal.t0) / (goal.t1 - goal.t0))) : 0, q = 4 * part(e) * (1 - part(e)), out = { q };
    for (const n of 'ltrbn') out[n] = mix(from[n], goal.next ? mix(goal.now[n], goal.next[n], k) : goal.now[n], !from.star ? e : 'lr'.includes(n) ? 1 - (1 - part(e * 2.4)) ** 2 : Math.max(0, e * 1.1 - .1));
    out.p = from.up ? out.t - 38 * q : Math.max(out.t, out.n - 1);
    return out;
  }
  const box = (x, y, w, h) => `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${w.toFixed(5)},${h.toFixed(5)})`;
  function stand({ q, l, t, r, b, n, p }) {
    const w = (r - l) / W;
    return [[paper, box(l, p, w, (b - p) / H)], [night, box(l, t, w, (n - t) / H)], [surf, from.up ? box(l, t, w, -q) : box(l, n, w, q)], [wake, box(l, b - 2, w, from.up ? 0 : -q)], [foot, box(l, b - 2, w, from.star ? q : 1)]];
  }
  function show() {
    ready();
    layer.style.visibility = 'visible';
    return ++turn;
  }
  function say(card) {
    const { left, top, width, height } = card.getBoundingClientRect(), copy = card.cloneNode(true);
    for (const el of [copy, ...copy.querySelectorAll('[id]')]) el.removeAttribute('id');
    copy.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${width}px;height:${height}px;margin:0;border-color:transparent;background:none`;
    words.replaceChildren(copy);
    fade(words, 1, 0, 140);
  }
  const held = () => { state = 'over'; layer.classList.add('full'); };

  function cover(link) {
    if (state === 'in' || state === 'over') return gone;
    off();
    measure();
    from = lair(link);
    goal = { now: page(tall(link)) };
    show();
    if (link.closest('.opp')) say(link.closest('.opp'));
    state = 'in';
    return gone = swing.play(1, .62, 0, 1.9)(.99).then((ours) => { if (ours) held(); return ours; });
  }
  function shut() {
    off();
    measure();
    from = page(document.querySelector('.page-head').offsetHeight, scrollY);
    goal = { now: from };
    const mine = show(), on = fade(layer, 0, 1, 150);
    swing.hold(1);
    state = 'in';
    return gone = after(158, () => mine === turn).then((ours) => { if (ours) { on.cancel(); held(); } return ours; });
  }
  function open(link, y = 0) {
    layer.classList.remove('full');
    state = 'out';
    const mine = ++turn, ours = () => mine === turn;
    if (link) {
      const card = link.isConnected && (link.closest('.opp') || link), seen = card && card.getBoundingClientRect();
      if (!card || !card.getClientRects().length) return melt(220);
      if (seen.bottom < 120 || seen.top > innerHeight - 120) card.scrollIntoView({ block: 'center', behavior: 'instant' });
      from = lair(link);
      for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, () => { if (ours()) melt(110); }, { once: true, passive: true });
      return swing.play(0, .62, 1, -1)(0).then((all) => (all && ours() ? melt(150) : false));
    }
    const own = document.querySelector('.page-head');
    if (slim.matches && y > 60) fade(crest, 0, 1, 230);
    if (!own || scrollY > 1) return melt(240);
    const real = page(own.offsetHeight), now = clock(), ms = Math.max(swing.left, 200);
    if (Math.abs(real.n - goal.now.n) < .6) return melt(200);
    goal = { now: goal.now, next: real, t0: now, t1: now + ms };
    swing.play(1, ms / 1000);
    return after(ms, ours).then((all) => (all ? melt(180) : false));
  }
  function melt(ms) {
    const mine = ++turn;
    fade(layer, 1, 0, ms);
    return after(ms + 10, () => mine === turn).then((all) => { if (all) off(); return all; });
  }
  function undo() {
    if (state !== 'in' && state !== 'over') return Promise.resolve(false);
    layer.classList.remove('full');
    state = 'out';
    const mine = ++turn;
    return swing.still ? melt(150) : swing.play(0, .5 * Math.max(.45, swing.at))(0).then((all) => (all && mine === turn ? melt(130) : false));
  }
  function off() {
    if (state === 'off') return;
    state = 'off';
    turn++;
    for (const a of [...layer.getAnimations({ subtree: true }), ...crest.getAnimations()]) a.cancel();
    swing.stop();
    words.replaceChildren();
    layer.classList.remove('full');
    layer.style.visibility = '';
  }
  function quads() {
    if (swing.at === null) return [];
    const { l, t, r, b, n, p } = shape(swing.at, clock()), list = [{ image: grounds[0], x: l, y: p, w: r - l, h: b - p }];
    if (n > t) list.push({ image: grounds[1], x: l, y: t, w: r - l, h: n - t });
    list.full = state === 'over';
    return list;
  }
  addEventListener('resize', () => { if (state === 'out') off(); });
  return { id, opens, mate, beyond, cover, shut, open, undo, quads, aim: opens, images: grounds, get state() { return state; } };
}
