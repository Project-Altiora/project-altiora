function createPassage(bar, heights) {
  const root = document.documentElement, { head, body } = document, plain = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
  const STAY = '.skip,header,[data-stay]', FACTS = 'title,meta[name]:not([name="viewport"]),meta[property],link[rel="canonical"],link[rel="alternate"]', SHEETS = 'link[rel="stylesheet"],style', FRESH = /^(help|team)\/$/, OURS = /\/(header|stats)\./, MOST = 8;
  const $ = (s) => bar.querySelector(s), house = new URL($('.brand').href.split('#')[0]), base = document.createElement('base'), crier = document.createElement('p'), sheets = new Map(), fetched = new Map(), spots = new Map(), parked = [];
  const pause = (ms) => new Promise((r) => setTimeout(r, ms)), frame = () => new Promise((r) => requestAnimationFrame(r)), guide = () => window.altioraGuide;
  const facts = (el) => [...el.attributes].map((a) => [a.name, a.value]);
  const dress = (el, list) => { for (const a of [...el.attributes]) if (!list.some(([n]) => n === a.name)) el.removeAttribute(a.name); for (const [n, v] of list) if (el.getAttribute(n) !== v) el.setAttribute(n, v); };
  const file = (doc) => { const s = doc.querySelector('script[src*="/header."]'); return s && s.getAttribute('src').split('/').pop(); }, version = file(document);
  const MARKS = ['href', 'data-scene', 'aria-current', 'class'], links = (h) => [...h.querySelectorAll('a')].filter((a) => !a.closest('.cover'));
  const signs = (h, place) => ({ links: links(h).map((a) => MARKS.map((n) => a.getAttribute(n))), place, dock: h.querySelector('.dock').getAttribute('style'), name: [...h.classList].filter((n) => n !== 'glassy').join(' ') });
  const own = (url) => (url.origin === house.origin && url.pathname.startsWith(house.pathname) ? url.pathname.slice(house.pathname.length) : null);
  const height = (url) => { const p = own(url); return p === null ? undefined : heights[p + url.hash] ?? heights[p] ?? heights[p.replace(/[^/]+\/$/, '*')]; };
  const address = (url) => url.pathname + url.search, key = () => (history.state || {}).leaf;
  if (height(new URL(location.href)) === undefined) return null;
  const ways = [];
  let cloud = null, way = null;
  const hang = () => { if (guide()) guide().hold([cloud && cloud.mirror, ...ways.flatMap((w) => w.images)].filter(Boolean)); }, peek = (url) => (fetched.get(address(url)) || {}).got, fit = (link) => ways.find((w) => w.opens(link));
  ways.push(createDoor(bar, hang), createSheet(bar, peek, hang));
  way = cloud = createCloud(bar, hang);
  let typed = false, shown, home = null, goal = null, moving = false, stir = () => {}, count = 0, later = 0, entry;

  function read(text, url) {
    const doc = new DOMParser().parseFromString(text, 'text/html'), top = doc.querySelector('header'), wait = [];
    if (file(doc) !== version || doc.documentElement.lang !== root.lang || links(top).length !== links(bar).length) throw new Error('another version');
    const page = { url, html: facts(doc.documentElement), body: facts(doc.body), signs: signs(top, top.querySelector('.place').textContent), facts: [...doc.head.querySelectorAll(FACTS)], first: [...doc.head.querySelectorAll('script:not([type])')], nodes: [...doc.body.children].filter((el) => !el.matches(STAY)) };
    page.sheets = [...doc.head.querySelectorAll(SHEETS)].map((el) => {
      if (el.localName === 'style') return el;
      const { href } = new URL(el.getAttribute('href'), url);
      if (!sheets.has(href)) {
        const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', media: 'not all', href });
        sheets.set(href, link);
        wait.push(new Promise((r) => { link.onload = link.onerror = r; }));
        head.append(link);
      }
      return sheets.get(href);
    });
    page.ready = Promise.all(wait);
    for (const s of doc.querySelectorAll('body script[src]')) if (!OURS.test(s.getAttribute('src'))) {
      const hint = Object.assign(document.createElement('link'), { rel: 'preload', as: 'script', href: new URL(s.getAttribute('src'), url).href });
      hint.onload = hint.onerror = () => hint.remove();
      head.append(hint);
    }
    return page;
  }
  function load(url) {
    const id = address(url), old = fetched.get(id);
    if (old && performance.now() - old.at < 20000) return old.page;
    const page = fetch(url.href.split('#')[0], { headers: { Accept: 'text/html' } }).then((r) => {
      if (!r.ok || r.redirected || !/html/.test(r.headers.get('Content-Type'))) throw new Error(r.status);
      return r.text();
    }).then((text) => read(text, new URL(url))), entry = { at: performance.now(), page };
    fetched.set(id, entry);
    page.then((got) => { entry.got = got; }, () => fetched.delete(id));
    return page;
  }

  function keepLetters() {
    const name = (family, range) => (family + range).replace(/["'\s]/g, '').replace(/u\+0*(?=[0-9a-f])/gi, '+').toUpperCase(), here = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => name(f.family, f.unicodeRange));
    for (const sheet of document.styleSheets) for (const rule of sheet.cssRules) if (rule.type === 5) {
      const get = (n) => rule.style.getPropertyValue(n), family = get('font-family').replace(/["']/g, ''), unicodeRange = get('unicode-range') || 'U+0-10FFFF';
      if (!here.includes(name(family, unicodeRange))) continue;
      new FontFace(family, `url("${new URL(/url\(["']?([^"')]+)/.exec(get('src'))[1], sheet.href || document.baseURI)}")`, { weight: get('font-weight'), unicodeRange }).load().then((f) => document.fonts.add(f), () => {});
    }
  }

  function live(script) {
    const s = document.createElement('script');
    for (const [n, v] of facts(script)) s.setAttribute(n, v);
    s.textContent = script.textContent;
    s.async = false;
    return s;
  }
  function wakeScripts(page) {
    const box = document.createElement('div');
    page.wait = [];
    box.append(...page.nodes);
    for (const s of box.querySelectorAll('script:not([type])')) {
      if (OURS.test(s.getAttribute('src'))) { s.remove(); continue; }
      const now = live(s);
      if (s.src) page.wait.push(new Promise((r) => { now.onload = now.onerror = r; }));
      s.replaceWith(now);
    }
    for (const t of box.querySelectorAll('template')) for (const s of t.content.querySelectorAll('script')) s.replaceWith(live(s));
    page.nodes = [...box.children];
  }
  function park(page) {
    if (page.fresh) return page.leaf.abort();
    if (page === home) return;
    parked.push(page);
    if (parked.length <= MOST) return;
    const old = parked.shift();
    old.leaf.abort();
    old.gone = true;
    for (const spot of spots.values()) if (spot.page === old) spot.page = null;
  }

  function swap(page, { url, y, link, step }) {
    const old = shown, back = !!page.leaf;
    document.dispatchEvent(new Event('leave'));
    if (old.film) old.film.sleep();
    Object.assign(old, { html: facts(root), body: facts(body), facts: [...head.querySelectorAll(FACTS)], nodes: [...body.children].filter((el) => !el.matches(STAY)), T: window.T, hear: window.hear, leaf: old.leaf });
    for (const el of [...old.nodes, ...old.facts]) el.remove();
    base.remove();
    park(old);
    shown = page;
    if (parked.includes(page)) parked.splice(parked.indexOf(page), 1);
    fetched.delete(address(url));
    page.url = url;
    head.prepend(...page.facts);
    for (const el of page.sheets) { if (el.parentNode !== head) head.append(el); el.media = 'all'; }
    for (const el of old.sheets) if (!page.sheets.includes(el)) el.media = 'not all';
    dress(root, page.html);
    dress(body, page.body);
    if (back) Object.assign(window, { T: page.T, hear: page.hear, leaf: page.leaf });
    else {
      window.leaf = new AbortController();
      for (const s of page.first) { const now = live(s); head.append(now); now.remove(); }
      Object.assign(page, { leaf: window.leaf, fresh: FRESH.test(own(url)) });
      wakeScripts(page);
    }
    links(bar).forEach((a, i) => MARKS.forEach((n, k) => { const v = page.signs.links[i][k]; if (v === null) a.removeAttribute(n); else if (a.getAttribute(n) !== v) a.setAttribute(n, v); }));
    const dock = $('.dock');
    bar.className = page.signs.name + (bar.classList.contains('glassy') ? ' glassy' : '');
    if (page.signs.dock) dock.setAttribute('style', page.signs.dock); else dock.removeAttribute('style');
    scrollTo({ top: 0, behavior: 'instant' });
    bar.after(...page.nodes);
    if (back && page.film) page.film.rise(y);
    else if (body.querySelector('.film .stage')) { page.film = window.altioraStage; home = page; }
    if (guide()) guide().turn(page.signs.place); else $('.place').textContent = page.signs.place;
    const mark = !y && !page.film && url.hash && document.getElementById(url.hash.slice(1));
    if (mark) mark.scrollIntoView({ behavior: 'instant' });
    else if (y) scrollTo({ top: y, behavior: 'instant' });
    const hand = step ? document.querySelector(`.pager [data-step="${step}"][href]`) : link;
    crier.setAttribute('aria-live', hand ? 'polite' : 'off');
    if (hand && hand.isConnected) hand.focus({ preventScroll: true, focusVisible: typed });
    if (!hand || step) crier.textContent = document.title;
    if (!hand) crier.focus({ preventScroll: true });
    spots.set(key(), { page });
    document.dispatchEvent(new CustomEvent('page', { detail: { back } }));
  }
  async function settle(page, y) {
    const until = performance.now() + 1500, seen = way !== cloud ? [] : page.nodes.flatMap((n) => [...n.querySelectorAll('img')]).filter((i) => { const b = i.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; });
    if (y && page.wait) {
      const hand = new AbortController();
      for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, () => hand.abort(), { signal: hand.signal, passive: true });
      Promise.all(page.wait).then(() => { if (!hand.signal.aborted && page === shown) scrollTo({ top: y, behavior: 'instant' }); hand.abort(); });
    }
    await Promise.race([Promise.all([...(page.wait || []), ...seen.map((i) => i.decode().catch(() => {}))]), pause(700)]);
    while (page.film && !page.film.signal.aborted && !document.querySelector('.stage .drawn') && performance.now() < until) await pause(40);
    await frame();
    await frame();
  }

  function cover({ by, card, fold, y }, rising, from, to) {
    if (way.state !== 'in' && way.state !== 'over') way = by || cloud;
    return way === cloud ? cloud.cover(rising, from, to) : fold ? way.shut(y) : way.cover(card);
  }
  async function travel() {
    let was = 0;
    moving = true;
    while (goal) {
      const want = goal, changed = new Promise((r) => { stir = r; }), from = height(shown.url), to = height(want.url), rising = to >= from;
      try {
        const covered = want.cut ? null : cover(want, rising, from, to), page = want.page || load(want.url);
        if (covered && guide()) guide().veil(way.quads);
        const [next] = await Promise.race([Promise.all([page, Promise.resolve(page).then((p) => p.ready), covered]), changed.then(() => []), pause(9000).then(() => { throw new Error('too slow'); })]);
        if (goal !== want) continue;
        was = scrollY;
        swap(next, want);
        if (!want.cut) await Promise.race([settle(next, want.y), changed]);
      } catch (e) {
        if (goal !== want) continue;
        history.replaceState({ ...history.state, lost: 1 }, '');
        return location.reload();
      }
      if (goal !== want) continue;
      goal = null;
      if (!want.cut) (way === cloud ? cloud.open(rising) : way.open(want.fold, want.fold ? 0 : was)).then(rest);
    }
    moving = false;
  }
  function rest(ours) { if (ours && guide() && [cloud, ...ways].every((w) => w.state === 'off')) guide().veil(null); }
  function go(next) {
    goal = next;
    stir();
    if (guide()) guide().aim(next.url);
    if (!moving) travel();
  }
  const stamp = () => { const leaf = ++count + '-' + performance.timeOrigin.toString(36).slice(-7); spots.set(leaf, { page: shown }); return leaf; };
  function keep() {
    clearTimeout(later);
    if (goal) return;
    const { state } = history, y = Math.round(scrollY);
    if (!state || state.y !== y || !state.leaf) history.replaceState({ ...state, leaf: key() || stamp(), y }, '');
    entry = key();
  }
  function hold() {
    base.href = shown.url.href.split('#')[0];
    head.prepend(base);
  }
  function visit(url, link) {
    const { step } = link.dataset, by = fit(link), { up } = history.state || {}, sheet = by && by !== ways[0];
    if (!goal && up === url.pathname) return history.back();
    if (goal) history.replaceState({ leaf: stamp(), up }, '', url);
    else {
      keep();
      if (!step) Object.assign(spots.get(key()), { link, led: address(url) });
      shown.url = new URL(location.href);
      hold();
      if (step) history.replaceState({ leaf: stamp(), up }, '', url);
      else history.pushState({ leaf: stamp(), up: sheet ? location.pathname : undefined }, '', url);
    }
    go({ url, y: 0, step, page: home && !home.film.signal.aborted && home !== shown && url.pathname === house.pathname ? home : undefined, by, card: link });
  }

  function lying(url) {
    return [...document.querySelectorAll('main a[href]')].find((a) => { const b = a.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight && address(new URL(a.href)) === address(url) && fit(a); });
  }
  const mine = (a) => {
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || !a.href || plain.matches || (window.altioraPerson && altioraPerson.takes(a))) return null;
    const url = new URL(a.href);
    return height(url) === undefined || address(url) === address(location) ? null : url;
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]'), step = a && goal && ways[1].id(goal.url) && a.dataset.step, again = a && goal && !step && address(new URL(a.href)) === address(goal.url);
    const url = step ? ways[1].beyond(step, goal.url) : again ? null : mine(a);
    if (step || again || url) e.preventDefault();
    if (url) visit(url, a);
  });
  let hint = 0;
  const soon = (e) => {
    clearTimeout(hint);
    const a = e.target.closest && e.target.closest('a[href]'), url = mine(a);
    if (!url) return;
    hint = setTimeout(() => {
      if (!(home && url.pathname === house.pathname)) load(url).catch(() => {});
      const by = fit(a);
      if (!goal && a.isConnected && !(by && by.aim(a))) cloud.aim(height(shown.url), height(url));
    }, e.type === 'pointerover' ? 70 : 0);
  };
  addEventListener('keydown', () => { typed = true; }, true);
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !(history.state || {}).up || document.querySelector('dialog[open],header details[open]') || e.target.closest('input,select,textarea')) return;
    history.back();
  });
  addEventListener('pointerdown', () => { typed = false; }, true);
  document.addEventListener('pointerdown', soon, { passive: true });
  if (!(navigator.connection || {}).saveData) for (const t of ['pointerover', 'focusin']) document.addEventListener(t, soon, { passive: true });
  addEventListener('popstate', (e) => {
    const url = new URL(location.href), { leaf, y = 0 } = history.state || {}, here = leaf === entry, spot = spots.get(leaf), same = spot && spot.page ? spot.page === shown : url.pathname === shown.url.pathname;
    entry = leaf;
    if (same) {
      if (goal) {
        e.stopImmediatePropagation();
        goal = null;
        stir();
        base.remove();
        if (guide()) guide().turn(shown.signs.place);
        way.undo().then(rest);
      } else if (leaf && !here && !document.querySelector('dialog[open]')) setTimeout(() => scrollTo({ top: y, behavior: 'instant' }));
      return;
    }
    e.stopImmediatePropagation();
    if (height(url) === undefined) return location.reload();
    if (!goal) hold();
    const kept = spot && spot.page && !spot.page.fresh ? spot.page : url.pathname === house.pathname && home ? home : parked.find((p) => address(p.url) === address(url));
    const led = kept && spot && spot.link && fit(spot.link), fold = led && led.mate(kept, spot, shown.url), card = fold ? null : lying(url);
    const hand = fold || (spot && spot.link);
    go({ url, y, link: hand && !hand.closest('[aria-hidden="true"]') && hand, page: kept, cut: e.hasUAVisualTransition || plain.matches, fold, card, by: fold ? led : fit(card) });
  }, true);
  addEventListener('scroll', () => { clearTimeout(later); later = setTimeout(keep, 250); }, { passive: true });
  addEventListener('hashchange', keep);
  addEventListener('pagehide', () => { keep(); history.scrollRestoration = 'auto'; });
  addEventListener('pageshow', () => { history.scrollRestoration = 'manual'; });
  document.addEventListener('glass', () => {
    hang();
    if (way.state !== 'off') guide().veil(way.quads);
  });

  crier.className = 'sr-only';
  crier.tabIndex = -1;
  crier.dataset.stay = '';
  body.prepend(crier);
  for (const el of head.querySelectorAll(SHEETS)) if (el.href) sheets.set(el.href, el);
  shown = { url: new URL(location.href), signs: signs(bar, window.altioraMenus.home), sheets: [...head.querySelectorAll(SHEETS)], leaf: window.leaf || new AbortController(), fresh: FRESH.test(own(location)), film: document.querySelector('.film .stage') && window.altioraStage };
  if (shown.film) home = shown;
  history.scrollRestoration = 'manual';
  keep();
  spots.set(key(), { page: shown });
  cloud.prepare();
  document.fonts.ready.then(keepLetters);
  return { cloud, ways, get way() { return way; }, get shown() { return shown; }, get goal() { return goal; }, get moving() { return moving; } };
}
