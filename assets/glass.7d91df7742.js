(()=>{'use strict';
function createGlass() {
  const root = document.documentElement, bar = document.querySelector('.bar'), hold = bar.querySelector('.hold'), edge = bar.querySelector('.edge');
  const menu = bar.querySelector('.menu'), tongue = bar.querySelector('.langs-bar'), tray = document.querySelector('.tray');
  const nav = bar.querySelector('.nav'), brand = bar.querySelector('.brand'), reel = document.querySelector('.stage'), night = document.querySelector('.letter');
  const solid = matchMedia('(prefers-contrast: more), (prefers-reduced-transparency: reduce), (forced-colors: active)');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), pocket = matchMedia('(max-width: 480px), (max-width: 740px) and (min-height: 501px)');
  const bends = !!navigator.userAgentData && navigator.userAgentData.brands.some((b) => b.brand === 'Chromium');
  const TINTS = [[255, 248, 240, .3, .42], [172, 160, 158, .62, .72], [88, 74, 82, .62, .72], [28, 18, 26, .36, .46]];
  const SLIM = { band: .135, deep: .4, clear: 1 }, THICK = { band: 13, deep: 34, clear: 1.4 }, SOFT = [2.6, 6, 11];
  const FLIP = 200, FORM = 340, FADE = 90, BOW = 48, LOOK = 90, STEP = 45, SEAM = 40;
  const LEAN = { from: 90, back: 40, less: .2, high: .46, logo: .8 }, SWIFT = [420, 41], DAWN = 140, WAIT = 8000;
  const STOPS = 4, START = 28, HOME = 25, SKY = 24.5, WIDE = 420, PULL = 8, HOLD = 320;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ramp = (v, a, b) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const toward = (a, b, by) => (a < b ? Math.min(b, a + by) : Math.max(b, a - by));
  const even = (v, k) => Math.round(v * k) / k;
  const ease = (a, b, dt, time, near = .004) => (Math.abs(b - a) < near ? b : mix(b, a, Math.exp(-dt / time)));
  const linear = (v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const lightness = (c) => {
    const y = .2126 * linear(c[0]) + .7152 * linear(c[1]) + .0722 * linear(c[2]);
    return y > .008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
  };
  const panes = [], pictures = new WeakMap();
  let frame = 0, last = 0, pointer = null, film = null, hand = null, rolled = 0, since = 0, turn = 0, mist = -1, long = 0, aimed = null, sent = null, patience = 0, time = -1, seat = -1;

  function wake() {
    if (film) return film.wake();
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    const dt = now - last;
    last = now;
    frame = 0;
    if (film ? film.wake() : run(now, dt)) frame = requestAnimationFrame(tick);
  }
  function run(now, dt) {
    let busy = false;
    dt = clamp(dt, 0, 50);
    since += dt;
    turn = since < STEP ? 0 : since;
    if (turn) since = 0;
    rolled = film ? film.y : scrollY;
    time = hour(top);
    if (film && film.page !== seat) {
      seat = film.page;
      top.stale = true;
    }
    for (const p of panes) if (look(p, now, turn && dt < STEP)) busy = true;
    for (const p of panes) if (step(p, dt)) busy = true;
    return busy;
  }
  function stale() {
    for (const p of panes) p.stale = true;
    wake();
  }

  const svg = (name, set, ...inside) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const k in set) e.setAttribute(k, set[k]);
    e.append(...inside);
    return e;
  };
  function lens(id) {
    const slices = ['side', 'top', 'foot'].map((result) => svg('feImage', { x: 0, y: 0, width: 1, height: 1, preserveAspectRatio: 'none', result }));
    const clear = svg('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 0, result: 'clear' });
    const bend = svg('feDisplacementMap', { in: 'clear', in2: 'map', scale: 0, xChannelSelector: 'R', yChannelSelector: 'G', result: 'rim' });
    const soft = svg('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: 0, result: 'soft' });
    const merge = (result, ...from) => svg('feMerge', { result }, ...from.map((n) => svg('feMergeNode', { in: n })));
    document.body.append(svg('svg', { width: 0, height: 0, 'aria-hidden': 'true', focusable: 'false', style: 'position:absolute' },
      svg('filter', { id, x: 0, y: 0, width: 1, height: 1, primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' },
        svg('feFlood', { 'flood-color': '#8080ff', result: 'flat' }), ...slices, merge('map', 'flat', 'side', 'top', 'foot'), clear, bend, soft,
        svg('feColorMatrix', { in: 'map', values: '0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0', result: 'middle' }),
        svg('feComposite', { in: 'soft', in2: 'middle', operator: 'in', result: 'centre' }), merge('all', 'rim', 'centre'))));
    return { id, slices, clear, bend, soft };
  }
  function relief(w, r, band) {
    const W = Math.round(w), R = Math.ceil(r), H = 2 * R + 1, rows = [[R, 1], [0, R + 1], [R, R + 1]];
    return rows.map(([from, high]) => {
      const c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = W;
      c.height = high;
      const im = x.createImageData(W, high), d = im.data, skip = Math.max(R, Math.ceil(band));
      new Uint32Array(d.buffer).fill(0xffff8080);
      for (let j = 0; j < high; j++) {
        const py = from + j + .5 - H / 2, flat = Math.abs(py) < H / 2 - band;
        for (let i = 0; i < W; i++) {
          if (flat && i === skip) i = Math.max(i, W - skip);
          const px = i + .5 - W / 2, qx = Math.abs(px) - W / 2 + R, qy = Math.abs(py) - H / 2 + R, ox = Math.max(qx, 0), oy = Math.max(qy, 0), out = Math.hypot(ox, oy);
          const u = clamp(1 + (out + Math.min(Math.max(qx, qy), 0) - R) / band), b = 127.5 * u * u, o = (j * W + i) * 4;
          d[o] = 127.5 - Math.sign(px) * (out ? ox / out : +(qx > qy)) * b;
          d[o + 1] = 127.5 - Math.sign(py) * (out ? oy / out : +(qx <= qy)) * b;
          d[o + 2] = 255 * (1 - ramp(u, 0, .35));
        }
      }
      x.putImageData(im, 0, 0);
      return c.toDataURL();
    });
  }

  function pane(host, sheet, more = {}) {
    const dark = +((more.mark || host).dataset.tone === 'dark');
    const p = {
      host, sheet, mark: host, list: null, room: () => 0, held: () => false, ...more, x: 0, y: 0, w: 0, h: 0, r: 0, seen: 0, stale: true,
      tone: dark, dark, shade: .4, busy: .4, soft: SOFT[0], text: 0, form: 1, light: -1, glow: 0, reach: 0, pressed: null, flex: 0, speed: 0,
      bend: 0, bow: 1, deep: 0, lent: false, cut: '', tall: 0, rush: 0, open: 0, lag: 0, lens: bends ? lens('glass' + panes.length) : null, kept: {}, view: null,
      beams: [0, 1].map(() => sheet.querySelector('i').appendChild(document.createElement('b'))), shapes: new Map(),
      lift: false, tied: false, alt: 0, fly: 0, span: 1, rail: 0, slim: 0, hurry: 0, aim: 0, full: null, thin: null, links: new Map(), sun: null, at: 0, run: 0, lit: null, up: 0,
    };
    panes.push(p);
    host.addEventListener('pointerdown', (e) => {
      if (host === bar && pocket.matches && !hold.contains(e.target)) return;
      p.pressed = { x: e.clientX, y: e.clientY };
      p.reach = .2;
      wake();
    }, { passive: true });
    new ResizeObserver(() => {
      p.stale = true;
      p.seen = 0;
      p.view = null;
      wake();
    }).observe(host);
    return p;
  }
  function put(p, key, value, on = p.sheet) {
    if (p.kept[key] === value) return;
    p.kept[key] = value;
    on.style.setProperty(key, value);
  }
  function go(p, key, to, by) {
    if (p[key] === to) return false;
    p[key] = calm.matches ? to : by(p[key]);
    return true;
  }
  function spring(p, at, speed, to, stiff, drag, dt) {
    for (let left = dt / 1000; left > 0; left -= .008) {
      const d = Math.min(left, .008);
      p[speed] += (stiff * (to - p[at]) - drag * p[speed]) * d;
      p[at] += p[speed] * d;
    }
  }
  function pack(p) {
    const b = hold.getBoundingClientRect();
    if (!b.width) return (p.w = 0);
    const way = getComputedStyle(bar).direction === 'rtl' ? -1 : 1, edge = way > 0 ? b.right : b.left, w = root.clientWidth - 2 * (way > 0 ? root.clientWidth - b.right : b.left);
    p.full = { x: way > 0 ? edge - w : edge, y: b.top, w, h: b.height, r: b.height / 2, way };
    p.thin = { a: w - b.width, b: 0, less: 0, rise: 0 };
    p.end = edge;
    p.stops = [edge - way * (w - START), edge - way * (b.width - HOME)];
    bar.style.setProperty('--full', w + 'px');
    if (tray) tray.style.setProperty('--pill', Math.ceil(b.width) + 'px');
    Object.assign(p.track.style, { insetInlineEnd: b.width - HOME + 'px', width: Math.abs(p.stops[1] - p.stops[0]) + 7 + 'px' });
    put(p, '--slim', p.slim.toFixed(4), bar);
    fit(p);
  }
  function plan(p) {
    if (p.lift !== pocket.matches) {
      p.lift = pocket.matches;
      p.slim = p.aim = +(p.lift && !film);
      p.hurry = 0;
      p.lit = null;
      bar.removeAttribute('data-slim');
    }
    if (p.lift) return pack(p);
    const box = (e) => e.getBoundingClientRect(), set = (k, v) => bar.style.setProperty(k, v), text = document.createRange();
    set('--slim', 0);
    const b = box(bar), way = getComputedStyle(bar).direction === 'rtl' ? -1 : 1, from = (r) => (way > 0 ? r.left - b.left : b.right - r.right), to = (r) => from(r) + r.width;
    const links = nav && nav.checkVisibility() ? [...nav.children] : [], globe = tongue && tongue.checkVisibility() ? tongue.querySelector('svg') : null;
    p.full = { x: b.left, y: b.top, w: b.width, h: b.height, r: parseFloat(getComputedStyle(p.sheet).borderTopLeftRadius) || 0, way };
    p.thin = null;
    p.links.clear();
    for (const a of links) {
      text.selectNodeContents(a.lastChild);
      const r = text.getBoundingClientRect();
      p.links.set(a, r.left + r.width / 2);
    }
    if (links.length > 1) {
      const logo = box(brand.firstElementChild), gap = from(box(links[1])) - to(box(links[0])), first = from(box(links[0])), last = to(box(links[links.length - 1]));
      const less = Math.round(b.height * LEAN.less), high = b.height - less, start = Math.round(first - gap - logo.width * LEAN.logo), rise = Math.round(b.top + b.height / 2 - b.top * LEAN.high - high / 2);
      const goA = Math.max(0, start - Math.round(from(logo))), goB = globe ? Math.min(0, Math.round(last + gap - from(box(globe)))) : 0;
      p.thin = { a: goA ? Math.max(0, Math.round(start - high * .36)) : 0, b: globe ? -goB : Math.max(0, Math.round(b.width - last - gap * .7)), less, rise };
      for (const [k, v] of [['--in-a', p.thin.a], ['--in-b', p.thin.b], ['--go-a', goA], ['--go-b', goB], ['--less', less], ['--rise', rise]]) set(k, v + 'px');
    }
    if (p.sun) p.wide = p.sun.sheet.offsetWidth;
    if (!p.thin) p.slim = p.aim = p.hurry = 0;
    set('--slim', p.kept['--slim'] = p.slim.toFixed(4));
    fit(p);
  }
  function fit(p) {
    const { full, slim, thin } = p, { a, b, less, rise } = thin || { a: 0, b: 0, less: 0, rise: 0 };
    p.x = full.x + slim * (full.way > 0 ? a : b);
    p.w = full.w - slim * (a + b);
    p.h = full.h - slim * less;
    p.y = full.y - slim * (rise - less / 2);
    p.r = full.r - slim * less / 2;
  }
  function measure(p) {
    if (p === top) return plan(p);
    const b = p.base ? p.base.getBoundingClientRect() : p.host.getBoundingClientRect();
    p.x = b.left;
    p.y = b.top;
    p.w = b.width;
    p.h = p.base ? 0 : b.height;
    p.r = parseFloat(getComputedStyle(p.sheet)[p.rises ? 'borderBottomRightRadius' : 'borderTopLeftRadius']) || 0;
    p.lift = !!p.rises && pocket.matches;
  }

  function picture(img) {
    const from = img.currentSrc || img.src, kept = pictures.get(img);
    if (kept && kept.from === from) return kept;
    if (!img.complete || !img.naturalWidth) return null;
    const c = document.createElement('canvas'), n = c.width = c.height = 24, x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'medium';
    x.drawImage(img, 0, 0, n, n);
    const made = { from, n, data: x.getImageData(0, 0, n, n).data };
    pictures.set(img, made);
    return made;
  }
  function spot(img, style, x, y) {
    const p = picture(img);
    if (!p) return null;
    const b = img.getBoundingClientRect(), W = img.naturalWidth, H = img.naturalHeight, k = style.objectFit === 'cover' ? Math.max(b.width / W, b.height / H) : 0;
    const w = k ? W * k : b.width, h = k ? H * k : b.height, [px, py] = style.objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    const i = clamp(Math.floor((x - b.left - (b.width - w) * px) / w * p.n), 0, p.n - 1), j = clamp(Math.floor((y - b.top - (b.height - h) * py) / h * p.n), 0, p.n - 1), o = (j * p.n + i) * 4;
    return [p.data[o], p.data[o + 1], p.data[o + 2], p.data[o + 3] / 255];
  }
  const colours = (text) => [...text.matchAll(/rgba?\(([^)]+)\)/g)].map((m) => m[1].split(/[ ,/]+/).map(Number)).map(([r, g, b, a = 1]) => [r, g, b, a]);
  function gradients(e, text, x, y) {
    const b = e.getBoundingClientRect(), W = b.width, H = b.height, i = x - b.left, j = y - b.top;
    const long = (v, all) => (v.endsWith('%') ? parseFloat(v) / 100 * all : parseFloat(v));
    return [...text.matchAll(/(linear|radial)-gradient\(((?:[^()]|\([^()]*\))*)\)/g)].map(([, kind, body]) => {
      const stops = [...body.matchAll(/(rgba?\([^)]+\))(?: ([\d.]+)%)?/g)].map(([, c, at], n, all) => ({ c: colours(c)[0], at: at === undefined ? n / (all.length - 1) : at / 100 }));
      const turn = parseFloat((body.match(/(-?[\d.]+)deg/) || [0, 180])[1]) * Math.PI / 180, s = Math.sin(turn), c = Math.cos(turn), round = body.match(/^(\S+) (\S+) at (\S+) ([^\s,]+)/);
      const t = kind === 'linear' ? ((i - W / 2) * s - (j - H / 2) * c) / (Math.abs(W * s) + Math.abs(H * c)) + .5 : round ? Math.hypot((i - long(round[3], W)) / long(round[1], W), (j - long(round[4], H)) / long(round[2], H)) : .5;
      const to = Math.max(1, stops.findIndex((o) => o.at >= t) + 1 || stops.length) - 1, p = stops[Math.max(0, to - 1)], q = stops[to], k = q.at > p.at ? clamp((t - p.at) / (q.at - p.at)) : 1, a = mix(p.c[3], q.c[3], k);
      return [0, 1, 2].map((n) => (a ? mix(p.c[n] * p.c[3], q.c[n] * q.c[3], k) / a : 0)).concat(a);
    });
  }
  function behind(x, y) {
    const colour = [0, 0, 0], got = { colour, words: null, art: false };
    let left = 1;
    const lay = ([r, g, b, a]) => {
      [r, g, b].forEach((v, i) => (colour[i] += v * a * left));
      left *= 1 - a;
    };
    for (const e of document.elementsFromPoint(x, y)) {
      if (left < .04) break;
      if (panes.some((p) => p.host.contains(e))) continue;
      const style = getComputedStyle(e);
      if (left === 1 && !got.words && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) got.words = e;
      const seen = e.tagName === 'IMG' && spot(e, style, x, y);
      if (seen) {
        got.art = got.art || left === 1;
        lay(seen);
        continue;
      }
      if (style.backgroundImage.includes('gradient')) gradients(e, style.backgroundImage, x, y).forEach(lay);
      colours(style.backgroundColor + style.getPropertyValue('--leaf')).forEach(lay);
    }
    if (left > .001) lay([250, 242, 231, 1]);
    return got;
  }
  function look(p, now, wait) {
    const filmed = onFilm(p);
    if (p.filmed && !filmed) {
      p.stale = true;
      p.seen = 0;
    }
    p.filmed = filmed;
    if (!p.view) {
      if (!p.stale) return false;
      if (p.seen && now - p.seen < LOOK) return true;
      const first = !p.seen;
      p.seen = now;
      p.stale = false;
      if (first || p !== top) measure(p);
      if (!p.w || p.base || filmed || passing()) return false;
      p.view = { at: 0, most: first ? 12 : 3, seen: [], words: new Set(), art: 0 };
    }
    const v = p.view;
    if (v.most < 12 && (wait || p.tone !== p.dark)) return true;
    for (let left = v.most; left && v.at < 12; left--, v.at++) {
      const y = p.y + p.h * (v.at < 6 ? .28 : .72), got = behind(p.x + p.w * (v.at % 6 + .5) / 6, p === top && film ? Math.max(y, film.page + 2) : y);
      v.seen.push(got.colour);
      v.art += got.art ? 1 / 12 : 0;
      if (got.words) v.words.add(got.words);
    }
    if (v.at < 12) return true;
    p.view = null;
    judge(p, v);
    return false;
  }
  function judge(p, { seen, words, art }) {
    const light = seen.map(lightness), middle = light.reduce((a, b) => a + b) / light.length;
    if (!fixed(p)) p.dark = middle < (p.dark ? 54 : 46) ? 1 : 0;
    let covered = 0;
    for (const e of words) {
      const range = document.createRange();
      range.selectNodeContents(e);
      for (const b of range.getClientRects()) if (Math.min(b.bottom, p.y + p.h) - Math.max(b.top, p.y) > 5) covered += Math.max(0, Math.min(b.right, p.x + p.w) - Math.max(b.left, p.x));
    }
    p.text = clamp(covered / p.w * 3);
    p.busy = clamp(covered / p.w * 1.6 + art * .5 + Math.sqrt(light.reduce((s, v) => s + (v - middle) ** 2, 0) / light.length) / 40);
  }

  const passing = () => (root.dataset.passage || 'done') !== 'done' || (!film && !!self.dawn && (self.dawn.sky || self.dawn.sea));
  const fixed = (p) => p.held() && p.open > 0;
  const near = (p) => film.page - p.y - (p.lift ? p.h / 2 - SEAM : p.h);
  const onFilm = (p) => p === top && !!film && near(p) > (p.lift ? SEAM : -p.h / 2);
  const swell = (p) => (p === top && film ? ramp(Math.abs(near(p) - SEAM), 0, p.lift ? 30 : 92) : 1);

  function flip(p, dt) {
    if (p.base) return false;
    const night = !!film && (p.lift ? film.deep : film.dark), back = p === top && p.lift && !!film && film.wide && !film.held;
    if ((onFilm(p) || back) && !fixed(p)) p.dark = +night;
    if (onFilm(p)) p.busy = night ? .6 : .3, p.text = 0;
    if (!p.met) {
      p.met = true;
      p.tone = p.dark;
      if (p.dark) p.mark.dataset.tone = 'dark';
      else delete p.mark.dataset.tone;
    }
    if (!go(p, 'tone', p.dark, (v) => toward(v, p.dark, dt / FLIP))) return false;
    const [a, b, t] = p.tone < .5 ? [TINTS[0], TINTS[1], p.tone * 2] : [TINTS[2], TINTS[3], p.tone * 2 - 1], c = a.map((v, i) => mix(v, b[i], t)), rest = p.tone === p.dark, sheets = panes.filter((o) => o === p || (o.base && p.host.contains(o.host))).map((o) => o.sheet.style);
    for (const [k, v] of [['--tint', c.slice(0, 3).map(Math.round).join(' ')], ['--base', c[3].toFixed(3)], ['--core', c[4].toFixed(3)]]) for (const s of sheets) rest ? s.removeProperty(k) : s.setProperty(k, v);
    if (p.tone < .5) delete p.mark.dataset.tone;
    else p.mark.dataset.tone = 'dark';
    return !rest;
  }

  function grow(p, dt) {
    const { list } = p;
    if (!list) return false;
    const open = p.room();
    if (open && !p.open) p.lag = 1;
    p.open = open;
    if (p.lent && open) {
      p.poured = '';
      list.style.clipPath = `inset(0 0 ${open}px 0)`;
      return true;
    }
    if (calm.matches || solid.matches) p.tall = open, p.rush = p.lag = 0;
    else if (Math.abs(open - p.tall) > .4 || Math.abs(p.rush) > 6) {
      open ? spring(p, 'tall', 'rush', open, 330, 28, dt) : spring(p, 'tall', 'rush', open, 900, 60, dt);
      if (!open && p.tall < 0) p.tall = p.rush = 0;
    } else p.tall = open, p.rush = 0;
    const full = p.tall === open, done = open ? clamp(p.tall / open, 0, 1.2) : 1;
    p.lag = full || !open ? 0 : Math.min(p.lag, 1 - ramp(done, .55, 1));
    const key = [p.tall, p.lag, open, p.w, p.h, p.r].join();
    if (key !== p.poured) {
      p.poured = key;
      const away = p.tall * p.lag, near = p.r, wide = near + Math.min(p.w * .6, away * 1.1), high = near + away * .9, s = p.sheet.style;
      const rtl = getComputedStyle(p.host).direction === 'rtl', round = (far) => (rtl === p.lift ? `${near}px ${far}px` : `${far}px ${near}px`), over = Math.max(0, open - p.tall), aside = p.lift ? Math.max(0, list.offsetWidth - p.w) : 0;
      s.height = p.tall ? p.h + p.tall + 'px' : '';
      if (p.base) s.width = p.w + 'px';
      put(p, '--wide', away > .5 ? wide.toFixed(1) + 'px' : '');
      put(p, '--high', away > .5 ? high.toFixed(1) + 'px' : '');
      list.style.clipPath = full && !aside ? '' : p.lift ? `inset(${over}px ${rtl ? aside : 0}px 0 ${rtl ? 0 : aside}px round ${round(wide)} 0 0/${round(high)} 0 0)` : `inset(0 0 ${over}px 0 round 0 0 ${round(wide)}/0 0 ${round(high)})`;
      list.style.opacity = full ? '' : ramp(done, .3, .9);
    }
    return !full;
  }

  function cut(p, thick) {
    const make = thick ? THICK : SLIM, k = thick ? 1 : 2 * p.r, name = [Math.round(p.w), p.r, thick].join(), shapes = p.shapes.get(name) || relief(p.w, p.r, make.band * k);
    if (p.shapes.size > 5) p.shapes.clear();
    p.shapes.set(name, shapes);
    p.lens.slices.forEach((e, i) => e.setAttribute('href', shapes[i]));
    p.deep = make.deep * k;
    p.bent = p.laid = null;
  }
  function curve(p, dt) {
    if (p.lent && !(film && film.lens && film.page > p.y)) p.lent = false, p.bend = 0;
    const plain = solid.matches, thick = p.open > 0 || p.tall > 0, wants = p === top && !!film && film.lens && near(p) > SEAM && !plain && !thick;
    const moving = !wants && p.slim !== p.aim, want = p.lent || !p.lens || plain || moving ? p.cut : [Math.round(p.w), p.r, thick].join();
    let busy = go(p, 'bow', swell(p), (v) => toward(v, swell(p), dt / BOW));
    if (p.lent !== wants || want !== p.cut || moving) {
      busy = go(p, 'bend', 0, (v) => (v * p.bow < .03 ? 0 : toward(v, 0, dt / FADE))) || busy;
      if (!p.bend && !(moving && p.lent === wants)) {
        p.lent = wants;
        if (want !== p.cut && !wants) cut(p, thick), p.cut = want;
        busy = true;
      }
    } else busy = go(p, 'bend', plain ? 0 : 1, (v) => toward(v, plain ? 0 : 1, dt / FORM)) || busy;
    if (p.lens && !p.lent && !plain) {
      const h = p.h + p.tall, bend = ramp(p.bend, 0, 1) * p.bow * p.form, laid = [p.w, h, p.r].join(), soft = even(p.soft, 5), [side, over, foot] = p.lens.slices;
      if (laid !== p.laid && p.bend) {
        p.laid = laid;
        const half = Math.max(p.r, 1) + .5;
        for (const [e, y, high] of [[side, half - 1, h - 2 * half + 2], [over, 0, half], [foot, h - half, half]]) for (const [k, v] of [['y', y], ['width', p.w], ['height', Math.max(0, high)]]) e.setAttribute(k, v);
      }
      const drawn = [2 * p.deep * bend, soft * p.form, p.form * mix(soft, (thick ? THICK : SLIM).clear, bend)].map((v) => v.toFixed(2));
      if (drawn.join() !== p.bent) {
        p.bent = drawn.join();
        [[p.lens.bend, 'scale'], [p.lens.soft, 'stdDeviation'], [p.lens.clear, 'stdDeviation']].forEach(([e, k], i) => e.getAttribute(k) === drawn[i] || e.setAttribute(k, drawn[i]));
      }
    }
    const filter = p.lent ? 'none' : p.lens && !plain ? `url(#${p.lens.id}) saturate(1.35)` : '';
    if (p.filter !== filter) p.sheet.style.backdropFilter = p.filter = filter;
    return busy;
  }

  function shine(p, dt) {
    const quick = calm.matches, h = p.h + p.tall, y = p.y - p.lift * p.tall, at = p.pressed || pointer, plain = solid.matches;
    const inside = !!at && at.x > p.x && at.x < p.x + p.w && at.y > y && at.y < y + h, close = inside || (!!at && at.x > p.x - 60 && at.x < p.x + p.w + 60 && at.y > y - 60 && at.y < y + h + 60);
    p.over = inside && !!at.fine;
    const light = Math.round(p.w * (quick ? .24 : .5 - .3 * Math.cos(rolled / 460)));
    const aim = !quick && at && close ? clamp(at.x - p.x, 0, p.w) : light;
    if (p.light < 0) p.light = aim;
    let busy = go(p, 'light', aim, (v) => ease(v, aim, dt, 110, .5));
    const spot = p.light.toFixed(1);
    if (spot !== p.spot) p.spot = spot, p.beams.forEach((b, i) => (b.style.transform = `translateX(calc(${i ? -spot : spot}px ${i ? '+' : '-'} 50%))`));
    const glow = quick || plain ? 0 : p.pressed ? 1 : p.over ? .5 : 0;
    busy = go(p, 'glow', glow, (v) => ease(v, glow, dt, glow > p.glow ? 80 : 190)) || busy;
    if (p.glow || p.kept['--glow']) {
      const wide = p.pressed ? 1 : .4;
      if (glow) busy = go(p, 'reach', wide, (v) => ease(v, wide, dt, 150)) || busy;
      put(p, '--glow', p.glow ? p.glow.toFixed(3) : '');
      put(p, '--reach', Math.round(mix(60, Math.min(p.w * .5, 440), p.reach)) + 'px');
      if (at && glow) put(p, '--gx', Math.round(at.x - p.x) + 'px'), put(p, '--gy', Math.round(at.y - y) + 'px');
    }
    return busy;
  }

  function weigh(p, dt) {
    const heavy = p.tall ? ramp(p.tall, 0, 90) : p.rises && p.h > 90 ? .6 : 0, soft = mix(mix(SOFT[0], SOFT[1], p.text), SOFT[2], heavy);
    put(p, '--thick', heavy.toFixed(3));
    if (p.shade === p.busy && p.soft === soft) return false;
    const passed = p.tall ? dt : turn;
    if (!passed) return true;
    go(p, 'shade', p.busy, (v) => ease(v, p.busy, passed, 140, .02));
    go(p, 'soft', soft, (v) => ease(v, soft, passed, 120, .1));
    put(p, '--shade', even(p.shade, 25));
    put(p, '--soft', even(p.soft, 5) + 'px');
    return true;
  }

  function give(p, dt) {
    const push = calm.matches || solid.matches ? 0 : p.pressed ? 1 : p.over ? .4 : 0, moving = Math.abs(push - p.flex) > .004 || Math.abs(p.speed) > .04;
    if (moving) spring(p, 'flex', 'speed', push, 430, 21, dt);
    else p.flex = push, p.speed = 0;
    if (p.w) put(p, 'transform', p.flex ? `scale(${(1 + p.flex * 4 / p.w).toFixed(5)},${(1 + p.flex * 3.6 / (p.h + p.tall || 1)).toFixed(5)})` : 'none');
    return moving;
  }

  function lean(p, dt) {
    if (!p.thin) return false;
    const on = document.activeElement;
    if (p.lift) p.aim = menu.open ? clamp((p.full.w - WIDE) / (p.thin.a || 1)) : +!(film && film.wide);
    else if (calm.matches || (bar.contains(on) && on.matches(':focus-visible'))) p.aim = 0;
    else if (!tongue || !tongue.open) p.aim = +(film ? film.page < innerHeight / 2 : rolled > (p.aim ? LEAN.back : LEAN.from));
    if (p.slim === p.aim) return false;
    if (calm.matches || (Math.abs(p.aim - p.slim) < .002 && Math.abs(p.hurry) < .02)) p.slim = p.aim, p.hurry = 0;
    else {
      spring(p, 'slim', 'hurry', p.aim, ...SWIFT, dt);
      p.slim = clamp(p.slim);
    }
    fit(p);
    put(p, '--slim', p.slim.toFixed(4), bar);
    bar.toggleAttribute('data-slim', !p.lift && p.slim > .5);
    return true;
  }
  function hour(p) {
    if (p.lift) return 0;
    if (film ? onFilm(p) : reel && reel.getBoundingClientRect().bottom > p.y + p.h) return -1;
    const dawn = night && night.getBoundingClientRect(), past = night ? p.y + p.h - dawn.bottom + dawn.height * .25 : rolled;
    return night ? clamp(past / Math.max(1, past + long - rolled)) : long > 0 ? .16 + .84 * clamp(past / long) : .3;
  }
  function roam(p, dt) {
    const [first, home] = p.stops, { way } = p.full, wide = !!film && film.wide, tied = wide && !menu.open, slides = tied && !!hand && hand.kind === 'slide', shows = box.getBoundingClientRect();
    const link = menu.open && [aimed, box.querySelector(':scope>.here,:scope>[aria-current]')].find((a) => a && a.parentNode === box && a.getBoundingClientRect().bottom > shows.top + 20);
    let x = slides ? mix(first, home, stop(hand.now) / STOPS) : tied ? mix(first, home, film.place / STOPS) : home, y = 0, busy = false;
    if (link) {
      const r = link.getBoundingClientRect();
      x = way > 0 ? r.left + 9.5 : r.right - 9.5;
      y = p.full.y + p.h - SKY - r.top - r.height / 2;
    }
    if (p.beside !== link) {
      for (const a of [p.beside, link]) if (a) a.toggleAttribute('data-sun', a === link);
      p.beside = link;
    }
    const lit = +!(menu.open && !link), up = tied ? -1.6 : 1, span = tied ? Math.min(1, (Math.abs(home - x) + 17) / 46) : .36;
    if (!p.lit) p.at = x, p.alt = y, p.run = p.fly = 0, p.up = up, p.span = span;
    if (p.lit === null) p.lit = 1;
    if (!tied || p.slides !== slides) p.tied = false;
    p.slides = slides;
    if (p.at !== x || p.alt !== y) {
      if (calm.matches || p.tied || (Math.hypot(x - p.at, y - p.alt) < (tied ? 2 : .3) && (tied || Math.hypot(p.run, p.fly) < 8))) p.at = x, p.alt = y, p.run = p.fly = 0, p.tied = tied;
      else spring(p, 'at', 'run', x, ...SWIFT, dt), spring(p, 'alt', 'fly', y, ...SWIFT, dt);
      busy = true;
    }
    busy = go(p, 'lit', lit, (v) => toward(v, lit, dt / DAWN)) || busy;
    busy = go(p, 'up', up, (v) => ease(v, up, dt, 90, .02)) || busy;
    busy = go(p, 'span', span, (v) => ease(v, span, dt, 90, .02)) || busy;
    busy = go(p, 'rail', +tied, (v) => toward(v, +tied, dt / DAWN)) || busy;
    put(p.sun, 'transform', `translate(${(p.at - p.end).toFixed(2)}px,${(-p.alt).toFixed(2)}px)`);
    put(p.sun, 'opacity', p.lit.toFixed(3));
    put(p.sun, '--up', even(p.up, 40));
    put(p.sun, '--span', even(p.span, 50));
    put(p, 'opacity', (p.rail * .6).toFixed(3), p.track);
    return busy;
  }
  function travel(p, dt) {
    if (!p.sun) return false;
    if (p.lift) return roam(p, dt);
    const link = sent || (!calm.matches && aimed) || nav.querySelector('.here,[aria-current]'), x = p.links.get(link), here = +(x !== undefined);
    let busy = false;
    const up = time < 0 ? -1.5 : Math.min(mix(-1.2, .5, Math.sin(Math.PI * time) ** .5), here && link.dataset.page === 'start' ? 0 : 1);
    if (here && !p.lit) p.at = x, p.run = 0;
    if (!p.lit) p.up = up;
    if (p.lit === null) p.lit = here;
    if (here && p.at !== x) {
      if (calm.matches || (Math.abs(x - p.at) < .3 && Math.abs(p.run) < 8)) p.at = x, p.run = 0;
      else spring(p, 'at', 'run', x, ...SWIFT, dt);
      busy = true;
    }
    busy = go(p, 'lit', here, (v) => toward(v, here, dt / DAWN)) || busy;
    busy = go(p, 'up', up, (v) => ease(v, up, dt, 90, .02)) || busy;
    put(p.sun, 'transform', `translateX(${(p.at - p.x - p.wide / 2).toFixed(2)}px)`);
    put(p.sun, 'opacity', p.lit.toFixed(3));
    put(p.sun, '--up', even(p.up, 40));
    return busy;
  }

  function dissolve() {
    const o = film ? clamp((SEAM - 10 - near(top)) / 60) : top.lift ? 1 : clamp(rolled / 48);
    if (o !== mist) edge.style.opacity = mist = o;
  }

  function step(p, dt) {
    let busy = false;
    if (!p.w) {
      p.form = p.rises ? 0 : 1;
      p.tall = p.rush = p.open = p.bend = 0;
      return busy;
    }
    if (p.rises) {
      const want = panes.some((o) => o !== p && o.open && o.y + o.h + (o.lift ? 0 : o.open) > p.y && o.y - (o.lift ? o.open : 0) < p.y + p.h && o.x < p.x + p.w && o.x + o.w > p.x) ? 0 : 1;
      busy = go(p, 'form', want, (v) => toward(v, want, dt / (want ? FORM : FADE))) || busy;
      put(p, '--form', p.form.toFixed(3), p.host);
      put(p, 'visibility', p.form ? 'visible' : 'hidden', p.host);
    }
    if (p === top && lean(p, dt)) busy = true;
    for (const part of [flip, grow, weigh, curve, shine, give]) if (part(p, dt)) busy = true;
    if (p === top) {
      dissolve();
      if (travel(p, dt)) busy = true;
    }
    return busy;
  }

  const stop = (x) => clamp((x - top.stops[0]) / (top.stops[1] - top.stops[0])) * STOPS;
  function reach() {
    const list = (e) => (box.contains(e) ? e.closest('a') : null), over = ({ x, y }) => list(document.elementFromPoint(x, y));
    const aim = (a) => a !== aimed && (aimed = a, wake());
    let muted = -1e4;
    hold.addEventListener('pointerdown', (e) => {
      if (!top.lift || !e.isPrimary || e.button) return;
      hand = { id: e.pointerId, x: e.clientX, y: e.clientY, now: e.clientX, kind: '', on: menu.contains(e.target), opened: -1e4, trail: [[e.timeStamp, e.clientX, e.clientY]] };
      if (e.pointerType !== 'mouse') aim(list(e.target));
    });
    hold.addEventListener('dragstart', (e) => top.lift && hand && e.preventDefault());
    box.addEventListener('pointermove', (e) => top.lift && !hand && e.pointerType === 'mouse' && aim(list(e.target)));
    box.addEventListener('pointerleave', () => top.lift && !hand && aim(null));
    box.addEventListener('focusin', (e) => top.lift && aim(e.target.matches(':focus-visible') ? list(e.target) : null));
    box.addEventListener('focusout', () => top.lift && !hand && aim(null));
    box.addEventListener('scroll', wake, { passive: true });
    addEventListener('pointermove', (e) => {
      const g = hand;
      if (!g || e.pointerId !== g.id) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y, tall = Math.abs(dy) >= Math.abs(dx);
      g.now = e.clientX;
      g.trail = [...g.trail.filter(([t]) => t > e.timeStamp - 90), [e.timeStamp, e.clientX, e.clientY]];
      if (!g.kind) {
        if (g.axis === undefined && (dx || dy)) g.axis = tall;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < PULL) return;
        g.kind = menu.open ? 'choose' : tall && (g.on ? dy > 0 : film && film.wide) ? 'away' : film && film.wide && !(g.on && tall) ? (g.on || !g.axis ? 'slide' : 'away') : 'raise';
        if (g.kind === 'raise') {
          menu.open = true;
          g.opened = e.timeStamp;
        }
        if (e.pointerType === 'mouse' && g.kind !== 'away') hold.setPointerCapture(g.id);
      }
      if (g.kind === 'slide') film.slide(stop(e.clientX));
      else if (g.kind !== 'away') aim(over(e));
      wake();
    }, { passive: true });
    const done = (e) => {
      const g = hand;
      if (!g || (e.pointerId !== undefined && e.pointerId !== g.id)) return;
      hand = null;
      if (!g.kind || g.kind === 'away') return e.type === 'pointerup' || aim(null);
      muted = e.timeStamp;
      const [, x1, y1] = g.trail[g.trail.length - 1], [t, x, y] = g.trail.find(([from]) => from > e.timeStamp - 110) || [0, x1, y1], long = Math.max(16, e.timeStamp - t), link = aimed;
      if (g.kind === 'slide') return film.slide(stop(g.now), Math.sign(x1 - x || g.now - g.x) * top.full.way);
      aim(null);
      if (e.type !== 'pointerup') return;
      if (g.kind === 'choose' && y1 > g.y + 2 * PULL && ((y1 - y) / long > .5 || !link)) menu.open = false;
      else if (link && e.timeStamp - g.opened > HOLD && Math.hypot(x1 - x, y1 - y) / long < .4) link.click();
    };
    for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, done);
    hold.addEventListener('click', (e) => {
      if (!top.lift) return;
      if (e.isTrusted && e.timeStamp - muted < 350) return e.preventDefault(), e.stopPropagation();
      if (e.target.closest('.glass') && film && film.wide && !menu.open) film.send(Math.round(stop(e.clientX)));
      if (!e.target.closest('a')) aim(null);
    }, true);
  }

  for (const d of [menu, tongue]) if (d) {
    const shut = () => (d.open = false);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !d.open) return;
      shut();
      d.querySelector('summary').focus();
    });
    document.addEventListener('click', (e) => {
      if (d.open && (!d.contains(e.target) || e.target.closest('a'))) shut();
    });
    d.addEventListener('focusout', (e) => {
      if (e.relatedTarget && !d.contains(e.relatedTarget)) shut();
    });
    addEventListener('pageshow', shut);
    new MutationObserver(() => {
      if (!d.open && d.contains(aimed)) aimed = null;
      for (const p of panes) {
        p.seen = 0;
        p.view = null;
      }
      stale();
    }).observe(d, { attributes: true, attributeFilter: ['open'] });
  }

  const box = menu.querySelector('.menu-box');
  const top = pane(bar, bar.querySelector('.glass'), {
    mark: root, list: box, held: () => menu.open, room: () => (menu.open && box.offsetParent ? box.offsetHeight : 0),
  });
  const tongues = box.querySelector('.langs-box');
  if (tongues) tongues.addEventListener('toggle', () => tongues.open && box.scrollTo({ top: box.scrollHeight, behavior: calm.matches ? 'auto' : 'smooth' }));
  new ResizeObserver(() => {
    box.style.touchAction = pocket.matches && box.scrollHeight <= box.clientHeight + 1 ? 'none' : '';
    wake();
  }).observe(box);
  if (nav) {
    const link = (e) => e.target.closest('a'), aim = (a) => (aimed = a, wake());
    top.sun = { sheet: Object.assign(document.createElement('span'), { className: 'sun' }), kept: {} };
    top.track = Object.assign(document.createElement('span'), { className: 'track' });
    top.sheet.append(top.track, top.sun.sheet);
    nav.addEventListener('pointermove', (e) => {
      const a = link(e);
      if (a && a !== aimed && e.pointerType !== 'touch') aim(a);
    }, { passive: true });
    nav.addEventListener('pointerleave', () => aim(null));
    nav.addEventListener('focusin', (e) => e.target.matches(':focus-visible') && aim(link(e)));
    nav.addEventListener('focusout', () => aim(null));
    new MutationObserver(wake).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-current'] });
    const send = (a) => {
      clearTimeout(patience);
      sent = a;
      if (a) patience = setTimeout(send, WAIT, null);
      wake();
    };
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href]');
      if (a && !e.defaultPrevented && !e.button && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target)) send([...top.links.keys()].find((o) => o.href === a.href && o.pathname !== location.pathname) || null);
    });
    addEventListener('keydown', (e) => e.key === 'Escape' && send(null));
    addEventListener('pageshow', (e) => e.persisted && send(null));
  }
  bar.addEventListener('focusin', wake);
  bar.addEventListener('focusout', wake);
  reach();
  new ResizeObserver(() => {
    long = root.scrollHeight - innerHeight;
    wake();
  }).observe(document.body);
  const anew = () => {
    for (const p of panes) p.seen = 0;
    stale();
  };
  const sized = new ResizeObserver(anew);
  for (const e of [brand, nav, menu]) if (e) sized.observe(e);
  if (tongue) {
    const sheet = tongue.querySelector('ul');
    pane(tongue, tongue.querySelector('.glass'), { base: sheet, list: sheet, room: () => (tongue.open ? sheet.offsetHeight : 0) });
  }
  if (tray) {
    const more = tray.querySelector('.btns'), open = () => tray.classList.contains('open');
    pane(tray, tray.querySelector('.glass'), { rises: true, list: more, held: open, room: () => (open() && pocket.matches ? more.offsetHeight : 0) });
    new MutationObserver(stale).observe(tray, { attributes: true, attributeFilter: ['class'] });
  }
  root.classList.add('poured');

  addEventListener('scroll', stale, { passive: true });
  addEventListener('resize', anew);
  addEventListener('load', stale, true);
  addEventListener('leaving', (e) => {
    const { slim, hurry, at, run, lit, up, tone, lift, alt, fly, span, rail } = top;
    Object.assign(e.detail, { slim, hurry, at, run, lit, up, lift, alt, fly, span, rail, tone: Math.round(tone) });
  });
  function follow() {
    const was = bar.was && bar.was.lift === top.lift && bar.was;
    delete bar.was;
    rolled = film ? film.y : scrollY;
    time = hour(top);
    for (const p of panes) Object.assign(p, { view: null, stale: true, seen: 0 });
    if (was) {
      Object.assign(top, was, { dark: was.tone, met: true });
      if (was.tone) root.dataset.tone = 'dark';
      else delete root.dataset.tone;
    }
    for (const p of panes) {
      look(p, performance.now(), 0);
      if (!was || p !== top) flip(p, 1e4);
    }
    step(top, 16);
    wake();
    last = performance.now();
  }
  addEventListener('passing', follow);
  addEventListener('passed', stale);
  addEventListener('dawn', anew);
  addEventListener('pointermove', (e) => {
    pointer = { x: e.clientX, y: e.clientY, fine: e.pointerType !== 'touch' };
    wake();
  }, { passive: true });
  root.addEventListener('pointerleave', () => {
    pointer = null;
    wake();
  });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, (e) => {
    if (e.pointerType === 'touch') pointer = null;
    for (const p of panes) p.pressed = null;
    wake();
  }, { passive: true });
  for (const m of [solid, calm]) m.addEventListener('change', stale);
  long = root.scrollHeight - innerHeight;
  measure(top);
  if (bar.was) follow();
  wake();

  return {
    attach: (wake_, { slide, send }) => (film = { wake: wake_, slide, send, page: innerHeight, y: scrollY, dark: top.dark, deep: top.dark, lens: false, place: 0, wide: !root.classList.contains('below') }),
    release() {
      film = null;
      stale();
    },
    measure: () => measure(top),
    over: () => (pocket.matches ? innerHeight - hold.getBoundingClientRect().top : 0),
    run: (now, dt, state) => run(now, dt, Object.assign(film, state)),
    lens(always) {
      if (!top.lent && !always) return null;
      const w = top.w + top.flex * 4, h = top.h + top.flex * 3.6, k = 2 * top.r;
      return { x: top.x - (w - top.w) / 2, y: top.y - (h - top.h) / 2, width: w, height: h, round: top.r * h / top.h, band: SLIM.band * k, deep: SLIM.deep * k, soft: top.soft, clear: SLIM.clear, bend: ramp(top.bend, 0, 1) * top.bow };
    },
  };
}
createGlass();
})();
