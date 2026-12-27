(() => {
  'use strict';
  const STYLE = ":root[data-passage]:not([data-passage=\"done\"]){.bar{view-transition-name:bar}.hold>.glass{view-transition-name:glass}.bank{view-transition-name:bank}.gauge{view-transition-name:gauge}}:root[data-passage]:not([data-passage=\"done\"]){view-transition-name:page}:root[data-passage]:is([data-passage=\"leaving\"],[data-passage=\"stepping\"]){view-transition-name:root;.bank{view-transition-name:bank-was}}@media (max-width:480px),(max-width:740px) and (min-height:501px){:root[data-passage]:not([data-passage=\"done\"]){.bar{view-transition-name:none}.hold{view-transition-name:bar}}:root:is([data-passage=\"stepping\"],[data-passage|=\"side\"]) .brand{view-transition-name:brand}}[data-passage] main>:first-child{animation:none}:root{--swift:cubic-bezier(.2,.8,.2,1);--drift:cubic-bezier(.3,.55,.3,1)}::view-transition{pointer-events:none}::view-transition-group(root){z-index:1;animation:none}::view-transition-group(page){z-index:2;animation:none}::view-transition-group(door){z-index:4;animation:none}::view-transition-group(art){z-index:4;border-radius:0;overflow:clip;animation-duration:.4s;animation-timing-function:var(--swift)}::view-transition-old(art),::view-transition-new(art){height:100%;object-fit:cover;animation-duration:.2s}::view-transition-group(bank){z-index:5}::view-transition-group(gauge){z-index:6;animation:none}::view-transition-group(glass){z-index:8;animation:none;border-radius:calc(var(--bar-h)/2);-webkit-backdrop-filter:blur(5px) saturate(1.35)!important;backdrop-filter:blur(5px) saturate(1.35)!important}::view-transition-group(bar){z-index:9;animation:none}::view-transition-group(bank-was),::view-transition-group(frame){opacity:0;animation:none}::view-transition-old(gauge),::view-transition-old(bar),::view-transition-old(glass){display:none}::view-transition-old(root),::view-transition-new(page),::view-transition-new(bank),::view-transition-new(gauge),::view-transition-new(bar),::view-transition-new(glass){animation:none;mix-blend-mode:normal}::view-transition-group(brand){z-index:9;animation:none}::view-transition-old(brand){display:none}::view-transition-new(brand){animation:none;mix-blend-mode:normal}[data-passage=\"fade\"]::view-transition-new(page){animation:passage-appear .09s linear both}[data-passage=\"fade\"] main :is(.wrap,.text){animation:passage-appear .14s .07s linear both}[data-passage|=\"side\"]::view-transition{background:var(--between)}[data-passage|=\"side\"]::view-transition-group(root){--x:var(--x-old);-webkit-mask:linear-gradient(var(--aside),#0000,#000 var(--slope));mask:linear-gradient(var(--aside),#0000,#000 var(--slope))}[data-passage|=\"side\"]::view-transition-group(page){--x:var(--x-new);-webkit-mask:linear-gradient(var(--side),#0000,#000 var(--slope));mask:linear-gradient(var(--side),#0000,#000 var(--slope))}[data-passage|=\"side\"]::view-transition-group(root),[data-passage|=\"side\"]::view-transition-group(page){width:calc(100% + var(--slope));overflow:clip;animation:passage-aside .28s var(--drift) both}[data-passage|=\"side\"]::view-transition-old(root),[data-passage|=\"side\"]::view-transition-new(page){left:0;right:auto;width:calc(100% - var(--slope));animation:passage-still .28s var(--drift) both}[data-passage=\"in\"]::view-transition-group(page){animation:passage-open .4s var(--swift) both}[data-passage=\"in\"]::view-transition-old(door){animation:passage-vanish .08s linear both}[data-passage=\"in\"] main :is(.wrap,.text){animation:passage-appear .14s .07s linear both}[data-passage=\"out\"]::view-transition-group(root){z-index:3;background:var(--ground);animation:passage-shut .36s var(--swift) both}[data-passage=\"out\"]::view-transition-old(root){animation:passage-vanish .09s linear both}[data-passage=\"out\"]::view-transition-group(art){animation-duration:.36s}[data-passage=\"out\"]::view-transition-new(door){animation:passage-appear .14s .09s linear both}:is([data-passage=\"up\"],[data-passage=\"down\"])::view-transition-group(page){width:100%;height:var(--tall);overflow:clip;animation:passage-window var(--time) var(--drift) both}:is([data-passage=\"up\"],[data-passage=\"down\"])::view-transition-new(page){animation:passage-hold var(--time) var(--drift) both}:is([data-passage=\"up\"],[data-passage=\"down\"])::view-transition-group(bank){animation:passage-bank var(--time) var(--drift) both}[data-passage=\"up\"]::view-transition-group(page){-webkit-mask:linear-gradient(#000 calc(100% - var(--soft-edge)),#0000);mask:linear-gradient(#000 calc(100% - var(--soft-edge)),#0000)}[data-passage=\"down\"]::view-transition-group(page){-webkit-mask:linear-gradient(#0000,#000 var(--soft-edge));mask:linear-gradient(#0000,#000 var(--soft-edge))}@keyframes passage-appear{from{opacity:0}}@keyframes passage-vanish{to{opacity:0}}@keyframes passage-open{from{clip-path:var(--frame)}to{clip-path:inset(0 0 0 0 round 0px)}}@keyframes passage-shut{from{clip-path:var(--frame);opacity:1}40%{opacity:1}80%,to{opacity:0}to{clip-path:var(--into)}}@keyframes passage-window{from{transform:translateY(var(--window-a))}to{transform:translateY(var(--window-b))}}@keyframes passage-hold{from{transform:translateY(calc(-1*var(--window-a)))}to{transform:translateY(calc(-1*var(--window-b)))}}@keyframes passage-aside{from{transform:translateX(var(--x))}to{transform:translateX(calc(var(--x) + var(--go)))}}@keyframes passage-still{from{transform:translateX(calc(-1*var(--x)))}to{transform:translateX(calc(-1*var(--x) - var(--go)))}}@keyframes passage-bank{from{transform:translateY(var(--bank-a))}to{transform:translateY(var(--bank-b))}}.bank{position:fixed;inset:0 0 auto;z-index:20;height:var(--thick);pointer-events:none;background:var(--cloud) var(--part,30%) 0/auto 100% repeat-x;transform:translateY(var(--bank-y));transition:transform .7s cubic-bezier(.1,.7,.2,1)}.gauge{position:fixed;z-index:21;top:50%;inset-inline-end:clamp(5px,.85vw,24px);display:grid;place-items:center;translate:0 -50%;pointer-events:none;color:#371a26;transition:opacity .35s}.gauge>*{grid-area:1/1}.gauge b{z-index:1;padding:.24em .66em;border-radius:99px;background:#fffaf4;box-shadow:0 2px 12px rgb(66 28 44/.2);font:560 clamp(12px,.94vw,16px)/1.35 var(--text);font-variant-numeric:tabular-nums;letter-spacing:0;white-space:nowrap}.gauge i{width:16px;height:clamp(150px,30vh,270px);border-radius:8px;background:repeating-linear-gradient(#371a2699 0 1px,#0000 1px 10px) 50% var(--ticks,0px)/8px 200px repeat-y,rgb(255 250 244/.9);-webkit-mask:linear-gradient(#0000,#000 30% 70%,#0000);mask:linear-gradient(#0000,#000 30% 70%,#0000)}@media (max-width:740px){.gauge{top:calc(var(--bar-y) + var(--logo)/2);inset-inline-end:16px}.gauge i{display:none}.gauge b{font-size:14px}}.gauge.gone{opacity:0}@media print{.bank,.gauge{display:none}}";
  const root = document.documentElement, nav = window.navigation, calm = matchMedia('(prefers-reduced-motion: reduce)'), light = root.hasAttribute('data-light');
  const base = new URL('../', document.currentScript.src), HEIGHTS = {"":0,"#health":2,"#knowledge":4800,"#opportunity":400000,"cookies/":40,"terms/":50,"privacy/":60,"accessibility/":80,"corrections/":100,"contact/":150,"account/":180,"account/*":180,"forms/*":180,"about/":260,"start/":640,"help/":900,"volunteer/":1200,"learn/*":1500,"programmes/":1800,"programmes/*":2600,"opportunities/":4200,"opportunities/*":5400,"team/":7200,"*":120}, CLOUD = new URL('assets/bank.11383b22a4.avif', base).href;
  const OPEN = 400, SHUT = 360, CROSS = 460, SIDE = 280, COUNT = 760, WAIT = 8000, LINGER = 650, LEVEL = 15;
  const able = 'onpagereveal' in window && !!nav && CSS.supports('selector(:active-view-transition)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const curve = (x1, y1, x2, y2) => (x) => {
    let a = 0, b = 1, u = x;
    const on = (p, q) => 3 * (1 - u) * (1 - u) * u * p + 3 * (1 - u) * u * u * q + u * u * u;
    for (let i = 0; i < 18; i++) {
      if (on(x1, x2) < x) a = u; else b = u;
      u = (a + b) / 2;
    }
    return on(y1, y2);
  };
  const swift = curve(.2, .8, .2, 1), drift = curve(.3, .55, .3, 1), quiet = () => {};
  let going = null, now = null, bank = null, gauge = null;
  document.head.append(Object.assign(document.createElement('style'), { textContent: STYLE }));

  const place = (url) => new URL(url, location.href).pathname.replace(/index\.html$/, '');
  const route = (url) => place(url).slice(base.pathname.length).replace(/^[a-z]{2}\//, '');
  function height(url) {
    const at = route(url), hash = new URL(url, location.href).hash;
    for (const name of [at || hash, at, at.replace(/[^/]*\/$/, '*'), at.replace(/\/.*/, '/*')]) if (name in HEIGHTS) return HEIGHTS[name];
    return HEIGHTS['*'];
  }
  const scene = () => (history.state && history.state.below ? '' : location.hash);
  const own = () => height(location.pathname + scene());
  const doors = (url) => [...document.querySelectorAll('[data-door]')].filter((d) => {
    const link = d.matches('a') ? d : d.querySelector('a[href]');
    return link && place(link.href) === place(url) && !d.closest('[inert]');
  });
  const ASIDE = { next: 'prev', prev: 'next' };
  const seen = (e) => {
    const b = e && e.getBoundingClientRect();
    return !!b && b.width > 0 && b.bottom > 40 && b.top < innerHeight - 24;
  };
  const inset = (b, round) => `inset(${b.top}px ${innerWidth - b.right}px ${innerHeight - b.bottom}px ${b.left}px round ${round}px)`;
  const between = (a, b, t) => ({ left: a.left + (b.left - a.left) * t, top: a.top + (b.top - a.top) * t, right: a.right + (b.right - a.right) * t, bottom: a.bottom + (b.bottom - a.bottom) * t });
  const whole = () => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight });
  const kept = (entry) => (entry && entry.getState()) || {};
  const names = [];
  function name(e, as) {
    if (!seen(e)) return false;
    e.style.viewTransitionName = as;
    names.push(e);
    return true;
  }

  function set(all) {
    for (const k in all) root.style.setProperty('--' + k, all[k]);
    Object.assign(set.kept, all);
  }
  set.kept = {};
  function tidy() {
    clearTimeout(tidy.timer);
    if (bank) bank.remove();
    if (gauge) gauge.remove();
    bank = gauge = going = now = null;
    for (const e of names.splice(0)) e.matches('.passage-frame') ? e.remove() : (e.style.viewTransitionName = '');
    for (const d of document.querySelectorAll('.ajar')) d.classList.remove('ajar');
    for (const k in set.kept) root.style.removeProperty('--' + k);
    set.kept = {};
    if (root.dataset.passage) root.dataset.passage = 'done';
  }

  function air(from, to) {
    const h = innerHeight, far = clamp(Math.abs(Math.log((to + 60) / (from + 60))) / 4.2);
    return { h, from, to, up: to > from, thick: Math.round(h * (.66 + .5 * far)), soft: Math.round(h * .3) };
  }
  const level = (a) => light || Math.abs(a.to - a.from) < LEVEL;
  const start = (a) => (a.up ? -a.thick : a.h);
  const along = (a, s) => start(a) + (a.up ? 1 : -1) * (a.h + a.thick) * s;
  function cloud(a, y) {
    bank = document.createElement('div');
    bank.className = 'bank';
    bank.setAttribute('aria-hidden', 'true');
    set({ thick: a.thick + 'px', cloud: `url("${CLOUD}")`, 'bank-y': y + 'px' });
    document.body.append(bank);
  }
  const write = (n, far) => new Intl.NumberFormat(root.lang || 'en', { style: 'unit', unit: far ? 'kilometer' : 'meter', maximumFractionDigits: 0 }).format(n);
  function metres(v, exact) {
    if (v >= 1e5) return write(v / 1000, true);
    const step = exact ? 1 : v > 1000 ? 50 : 10;
    return write(Math.round(v / step) * step);
  }
  function altimeter() {
    gauge = document.createElement('div');
    gauge.className = 'gauge';
    gauge.setAttribute('aria-hidden', 'true');
    gauge.append(document.createElement('b'), document.createElement('i'));
    document.body.append(gauge);
  }
  function show(a, s) {
    gauge.firstChild.textContent = metres(a.from + (a.to - a.from) * s, s >= 1 || s <= 0);
    gauge.lastChild.style.setProperty('--ticks', ((a.up ? 1 : -1) * s * 420).toFixed(1) + 'px');
  }
  function count(a, s0, began) {
    const mine = gauge;
    const tick = (t) => {
      if (!mine.isConnected) return;
      const x = clamp((t - began) / COUNT);
      show(a, s0 + (1 - s0) * (1 - (1 - x) ** 3));
      if (x < 1) return requestAnimationFrame(tick);
      setTimeout(() => mine.classList.add('gone'), LINGER);
      setTimeout(() => {
        mine.remove();
        if (gauge === mine) gauge = null;
      }, LINGER + 400);
    };
    requestAnimationFrame(tick);
  }

  function leave(link, to, y) {
    if (going) tidy();
    going = { to: to.href, way: link.dataset.way || link.rel, door: link.closest('[data-door]') };
    tidy.timer = setTimeout(tidy, WAIT);
    (going.door || link).classList.add('ajar');
    if (going.door) return;
    const a = air(own(), height(to));
    if (!able || level(a)) return;
    if (gauge) gauge.remove();
    cloud(a, y === undefined ? start(a) : y);
    altimeter();
    show(a, 0);
    bank.getBoundingClientRect();
    set({ 'bank-y': along(a, y === undefined ? .13 : .5) + 'px' });
  }
  addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('a[href]');
    if (!link || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target || link.hasAttribute('download') || calm.matches) return;
    const to = new URL(link.href);
    if (to.origin !== location.origin || !/\/$|\.html$/.test(to.pathname) || to.pathname + to.search === location.pathname + location.search) return;
    if (going && going.to === to.href && e.detail > 1) return e.preventDefault();
    leave(link, to, press.y);
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && going) tidy();
  });
  addEventListener('pageshow', (e) => {
    if (e.persisted && !now) tidy();
  });
  calm.addEventListener('change', tidy);
  const press = {};
  if (!able) return;
  let bound = false;
  nav.addEventListener('navigate', () => (bound = true));
  nav.addEventListener('navigateerror', () => {
    bound = false;
    setTimeout(() => going && !bound && tidy());
  });

  const asked = new Set();
  function fetchPicture(address) {
    if (light || calm.matches || asked.has(address)) return;
    asked.add(address);
    new Image().src = address;
  }
  function near(e) {
    const link = e.target.closest && e.target.closest('a[href]'), door = link && link.closest('[data-door]');
    if (!link || link.origin !== location.origin) return;
    if (!door) fetchPicture(CLOUD);
    else if (door.dataset.door) fetchPicture(new URL(door.dataset.door, base).href);
  }
  for (const n of ['pointerover', 'pointerdown', 'focusin']) addEventListener(n, near, { passive: true });
  if (!light && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
    const at = base.pathname, away = ['account/*', 'api/*', '??/account/*'].map((p) => at + p.replace('??', ':lang'));
    document.head.append(Object.assign(document.createElement('script'), {
      type: 'speculationrules',
      textContent: JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: at + '*' }, { not: { href_matches: away } }] }, eagerness: matchMedia('(hover: hover)').matches ? 'moderate' : 'conservative' }] }),
    }));
  }

  function mark(as, b) {
    const m = document.createElement('div');
    m.className = 'passage-frame';
    m.style.cssText = `position:fixed;left:${b.left}px;top:${b.top}px;width:${b.right - b.left}px;height:${b.bottom - b.top}px`;
    document.body.append(m);
    name(m, as);
  }
  function ground() {
    for (const e of document.elementsFromPoint(innerWidth * .6, innerHeight * .5)) {
      const colour = getComputedStyle(e).backgroundColor;
      if (/^rgb\(/.test(colour)) return colour;
    }
  }
  const art = (door) => (door.matches('a') ? null : door.querySelector('picture')), hero = () => document.querySelector('.prog-hero .art');
  addEventListener('pageswap', (e) => {
    if (!e.viewTransition || !e.activation) return;
    const { entry, navigationType } = e.activation, t = now ? performance.now() - now.began : 0, live = now && t < now.long ? now : null;
    const here = place(location.href), mine = kept(nav.currentEntry), theirs = kept(entry), back = navigationType === 'traverse', to = back ? theirs.at : going && place(going.to);
    const half = live && live.a && between(live.a, live.b, swift(t / live.long)), door = back ? to && mine.door === to && doors(to).at(mine.n) : going && going.door, step = !back && going && !door && ASIDE[going.way] && !light ? [going.way, to] : null;
    root.dataset.passage = step || (back && theirs.step && theirs.step[1] === here) ? 'stepping' : 'leaving';
    if (back && theirs.door === here) {
      if (half && live.kind === 'in') mark('frame', half);
      else if (theirs.art) name(hero(), 'art');
    }
    const bar = {};
    dispatchEvent(new CustomEvent('leaving', { detail: bar }));
    if (door) half && live.kind === 'out' ? mark('door', half) : name(door, 'door');
    const pictured = !!door && !!art(door) && name(art(door), 'art'), all = door ? doors(to) : [];
    nav.updateCurrentEntry({ state: { ...mine, at: here, bar, ...(back ? { ground: ground() } : { hash: scene(), door: door ? to : null, n: all.indexOf(door) - all.length, art: pictured, step }) } });
    if (live && live.air && bank) {
      bank.style.transition = 'none';
      set({ 'bank-y': live.y0 + (live.y1 - live.y0) * drift(t / live.long) + 'px' });
    }
  });

  function box(as) {
    const s = getComputedStyle(root, `::view-transition-group(${as})`), w = parseFloat(s.width), h = parseFloat(s.height);
    if (!w || !h) return null;
    const m = new DOMMatrix(s.transform === 'none' ? '' : s.transform);
    return { left: m.m41, top: m.m42, right: m.m41 + w, bottom: m.m42 + h };
  }
  function begin(run, door, a) {
    run.began = performance.now();
    if (run.kind === 'in') {
      const from = box('door') || { left: innerWidth * .3, top: innerHeight * .3, right: innerWidth * .7, bottom: innerHeight * .7 };
      Object.assign(run, { a: from, b: whole() });
      set({ frame: inset(from, 22) });
    } else if (run.kind === 'out') {
      const open = box('frame'), to = door.getBoundingClientRect();
      Object.assign(run, { a: open || whole(), b: to });
      set({ frame: inset(run.a, open ? 14 : 0), into: inset(to, Math.max(10, parseFloat(getComputedStyle(door).borderTopLeftRadius) || 0)) });
    } else if (/^side/.test(run.kind)) {
      const left = (run.kind === 'side-next') === (document.dir !== 'rtl'), wide = innerWidth, slope = Math.round(clamp(wide * .2, 90, 260)), head = document.querySelector('.page-head');
      set({
        slope: slope + 'px', go: (left ? -1 : 1) * (wide + 2 * slope) + 'px', side: left ? 'to right' : 'to left', aside: left ? 'to left' : 'to right',
        'x-new': (left ? wide + slope : -wide - 2 * slope) + 'px', 'x-old': (left ? 0 : -slope) + 'px',
        between: head ? `${getComputedStyle(head).backgroundImage} 0 0/100% ${head.getBoundingClientRect().bottom}px no-repeat,var(--morning)` : 'var(--morning)',
      });
    } else if (run.kind !== 'fade') {
      const was = box('bank-was'), y0 = was ? was.top : start(a), y1 = a.up ? a.h : -a.thick, s0 = clamp((y0 - start(a)) / (y1 - start(a)));
      const tall = a.h + a.thick, edge = (y) => (a.up ? y + a.thick / 2 + a.soft / 2 - tall : y + a.thick / 2 - a.soft / 2);
      Object.assign(run, { air: a, y0, y1, long: CROSS * (1 - s0 * .6) });
      set({ tall: tall + 'px', 'soft-edge': a.soft + 'px', time: run.long + 'ms', 'window-a': edge(y0) + 'px', 'window-b': edge(y1) + 'px', 'bank-a': y0 + 'px', 'bank-b': y1 + 'px' });
      count(a, s0, run.began);
    }
  }
  function end(run) {
    if (now !== run) return;
    const mine = gauge;
    gauge = null;
    tidy();
    gauge = mine;
    dispatchEvent(new Event('passed'));
  }
  addEventListener('pagereveal', (e) => {
    const vt = e.viewTransition, act = nav.activation;
    tidy();
    if (!vt) return;
    for (const done of [vt.updateCallbackDone, vt.ready, vt.finished]) done.catch(quiet);
    if (calm.matches || !act || !act.from || !document.querySelector('.bar')) return vt.skipTransition();
    dispatchEvent(new Event('arriving'));
    const here = place(location.href), was = kept(act.from), mine = kept(nav.currentEntry), back = act.navigationType === 'traverse' && act.entry.index < act.from.index;
    const all = back && was.at && (mine.door === was.at || mine.list) && !document.querySelector('dialog[open]') ? doors(was.at) : [], door = all.at(mine.n) || all.at(-1);
    const step = back ? mine.step && mine.step[1] === was.at && ASIDE[mine.step[0]] : was.step && was.step[1] === here && was.step[0];
    const shuts = !!door && seen(door), opens = !back && !!was.at && was.door === here;
    const a = air(was.at ? height(was.at + (was.hash || '')) : own(), own());
    const run = now = { kind: shuts ? 'out' : opens ? 'in' : step ? 'side-' + step : level(a) ? 'fade' : a.up ? 'up' : 'down', step: !!step, began: performance.now(), vt };
    run.long = step && !shuts && !opens ? SIDE : { in: OPEN, out: SHUT }[run.kind] || CROSS;
    document.querySelector('.bar').was = was.bar;
    dispatchEvent(new Event('passing'));
    root.dataset.passage = run.kind;
    if (shuts) {
      name(door, 'door');
      if (mine.art) name(art(door), 'art');
      set({ ground: was.ground || '#fffaf4' });
    } else if (opens) {
      if (was.art) name(hero(), 'art');
    } else if (/up|down/.test(run.kind)) cloud(a, 0), altimeter(), show(a, 0);
    vt.ready.then(() => now === run && begin(run, door, a)).catch(quiet);
    vt.finished.catch(quiet).then(() => end(run));
  });

  addEventListener('click', (e) => {
    const run = now, t = run ? performance.now() - run.began : 0;
    if (!run || e.target !== root || (e.detail > 1 && !run.step)) return;
    e.stopImmediatePropagation();
    const { clientX: x, clientY: y } = e, bar = document.querySelector('.hold>.glass').getBoundingClientRect(), half = run.a && t < run.long && between(run.a, run.b, swift(t / run.long));
    const at = run.air && t < run.long ? run.y0 + (run.y1 - run.y0) * drift(t / run.long) : null, edge = at + (run.air ? run.air.thick / 2 : 0);
    if (y > bar.bottom || y < bar.top || x < bar.left || x > bar.right) {
      if (half && (x > half.left && x < half.right && y > half.top && y < half.bottom) !== (run.kind === 'in')) return;
      if (at !== null && (run.air.up ? y > edge : y < edge)) return;
    }
    run.vt.skipTransition();
    end(run);
    const hit = document.elementFromPoint(x, y), button = hit && hit.closest('a,button,input,select,textarea,label,summary');
    if (!button) return;
    press.y = at === null ? undefined : at;
    button.focus({ preventScroll: true });
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: e.detail, clientX: x, clientY: y, button: e.button, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, altKey: e.altKey }));
    press.y = undefined;
  }, true);
})();
