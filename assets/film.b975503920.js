(()=>{'use strict';
const PLATES=[{"c":[1484.34,670.87],"R":395.86,"box":[1082,269,805,804],"turn":[0,0],"theta":-2.425},{"c":[1384.86,830.7],"R":473.44,"box":[905,351,960,729],"turn":[0.001833,0.04788],"theta":-1.99865},{"c":[1282.14,1013.3],"R":571.28,"box":[704,436,1156,644],"turn":[0.002021,0.070976],"theta":-1.73236},{"c":[1171.25,1347.55],"R":813.7,"box":[351,527,1569,553],"turn":[0.002084,0.085183],"theta":-1.54533},{"c":[1092.56,2003.05],"R":1403.22,"box":[0,593,1920,487],"turn":[0.002652,0.089061],"theta":-1.5008},{"c":[1048.15,3168.64],"R":2531.64,"box":[0,630,1920,450],"turn":[0.001043,0.087295],"theta":-1.51557},{"c":[1023.91,5660.06],"R":5001.76,"box":[0,652,1920,428],"turn":[0.000297,0.081434],"theta":-1.53939}],STARS=[[567,162,186],[72,297,175],[1206,1022,174],[259,293,170],[438,232,167],[1,222,165],[53,958,164],[933,625,162],[636,412,160],[584,425,160],[1918,795,160],[158,573,157],[920,850,156],[425,917,151],[434,726,149],[324,1060,148],[480,504,147],[909,438,145],[1168,1042,145],[594,994,143],[1188,246,141],[678,497,141],[297,1028,141],[908,660,139],[791,857,139],[1874,887,139],[1173,232,134],[973,813,134],[1538,192,133],[1826,150,132],[499,681,127],[769,754,127],[1918,747,124],[79,404,122],[362,838,119],[1868,220,118],[1749,300,118],[206,810,116],[977,170,114],[294,354,114],[141,424,112],[268,498,111],[485,204,110],[1262,306,110],[1759,344,110],[766,376,108],[268,429,106],[976,653,106],[761,392,102],[1910,887,101],[83,787,99],[296,376,97],[689,499,94],[1895,1037,94],[132,952,93],[800,702,92],[204,826,91],[187,391,90],[1083,878,90],[609,982,90],[1850,1044,88],[1828,395,86],[1848,430,86],[307,301,84],[754,466,84],[1004,966,82],[853,767,81],[780,302,78],[958,1074,77],[302,230,75],[153,571,75],[1001,351,74],[393,849,73],[1849,892,72],[553,988,72],[492,836,71],[246,473,70],[560,347,69],[196,993,68],[1918,629,66],[787,562,61],[184,781,59],[833,904,57],[583,346,56],[638,381,55],[1077,385,55],[1886,1072,54],[616,728,50],[1730,1074,48],[1155,167,47],[412,1067,45],[755,625,44],[342,621,38],[1118,939,36],[700,302,35],[124,450,34],[743,885,34],[1168,1003,33],[974,386,31],[164,1052,31],[958,662,30],[1262,294,29],[480,592,29],[687,757,26],[507,217,24],[376,238,24],[998,310,23],[4,182,22],[4,722,22],[384,275,21],[594,378,21],[1209,208,20],[488,338,19],[492,1004,15]],MEDIA=((m,at)=>{for(const n in m)if(!m[n].startsWith('data:'))m[n]=at+m[n];return m})({"sky":"assets/sky.f019fd42c4.webp","sea":"assets/sea.9f677d125d.webp","person":"assets/person.4fd29a9e6f.webp","mountain":"assets/mountain.1b5dd2f2b6.webp","ranges":"assets/ranges.165e3350dc.webp","deck":"assets/deck.34081b8dd8.webp","clouda":"assets/clouda.72c03eb3b5.webp","cloudb":"assets/cloudb.6e09afbe15.webp","sky-narrow":"assets/sky-narrow.3683645a97.webp","sea-narrow":"assets/sea-narrow.ae2b6c283e.webp","deck-narrow":"assets/deck-narrow.74e072119c.webp","earth0":"assets/earth0.15e8e84e68.webp","earth1":"assets/earth1.6e3b9b9251.webp","earth2":"assets/earth2.8577825f05.webp","earth3":"assets/earth3.709499c994.webp","earth4":"assets/earth4.16d8863f44.webp","earth5":"assets/earth5.2d49773017.webp","earth6":"assets/earth6.03928e503e.webp"},((document.currentScript||{}).src||'').replace(/assets\/[^/]*$/,''));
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
    if (tray) tray.closest('.finder').style.setProperty('--pill', Math.ceil(b.width) + 'px');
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
    stale();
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

const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const ramp = (x, a, b) => ease(clamp((x - a) / (b - a)));

function track(...keys) {
  const n = keys.length, h = [], d = [], m = [0];
  for (let i = 0; i < n - 1; i++) {
    h[i] = keys[i + 1][0] - keys[i][0];
    d[i] = (keys[i + 1][1] - keys[i][1]) / h[i];
  }
  for (let i = 1; i < n - 1; i++) {
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1];
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (a + b) / (a / d[i - 1] + b / d[i]);
  }
  m[n - 1] = 0;
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const s = (t - keys[i][0]) / h[i], r = 1 - s;
    return keys[i][1] * (1 + 2 * s) * r * r + m[i] * h[i] * s * r * r + keys[i + 1][1] * s * s * (3 - 2 * s) - m[i + 1] * h[i] * s * s * r;
  };
}

function undo(f, value) {
  let a = 0, b = 6;
  for (let i = 0; i < 26; i++) {
    const m = (a + b) / 2;
    if (f(m) < value) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

const DAWN = [1, .988, .745], GOLD = [1, .985, .62], DUSK = [1, .86, .62];
const LIMB = PLATES.map((p) => [Math.log(p.R), p.c[0], p.c[1] - p.R, p.theta, p.turn]);
const alongLimb = (k) => {
  const keys = LIMB.map((p) => [p[0], k(p)]);
  return track(...keys);
};
const limbX = alongLimb((p) => p[1]), limbTop = alongLimb((p) => p[2]), limbSun = alongLimb((p) => p[3]);
const limbTilt = alongLimb((p) => p[4][0]), limbTurn = alongLimb((p) => p[4][1]);

function rotation(x, y) {
  const a = Math.hypot(x, y);
  if (a < 1e-9) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const c = Math.cos(a), s = Math.sin(a), u = x / a, v = y / a, w = 1 - c;
  return [c + u * u * w, u * v * w, v * s, u * v * w, c + v * v * w, -u * s, -v * s, u * s, c];
}
const transpose = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const times = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]));
const PLATE_TURNS = PLATES.map((p) => rotation(...p.turn));

const growth = track([.42, 14.5], [.52, 10.6], [.6, 9.1], [.7, 8.45], [.8, 7.5], [1, LIMB[0][0]]);
const meets = (k) => 2 + undo((t) => -growth(t), -LIMB[k][0]) - 1e-5;
const SHOTS = [
  ['shore', 0, 1, ['sky', 'sea', 'person']],
  ['restage', 1, 2, ['sky', 'sea', 'person', 'mountain', 'ranges']],
  ['climb', 2, 2.2, ['sky', 'mountain', 'ranges', 'clouda', 'cloudb']],
  ['above', 2.2, 2.57, ['sky', 'mountain', 'clouda', 'cloudb', 'deck']],
  ['deck', 2.57, 2.76, ['deck', 'earth6', 'earth5']],
  ...[6, 5, 4, 3, 2, 1].map((k) => ['orbit', k === 6 ? 2.76 : meets(k), k === 1 ? 3 : meets(k - 1), ['earth' + k, 'earth' + (k - 1)]]),
  ['orbit', 3, 3, ['earth0']],
];
const [, RESTAGE, CLIMB, ABOVE, DECK, ORBIT] = SHOTS.map((shot) => shot[1]);
const NIGHTFALL = 2.205, DEEP = 2.72, ROCK = [1.28, 1.83], STAY = .1;

function berth(width, blocks, floor, wish, most, clear = 18) {
  let best = [0, wish, floor, 0];
  for (let y = 16; y < floor; y += 4) for (let x = 16; x < width; x += 6) {
    const r = Math.min(most, floor - y, x - 16, width - 16 - x, ...blocks.map(([left, top, right, bottom]) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)) - clear));
    const worth = r - .12 * Math.abs(x - wish);
    if (r > 0 && y > blocks[blocks.length - 1][1] && worth > best[0]) best = [worth, x, y, r];
  }
  return best.slice(1);
}

function direct(width, clear, low) {
  const tall = width < 1296, dx = width - 1920;
  const at = (x, anchor) => (tall ? x : x + anchor * dx);
  const head = low && berth(width, low.blocks.health, low.floor - clamp((low.floor - clear.health - 150) * .5, 0, 130), width * .56, width * .34);
  const bust = low ? head[2] / 315 : tall ? Math.min((1080 - clear.health - 14) / 930, width * 1.03 / 760, 1) : Math.min(1, (.518 * width - 40) / 790);
  const personX = low ? head[0] - 405 * bust : tall ? (width - 744 * bust) / 2 - 12 * bust : width - 790 * bust, stand = low ? head[1] + 620 * bust : 1080;
  const baseX = personX + 400 * bust;
  const neck = [personX + 188 * bust, stand - 328 * bust];
  const shore = neck[1] + 25 * bust;
  const heroSun = [1234 + .643 * dx, 839];
  const rock = tall ? clamp((1080 - clear.knowledge - 24) / 728, width / 1340, 1) : 1;
  const lower = tall ? Math.max(0, clear.knowledge + 24 - 1080 + 728 * rock) : 0;
  const peak = tall ? [width * .36, 1080 - 728 * rock + lower] : [309 + .4 * Math.min(dx, 0), 352];
  const hillsX = tall ? width - 560 : 940 + .4 * Math.min(dx, 0);
  const hills = tall ? 1 : Math.max(1, (width - hillsX) / 740);
  const morning = [peak[0] + 331 * rock, peak[1] + 163 * rock];
  const reaching = (y) => Math.max(rock, (1088 - y) / 728), tower = reaching(tall ? 560 : 540), crest = Math.min(peak[1], 1088 - 728 * tower);
  const summit = tall ? [width * .5, Math.max(560, peak[1] - 24)] : [at(740, .3), 540];
  const ball = low && berth(width, low.blocks.opportunity, low.floor - 14, width * .62, width * .46, 34);
  const world = low ? ball[2] / 396 : tall ? Math.min((1080 - clear.opportunity - 60) / 830, width * .46 / 396, 1) : Math.min(1, (.542 * width - 100) / 792);
  const worldAt = low ? ball.slice(0, 2) : tall ? [width * .56, 1080 - 396 * world - 26] : [width - 40 - 395.661 * world, 670.8725];

  const enter = track([0, tall ? width * 1.12 : 1920 + Math.max(dx, 0) + 60 - personX], [1, 0]);
  const near = track([0, tall ? 1.1 : 1.16], [1, 1]);
  const heroX = track([0, heroSun[0]], [1, neck[0]]), heroY = track([0, heroSun[1] - 6], [1, neck[1]]), sink = track([0, 839], [1, shore]);

  const shrink = track([0, 0], [.08, .03], [.3, 1.05], [.62, 3.55], [.74, 4.9]);
  const base = track([0, stand], [.1, stand + 4], [.32, 985], [.69, summit[1]], [1, peak[1] + 285 * bust * Math.exp(-4.9)]);
  const ridge = track([0, baseX + 30 * bust], [.7, summit[0]], [1, peak[0]]);
  const stone = track([.69, reaching(summit[1])], [1, rock]);
  const depth = track([0, 195], [.13, 290], [.3, 410], [.6, 430], [1, 285]);
  const follow = track([0, 0], [.34, 1]), leave = track([.66, 0], [1, 1]);
  const water = track([0, shore], [.4, shore + 24], [1, 1030]);
  const eclipse = track([.12, 0], [.4, 1], [.72, 1], [.95, 0]);
  const dawnOn = track([.56, 0], [.97, 1]);
  const spread = track([0, 320], [.4, 210], [1, 140]);

  const high = track([.1, 0], [.36, 1]);
  const px = track([0, peak[0]], [.16, peak[0] + 8], [.42, at(tall ? width * .5 : 820, .45)], [.57, at(tall ? width * .56 : 985, .55)]);
  const py = track([0, crest], [.24, tall ? crest + 14 : 492], [.42, tall ? crest + 24 : 604], [.57, 676]);
  const sunk = track([.19, peak[1] - crest], [.26, 0]);
  const scale = track([0, Math.log(rock)], [.12, Math.log(rock)], [.3, Math.log(tower * .52)], [.44, Math.log(.17)], [.57, Math.log(.035)]);
  const foot = track([.12, 1500], [.22, 990], [.3, 850], [.44, 706], [.57, 636]);
  const sunX = track([0, morning[0]], [.4, at(tall ? width * .76 : 965, .55)], [.62, at(tall ? width * .66 : 1181, .6)]);
  const sunY = track([0, morning[1]], [.24, tall ? 590 : 575], [.46, 646], [.6, 650]);
  const bankTop = track([.05, -1500], [.2, -300], [.42, 1130]), bankEnd = track([.012, -60], [.075, 560], [.15, 1080], [.2, 1500], [.4, 2600]);
  const rise = track([.2, .7], [.46, 1], [.78, 1.25]);
  const spreadDeck = track([.2, 1.34], [.5, 1.08], [.6, 1], [.8, .84]);
  const part = track([.56, -.34], [.64, .26], [.757, 1.32]);
  const thin = track([.38, 1], [.6, .42], [.78, .075], [.92, .02]);
  const dark = track([.42, 0], [.74, 1]);
  const flare = track([.46, 0], [.74, 1]);
  const fit = track([.6, 0], [1, 1]);

  const empty = { uPerson: [0, 0, 1, 0], uRanges: [0, 0, 1, 0], uPeak: [0, 0, 1, 0], uLight: [0, 0, 0, 9999], uBank: [0, 0, 0, 0], uDeck: [1, 1, 960, 0], uGlobe: [0, 0, 0, 0], uFlare: [0, 0], stars: 0, drift: [0, 0], globe: null };

  function shoreShot(t) {
    const k = bust * near(t), x = personX + enter(t);
    const sun = [heroX(t), heroY(t)];
    return {
      ...empty, scene: 'shore',
      uSun: sun, uHalo: [1, 320, 1, 1], uSunTint: DAWN,
      uSky: [1234 - sun[0], 0, 1, 0],
      uSea: [sun[0] - 1234, sink(t), 1, 0],
      uPerson: [x, stand - 950 * k, k, t > .001 ? 1 : 0],
    };
  }

  function restage(t) {
    const k = bust * Math.exp(-shrink(t));
    const floor = base(t), c = depth(t) * k;
    const top = [ridge(t), floor - c];
    const foot = top[0] - 30 * k;
    const head = [foot - 22 * k, floor - 610 * k];
    const f = follow(t), l = leave(t), size = Math.exp(-shrink(t)), rocks = stone(t);
    const locked = [mix(neck[0], head[0], f), mix(neck[1], Math.min(head[1] + 10 * f, floor - 12 * Math.min(1, rocks)), f)];
    const sun = [mix(locked[0], top[0] + 331 * rocks, l), mix(locked[1], top[1] + 163 * rocks, l)];
    return {
      ...empty, scene: 'restage',
      uSun: sun, uHalo: [1, spread(t), 1, 1], uSunTint: DAWN,
      uSky: [1234 - sun[0], 0, 1, 0],
      uSea: [sun[0] - 1234, water(t), 1 - ramp(t, .55, .85), 0],
      uRanges: [hillsX, 800 + lower + 150 * (1 - ramp(t, .4, .98)), hills, ramp(t, .45, .9)],
      uPeak: [...top, rocks, 1 - ramp(t, .66, 1)],
      uLight: [dawnOn(t), eclipse(t), eclipse(t), 9999],
      uPerson: [foot - 400 * k, floor - 950 * k, k, clamp((size - .012) / .02)],
    };
  }

  function climb(t, p) {
    const h = high(t), e = flare(t), below = 669, rocks = Math.exp(scale(t)), top = py(t) + sunk(t);
    const warm = {
      ...empty,
      uSun: [sunX(t), sunY(t)],
      uHalo: [1, mix(mix(140, 85, h), 24, e), mix(1, .85, e), 1], uSunTint: DAWN.map((v, i) => mix(mix(v, GOLD[i], h), DUSK[i], e)),
      uSky: [1234 - sunX(t), h, thin(t), dark(t)],
      uSea: [0, below, 0, 0],
      uPeak: [px(t), top, rocks, 0],
      uLight: [1 + t, 0, 0, Math.min(foot(t), top + 690 * rocks)],
      uBank: [bankTop(t), bankEnd(t), t > .012 && t < .42 ? 1 : 0, part(t)],
      uDeck: [spreadDeck(t), rise(t), 960 - 90 * t, 1],
    };
    if (p < ABOVE) return { ...warm, scene: 'climb', uPeak: [px(t), Math.max(top, 1080 - 728 * rocks), rocks, 0], uRanges: [hillsX, 800 + lower + 420 * ramp(t, 0, .3), hills, 1], uLight: [1, 0, 0, 9999] };
    const size = growth(t), R = Math.exp(size), v = fit(t);
    const zoom = mix(1, world, v);
    const middle = [limbX(size), limbTop(size) + R];
    const settled = [worldAt[0] - 1484.339 * world, worldAt[1] - 670.8725 * world];
    const loose = [at(tall ? width * .66 - 1181 : 0, .6), below - limbTop(Infinity)];
    const move = [mix(loose[0], settled[0], v), mix(loose[1], settled[1], v)];
    const globe = [middle[0] * zoom + move[0], middle[1] * zoom + move[1], R * zoom];
    if (p < DECK) return { ...warm, scene: 'above', uGlobe: [...globe, 0] };
    const angle = limbSun(size), sx = R > 5001 ? -Math.PI / 2 + Math.asin((1181 - middle[0]) / R) : angle;
    const low = ramp(t, .57, .74), lift = globe[2] + 19 * (1 - low);
    const sun = [globe[0] + lift * Math.cos(sx), globe[1] + lift * Math.sin(sx)];
    const seen = [mix(sunX(t), sun[0], low), mix(sunY(t), sun[1], low)];
    let i = 0;
    while (i < PLATES.length - 2 && R < PLATES[PLATES.length - 2 - i].R) i++;
    const nearPlate = PLATES.length - 1 - i, farPlate = nearPlate - 1;
    const turn = rotation(limbTilt(size), limbTurn(size) + .035 * (t - 1));
    const back = transpose(turn);
    return {
      ...warm, scene: p < ORBIT ? 'deck' : 'orbit',
      uSun: seen,
      uSea: [0, limbTop(size) * zoom + move[1], 0, 0],
      uGlobe: [...globe, ramp(8.9 - size, 0, .5) * (1 - ramp(8.6 - size, 0, 1.2))],
      uFlare: [low * low, ramp(t, .6, .8)],
      globe: {
        near: nearPlate, far: farPlate,
        blend: 1 - ramp(Math.log(PLATES[nearPlate].R) - size, 0, Math.log(PLATES[nearPlate].R / PLATES[farPlate].R)),
        matrices: [times(PLATE_TURNS[nearPlate], back), times(PLATE_TURNS[farPlate], back)],
      },
      stars: ramp(t, .72, .92), drift: [60 * (1 - v), -40 * (1 - v)],
    };
  }
  const shot = (p) => (p < RESTAGE ? shoreShot(clamp(p)) : p < CLIMB ? restage(p - 1) : climb(clamp(p - 2), p));

  function parting(p, away, [landX, landY, landR]) {
    const s = shot(p), [x, y, r, haze] = s.uGlobe;
    if (s.scene !== 'orbit') return s;
    const on = clamp((away - STAY) / (1 - STAY)), share = on * on * (1 + STAY) / (on + STAY), less = landR / r, size = r * less ** share, left = Math.abs(1 - less) < .001 ? 1 - share : (less ** share - less) / (1 - less), gone = ramp(away, 0, .3);
    const at = [mix(landX, x, left), mix(landY, y, left)], angle = Math.atan2(s.uSun[1] - y, s.uSun[0] - x);
    return {
      ...s,
      uGlobe: [...at, size, haze],
      uSun: [at[0] + size * Math.cos(angle), at[1] + size * Math.sin(angle)],
      uHalo: [size / r, s.uHalo[1], s.uHalo[2] * (1 - gone), 1 - gone],
      uFlare: [s.uFlare[0] * (1 - gone), s.uFlare[1]],
      share, light: ramp(away, 0, .12) * (1 - ramp(r / (395.661 * world), 1.1, 1.6)),
    };
  }
  return (p, away = 0, land) => (away && land ? parting(p, away, land) : shot(p));
}

const VERTEX = `#version 300 es
precision highp float;
uniform vec4 uView;
uniform vec2 uSun;
uniform vec4 uPerson,uPeak;
uniform sampler2D tPerson,tMountain;
uniform float uPixel;
out vec2 at;
flat out float open;
flat out vec3 lods;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;
  gl_Position=vec4(q*2.-1.,0,1);
  at=uView.xy+vec2(q.x,1.-q.y)*uView.zw;
  open=1.;
  lods=vec3(max(0.,-log2(uPixel)-.3),-log2(uPeak.z*uPixel),-log2(uPerson.z*uPixel));
#ifdef PERSON
  vec2 a=(uSun-uPerson.xy)/uPerson.z/vec2(790,950);
  if(a==clamp(a,0.,1.))open*=1.-textureLod(tPerson,a,3.).a*smoothstep(.02,.13,uPerson.z);
#endif
#ifdef MOUNTAIN
  vec2 b=((uSun-uPeak.xy)/uPeak.z+vec2(549,9))/vec2(1420,737);
  if(b==clamp(b,0.,1.))open*=1.-textureLod(tMountain,b,3.).a;
#endif
}`;

const FRAGMENT = `
precision highp float;
in vec2 at;
flat in float open;
flat in vec3 lods;
out vec4 color;
uniform vec2 uSun;
uniform vec4 uHalo,uSky,uSea,uRanges,uPerson,uPeak,uLight,uBank,uDeck,uGlobe;
uniform vec3 uSunTint;
uniform vec2 uFlare;
uniform mat3 uNear,uFar;
uniform vec4 uNearBox,uFarBox;
uniform vec3 uNearAt,uFarAt;
uniform float uMix,uPixel;
uniform sampler2D tSky,tAir,tSea,tRanges,tPerson,tMountain,tCloudA,tCloudB,tDeck,tNear,tFar;
const vec3 INK=vec3(.030,.016,.012);
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}

vec4 pick(sampler2D t,vec2 p){return textureLod(t,p,lods.x);}

vec3 sky(vec2 f,float h,float r){
  vec3 c=vec3(0);
#ifdef WARM
  if(uSky.y<1.)c=pick(tSky,vec2((f.x+uSky.x)/1920.,f.y/1080.)).rgb;
#endif
#ifdef HIGH
  vec3 blue=textureLod(tAir,vec2(h/uSky.z/660.,.5),0.).rgb;
  float thin=uSky.w*smoothstep(-.35,1.,h/(uSky.z*900.)+uSky.w-.55);
  blue=mix(blue,vec3(.007,.007,.017),thin);
#ifdef WARM
  c=mix(c,blue,clamp(uSky.y*2.1-f.y/1080.*1.1,0.,1.));
#else
  c=blue;
#endif
#endif
  vec3 tint=uSunTint;
#ifdef HIGH
  tint=mix(tint,vec3(1.,.63,.44),uSky.y*smoothstep(12.,120.,r));
#endif
  c=mix(c,tint,min(1.,1.15*exp(-r/uHalo.y))*uHalo.z);
#ifdef HIGH
  c+=uFlare.x*vec3(1,.46,.25)*(.94*exp(-r/38.)+.44*exp(-r/110.));
#endif
  c=mix(c,vec3(1),smoothstep(26.,14.,r)*uHalo.w);
  return c;
}

#ifdef PLANET
vec4 plate(sampler2D t,vec3 n,vec3 cam,vec4 box){
  vec2 p=(cam.xy+cam.z*n.xy-box.xy)/box.zw;
  vec2 end=box.xy+box.zw;
  float inside=step(0.,p.y)*(end.y<1079.?step(p.y,1.):smoothstep(0.,60.,(1.-p.y)*box.w));
  inside*=box.x>0.?step(0.,p.x):smoothstep(0.,60.,p.x*box.z);
  inside*=end.x<1919.?step(p.x,1.):smoothstep(0.,60.,(1.-p.x)*box.z);
  inside*=smoothstep(.0,.06,n.z);
  return vec4(textureLod(t,p,max(0.,lods.x-log2(cam.z/uGlobe.z))).rgb,inside);
}
#endif

vec3 ground(vec2 f,float r){
  float top=uSea.y;
#if defined(PLANET)||defined(DECK)
  vec2 d=(f-uGlobe.xy)/uGlobe.z;
  float reach=uGlobe.z*uGlobe.z-(f.x-uGlobe.x)*(f.x-uGlobe.x);
  top=reach>0.?uSea.y+(f.x-uGlobe.x)*(f.x-uGlobe.x)/(uGlobe.z+sqrt(reach)):4000.;
#endif
  float h=max(top-f.y,0.);
#if defined(PLANET)||defined(DECK)
  if(uGlobe.z<20000.)h=max((length(d)-1.)*uGlobe.z,0.);
#endif
  vec3 c=sky(f,h,r);
#ifdef SEA
  if(uSea.z>0.){
    vec2 s=vec2((f.x-uSea.x)/1920.,(f.y-uSea.y+6.)/330.);
    if(s.y>0.)c=mix(c,pick(tSea,vec2(s.x,min(s.y,.997))).rgb,smoothstep(0.,.012,s.y)*uSea.z);
  }
#endif
#ifdef RANGES
  if(uRanges.w>0.){
    vec2 s=(f-uRanges.xy)/vec2(740.*uRanges.z,280);
    if(s.y>0.){
      s.y=min(s.y,.996);
      vec4 g=pick(tRanges,vec2(max(s.x,.004),s.y));
      c=mix(c,g.rgb/max(g.a,.01),g.a*uRanges.w);
    }
  }
#endif
#ifdef DECK
  float cover=0.;
  vec3 deck=c;
  if(f.y>top-2.&&uDeck.w>0.){
    float y=f.y-top;
    y=uDeck.y<1.?y*(1.+(1./uDeck.y-1.)*max(0.,1.-y/411.)):y/uDeck.y;
    vec2 s=vec2((f.x-960.)/uDeck.x+uDeck.z,y)/vec2(1920,411);
    vec3 k=pick(tDeck,vec2(s.x,abs(s.y)+.004)).rgb;
    float l=luma(k);
    float gap=uBank.w;
    cover=smoothstep(gap-.20,gap+.16,l+.10*smoothstep(0.,300.,y)-.16*smoothstep(90.,0.,y));
    cover*=uDeck.w;
    deck=mix(k,l*vec3(.92,.93,1.12)+k*.12,.72*smoothstep(.15,.9,gap));
#ifndef PLANET
    c=mix(c,k,cover*smoothstep(-1.5,2.5,f.y-top));
#endif
  }
#endif
#ifdef PLANET
  float q=dot(d,d);
  if(q<1.0001||(uGlobe.z>20000.&&f.y>top)){
    vec3 n=vec3(d,sqrt(max(1.-q,0.)));
    vec4 a=uMix>0.?plate(tNear,uNear*n,uNearAt,uNearBox):vec4(0);
    vec4 b=plate(tFar,uFar*n,uFarAt,uFarBox);
    vec3 e=mix(b.rgb,a.rgb,a.a*uMix);
    float edge=uGlobe.z>20000.?f.y-top:(1.-sqrt(q))*uGlobe.z;
    e=mix(e,e*.75+vec3(.36,.43,.62)*.6,uGlobe.w*smoothstep(520.,0.,edge));
#ifdef DECK
    e=mix(e,deck,cover);
    c=mix(c,e,mix(smoothstep(-.7,.7,edge),smoothstep(-1.5,2.5,edge),cover));
#else
    c=mix(c,e,smoothstep(-.7,.7,edge));
#endif
  }
  float past=uGlobe.z>20000.?top-f.y:(sqrt(q)-1.)*uGlobe.z;
  float o=max(past,0.);
  vec3 rim=vec3(.14*exp(-o/3.)+.025*exp(-o/30.),.35*exp(-o/5.)+.02*exp(-o/30.),.70*exp(-o/7.)+.09*exp(-o/30.));
  c+=rim*uFlare.y*smoothstep(-2.5,0.,past);
  c+=uFlare.x*vec3(1,.62,.42)*.55*exp(-r/26.);
  c=mix(c,vec3(1),smoothstep(19.,11.,r)*uFlare.x);
#endif
  return c;
}

#ifdef MOUNTAIN
float inside(vec2 t,float lod){
  vec2 o=exp2(lod)*vec2(.35,.85)/vec2(1420,737),q=exp2(lod)*vec2(.85,-.35)/vec2(1420,737);
  return .25*(textureLod(tMountain,t+o,lod).a+textureLod(tMountain,t-o,lod).a+textureLod(tMountain,t+q,lod).a+textureLod(tMountain,t-q,lod).a);
}
vec4 rock(vec2 f){
  vec2 s=(f-uPeak.xy)/uPeak.z+vec2(549,9);
#ifdef DECK
  float far=max(62.-s.x,0.);
  if(far>0.){s.y-=far*1.02;s.x=62.+far;}
#else
  float far=max(-s.x,0.);
  if(far>0.){s.y-=far*1.02;s.x=far;}
#endif
  if(s.y<=0.||s.x>=1420.)return vec4(0);
#ifdef DECK
  float foot=uLight.w,fade=26.+50.*uPeak.z;
  if(f.y>foot-fade-34.)foot+=min(34.,90.*uPeak.z)*(textureLod(tDeck,vec2(f.x/900.,.55),1.).r-.5);
  float stand=smoothstep(foot+22.,foot-fade,f.y);
  if(stand<=0.)return vec4(0);
#endif
  vec2 t=vec2(s.x/1420.,min(s.y/737.,.998));
  vec4 m=textureLod(tMountain,t,max(lods.y-.3,0.));
  if(m.a<=0.)return vec4(0);
  vec3 k=m.rgb/max(m.a,.01);
  if(uLight.x<1.||uPeak.w>0.||far>0.){
    float away=distance(f,uSun);
    float shade=min(1.,uPeak.w*6.);
    shade=1.5*uPeak.w*smoothstep(900.,0.,s.x-far)+.6*shade*smoothstep(460.,0.,s.x-far)+.7*smoothstep(0.,260.,far);
    float g=smoothstep(0.,.85,uLight.x*2.7-away/1050.-(1.-luma(k))*.5-(uPeak.w>0.?shade:0.));
    vec3 dark=mix(INK,k*vec3(.36,.35,.44)+INK*.5,smoothstep(.30,.95,uLight.x-away/3600.));
    if(uLight.y>0.)dark+=uSunTint*vec3(.9,.42,.16)*uLight.y*(1.-inside(t,max(lods.y,0.)+3.6))*exp(-away/260.);
    k=mix(dark,k,g);
  }
#ifdef DECK
  k=mix(k,k*vec3(.50,.47,.56),smoothstep(0.,90.,far));
  m.a*=stand;
#endif
  return vec4(k,m.a);
}
#endif

#ifdef PERSON
vec4 person(vec2 f){
  vec2 s=(f-uPerson.xy)/uPerson.z/vec2(790,950);
  float cloth=uLight.z*smoothstep(.80,.96,s.y);
  if(s.y>1.)s.y=max(.998,s.y-(uLight.z>0.?.4:1.6));
  if(uPerson.w<=0.||s!=clamp(s,0.,1.))return vec4(0);
  vec4 m=textureLod(tPerson,s,max(lods.z-.3,0.));
  if(m.a<=0.)return vec4(0);
  vec3 k=mix(m.rgb*mix(1.,.55,uLight.z),INK*m.a,cloth);
  if(uLight.z>0.&&uPerson.z>.16){
    float soft=textureLod(tPerson,s,max(lods.z,0.)+4.).a;
    k+=m.a*(1.-soft)*(1.-cloth)*uSunTint*vec3(1.,.50,.20)*uLight.z*1.5*smoothstep(.16,.42,uPerson.z)*exp(-distance(f,uSun)/(90.+260.*uPerson.z));
  }
  return vec4(k,m.a)*uPerson.w;
}
#endif

#ifdef BANK
vec4 bank(vec2 f,float r,out float body){
  body=0.;
  vec2 s=vec2(f.x/1920.+.02,(f.y-uBank.x)/1080.);
  vec2 u=vec2(.93-f.x/1920.,(uBank.y-f.y)/1080.);
  if(uBank.z<=0.||s.y<=0.||u.y<=0.)return vec4(0);
  vec4 a=textureLod(tCloudA,s,0.),b=textureLod(tCloudB,u,0.);
  body=max(a.r,step(1.,s.y))*max(b.r,step(1.,u.y));
  if(body<=.002)return vec4(0);
  float fine=textureLod(tCloudA,s*vec2(1.7,1.9)+vec2(.31,.12),0.).r-textureLod(tCloudA,s*vec2(-1.2,1.3)+vec2(.2,-.35),0.).r;
  float l=mix(a.g,b.g,.45)+.10*fine;
  float thick=mix(uBank.z*.62+.12*fine,1.,smoothstep(480.,660.,f.y));
  vec3 k=mix(vec3(.90,.75,.69),vec3(1.,.95,.875),smoothstep(.68,1.,l));
  k=mix(k,vec3(1.,.90,.70),.8*exp(-r/190.));
  return vec4(k,clamp(body*thick,0.,1.));
}
#endif

void main(){
  vec2 f=at;
  float r=distance(f,uSun)/uHalo.x,behind=1.,left=1.;
  vec3 c=vec3(0);
#ifdef BANK
  float body;
  vec4 mist=bank(f,r,body);
  behind=1.-mist.a;
#endif
  if(behind>.003){
#ifdef PERSON
    vec4 who=person(f);
    left=1.-who.a;
#endif
#ifdef MOUNTAIN
    vec4 stone=vec4(0);
#ifdef PERSON
    float sunk=uLight.z*smoothstep(.62,.78,(f.y-uPerson.y)/uPerson.z/950.);
    if(left>.003||sunk>0.)stone=rock(f);
    who*=1.-stone.a*sunk;
    left=1.-who.a;
#else
    if(left>.003)stone=rock(f);
#endif
    left*=1.-stone.a;
#endif
    if(left>.003)c=ground(f,r);
#ifdef MOUNTAIN
    c=mix(c,stone.rgb,stone.a);
#endif
#ifdef PERSON
    c=c*(1.-who.a)+who.rgb;
#endif
#if defined(WARM)||defined(DECK)
    if(r<720.){
      float veil=open*uHalo.w*(1.-uFlare.x)*(.62*exp(-r/34.)+.20*exp(-r/120.));
      c=1.-(1.-c)*(1.-veil*vec3(1,.86,.56));
    }
#endif
  }
#ifdef BANK
  if(body>0.){
    c=mix(c,mist.rgb,mist.a);
    c=mix(c,vec3(1.,.985,.93),body*.85*exp(-r*r/1500.));
  }
#endif
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  color=vec4(c,1);
}`;

const POINTS = [`#version 300 es
precision highp float;
uniform vec4 uView;
uniform vec4 uGlobe,uDots;
uniform float uSize;
in vec4 spot;
out float glow;
void main(){
  vec2 p=vec2(mod(spot.x+uDots.x*spot.w,uDots.z),spot.y+uDots.y*spot.w);
  float hidden=step(distance(p,uGlobe.xy),uGlobe.z+2.);
  glow=spot.z*uDots.w*(1.-hidden);
  gl_Position=vec4((p.x-uView.x)/uView.z*2.-1.,1.-(p.y-uView.y)/uView.w*2.,0,1);
  gl_PointSize=uSize;
}`, `#version 300 es
precision highp float;
in float glow;
uniform vec3 uInk;
out vec4 color;
void main(){float r=length(gl_PointCoord-.5)*2.;color=vec4(uInk*glow*smoothstep(1.,.15,r),0);}`];

const GLASS = [`#version 300 es
precision highp float;
uniform vec4 uQuad;
uniform vec2 uScreen;
out vec2 at;
void main(){
  vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);
  at=uQuad.xy+q*uQuad.zw;
  gl_Position=vec4(at.x/uScreen.x*2.-1.,1.-at.y/uScreen.y*2.,0,1);
}`, `#version 300 es
precision highp float;
in vec2 at;
out vec4 color;
uniform vec4 uBar,uStrip,uLens;
uniform vec2 uShape;
uniform sampler2D tStrip;
const vec2 RING[6]=vec2[](vec2(1,0),vec2(.5,.866),vec2(-.5,.866),vec2(-1,0),vec2(-.5,-.866),vec2(.5,-.866));
vec3 under(vec2 p){vec2 s=(p-uStrip.xy)/uStrip.zw;return textureLod(tStrip,vec2(s.x,1.-s.y),0.).rgb;}
void main(){
  vec2 h=uBar.zw*.5,p=at-uBar.xy-h,q=abs(p)-h+uShape.x;
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-uShape.x;
  if(d>.5)discard;
  vec2 n=max(q.x,q.y)>0.?normalize(max(q,0.)+1e-4)*sign(p):vec2(0,sign(p.y));
  float u=clamp(1.+d/uLens.x,0.,1.),w=mix(uLens.w,uLens.z,smoothstep(0.,.6,u)*uShape.y);
  vec2 o=at-n*u*u*uLens.y*uShape.y;
  vec3 c=under(o)*.1175;
  for(int i=0;i<6;i++)c+=under(o+RING[i]*w)*.093+under(o+RING[i].yx*w*2.1)*.0541;
  c=mix(vec3(dot(c,vec3(.213,.715,.072))),c,1.35);
  float a=smoothstep(.5,-.5,d);
  color=vec4(c*a,a);
}`];

const AIR = [[0,236,162,110],[3,228,157,106],[20,230,158,99],[50,205,146,101],[100,169,129,103],[170,131,112,105],[260,96,95,104],[370,69,82,107],[500,50,74,107],[660,38,67,109]];
const SCENES = {
  shore: 'WARM SEA PERSON',
  restage: 'WARM SEA RANGES MOUNTAIN PERSON',
  climb: 'WARM HIGH RANGES MOUNTAIN BANK',
  above: 'WARM HIGH DECK MOUNTAIN BANK',
  deck: 'HIGH DECK PLANET',
  orbit: 'HIGH PLANET',
};
const MIRRORED = new Set(['sky', 'sea', 'ranges', 'deck', 'clouda', 'cloudb']);

function createFilm(canvas, stars, plates) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const textures = new Map(), programs = new Map(), units = ['tSky', 'tAir', 'tSea', 'tRanges', 'tPerson', 'tMountain', 'tCloudA', 'tCloudB', 'tDeck', 'tNear', 'tFar'];
  const files = ['sky', 'air', 'sea', 'ranges', 'person', 'mountain', 'clouda', 'cloudb', 'deck'];
  const compile = gl.getExtension('KHR_parallel_shader_compile');
  let live = false;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  };
  function link(vertex, fragment) {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fragment));
    gl.bindAttribLocation(p, 0, 'spot');
    gl.linkProgram(p);
    return { p, at: null };
  }
  const until = (test) => new Promise((go) => {
    const look = () => (gl.isContextLost() || test() ? go() : setTimeout(look, 12));
    look();
  });
  function finished() {
    const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return until(() => gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.SIGNALED);
  }
  function use(entry) {
    if (!entry.at) {
      if (!gl.getProgramParameter(entry.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(entry.p) + gl.getAttachedShaders(entry.p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
      entry.at = {};
      const n = gl.getProgramParameter(entry.p, gl.ACTIVE_UNIFORMS);
      gl.useProgram(entry.p);
      for (let i = 0; i < n; i++) {
        const { name } = gl.getActiveUniform(entry.p, i);
        entry.at[name] = gl.getUniformLocation(entry.p, name);
        const unit = units.indexOf(name);
        if (unit >= 0) gl.uniform1i(entry.at[name], unit);
      }
    }
    gl.useProgram(entry.p);
    return entry.at;
  }
  function program(scene) {
    if (!programs.has(scene)) {
      const head = '#version 300 es\n' + SCENES[scene].split(' ').map((d) => '#define ' + d + '\n').join('');
      programs.set(scene, link(VERTEX.replace('#version 300 es\n', head), head + FRAGMENT));
    }
    return programs.get(scene);
  }
  const dots = link(...POINTS), glass = link(...GLASS);
  async function linked(scene) {
    for (const entry of [program(scene), dots, glass]) {
      await until(() => entry.at || !compile || gl.getProgramParameter(entry.p, compile.COMPLETION_STATUS_KHR));
      use(entry);
    }
  }

  function keep(name, source) {
    const t = gl.createTexture(), flat = !!source.data, wrap = MIRRORED.has(name) ? gl.MIRRORED_REPEAT : gl.CLAMP_TO_EDGE;
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (flat) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, source.width, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.data);
    else {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !(self.ImageBitmap && source instanceof ImageBitmap));
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    }
    if (!flat) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, flat ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (textures.has(name)) gl.deleteTexture(textures.get(name));
    textures.set(name, t);
    if (source.close) source.close();
  }
  const air = new Uint8Array(1024);
  for (let i = 0, k = 0; i < 256; i++) {
    const h = i / 255 * 660;
    while (AIR[k + 2] && h > AIR[k + 1][0]) k++;
    const [a, ...from] = AIR[k], [b, ...to] = AIR[k + 1], t = clamp((h - a) / (b - a));
    from.forEach((v, j) => (air[i * 4 + j] = mix(v, to[j], t)));
    air[i * 4 + 3] = 255;
  }
  keep('air', { data: air, width: 256 });
  const blank = textures.get('air'), queue = [];

  const cloud = gl.createBuffer(), spots = gl.createVertexArray();
  gl.bindVertexArray(spots);
  gl.bindBuffer(gl.ARRAY_BUFFER, cloud);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(stars.flatMap(([x, y, v], i) => [x, y, v / 200, .6 + (i % 5) * .1])), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  const none = gl.createVertexArray();
  gl.bindVertexArray(none);
  gl.disable(gl.DEPTH_TEST);

  const strip = { t: gl.createTexture(), f: gl.createFramebuffer(), w: 0, h: 0 };
  function sizeStrip(w, h) {
    if (strip.w === w && strip.h === h) return;
    Object.assign(strip, { w, h });
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, strip.t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, strip.f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, strip.t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function layers(s, view, bare, pixels) {
    const u = use(program(s.scene));
    files.forEach((name, i) => {
      if (!u[units[i]]) return;
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, textures.get(name) || blank);
    });
    const put = (name, ...v) => u[name] && gl['uniform' + v.length + 'f'](u[name], ...v);
    put('uView', ...view);
    put('uPixel', pixels / view[3]);
    for (const name of ['uSun', 'uHalo', 'uSunTint', 'uSky', 'uSea', 'uRanges', 'uPerson', 'uPeak', 'uLight', 'uBank', 'uDeck', 'uGlobe', 'uFlare']) put(name, ...s[name]);
    if (s.globe && u.tNear) {
      const { near, far, blend, matrices } = s.globe;
      [near, far].forEach((k, j) => {
        gl.activeTexture(gl.TEXTURE9 + j);
        gl.bindTexture(gl.TEXTURE_2D, textures.get('earth' + k) || blank);
        const tag = j ? 'uFar' : 'uNear';
        gl.uniformMatrix3fv(u[tag], true, matrices[j]);
        put(tag + 'Box', ...plates[k].box);
        put(tag + 'At', ...plates[k].c, plates[k].R);
      });
      put('uMix', blend);
    }
    gl.bindVertexArray(none);
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (bare || !(s.stars > 0)) return;
    const d = use(dots);
    gl.uniform4f(d.uView, ...view);
    gl.uniform4f(d.uGlobe, ...s.uGlobe);
    gl.uniform4f(d.uDots, s.drift[0], s.drift[1], Math.max(1920, view[2]), s.stars);
    gl.uniform1f(d.uSize, Math.max(2, 3.1 * pixels / view[3]));
    gl.uniform3f(d.uInk, .86, .88, 1);
    gl.bindVertexArray(spots);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, stars.length);
  }

  function rehearse(s) {
    sizeStrip(strip.w || 64, strip.h || 36);
    for (const target of [strip.f, null]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, 8, 8);
      layers(s, [0, 0, 1920, 1080], !!target, 8);
    }
  }

  function draw(s, frame, bar) {
    const unit = 1080 / (frame.seen || frame.height), next = queue.shift();
    if (bar) {
      const pad = 10, box = [bar.x - pad, bar.y - pad, bar.width + pad * 2, bar.height + pad * 2], fine = .7 * Math.min(1, canvas.height / frame.height);
      sizeStrip(...[box[2], box[3]].map((v) => Math.ceil(v * fine / 16) * 16));
      gl.bindFramebuffer(gl.FRAMEBUFFER, strip.f);
      if (next) {
        gl.viewport(0, 0, 8, 8);
        layers(next, [0, 0, 1920, 1080], true, 8);
      }
      gl.viewport(0, 0, strip.w, strip.h);
      layers(s, box.map((v) => v * unit), true, strip.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      bar.box = box;
    }
    if (next) {
      gl.viewport(0, 0, 8, 8);
      layers(next, [0, 0, 1920, 1080], false, 8);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    layers(s, [0, 0, frame.width * unit, frame.height * unit], false, canvas.height);
    if (!bar) return;
    const u = use(glass), m = 1;
    gl.activeTexture(gl.TEXTURE15);
    gl.bindTexture(gl.TEXTURE_2D, strip.t);
    gl.uniform1i(u.tStrip, 15);
    gl.uniform4f(u.uQuad, bar.x - m, bar.y - m, bar.width + m * 2, bar.height + m * 2);
    gl.uniform2f(u.uScreen, frame.width, frame.height);
    gl.uniform4f(u.uBar, bar.x, bar.y, bar.width, bar.height);
    gl.uniform4f(u.uStrip, ...bar.box);
    gl.uniform4f(u.uLens, bar.band, bar.deep, bar.clear, bar.soft);
    gl.uniform2f(u.uShape, bar.round, bar.bend);
    gl.bindVertexArray(none);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  return { gl, queue, linked, keep, has: (name) => textures.has(name), rehearse, draw, finished, start: () => (live = true), live: () => live };
}

const TOGETHER = 4, AGAIN = [500, 1500], NARROW = 740, SMALL = 4, GAP = 16;
const CUTS = {
  sky: { x: 632, width: 1124, height: 1080, full: [1920, 1080] },
  sea: { x: 740, width: 1020, height: 264, full: [1920, 330] },
  deck: { x: 0, width: 784, height: 411, full: [1920, 411] },
};

function uncut(source, { x, width, height, full }) {
  const whole = document.createElement('canvas'), small = full.map((v) => Math.round(v / SMALL));
  [whole.width, whole.height] = full;
  const pen = whole.getContext('2d', { alpha: false });
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(source, 0, height + GAP, ...small, 0, 0, ...full);
  pen.drawImage(source, 0, 0, width, height, x, 0, width, height);
  if (source.close) source.close();
  return whole;
}

const file = (media, name, narrow) => media[narrow && CUTS[name] ? name + '-narrow' : name];
const foreseen = new Map(), lent = new Map();

function ask(url, priority) {
  const answer = foreseen.get(url) || fetch(url, { priority }).then((a) => {
    if (!a.ok) throw new Error(a.status + ' ' + url);
    return a.blob();
  });
  foreseen.delete(url);
  return answer;
}

function foresee(url) {
  const answer = ask(url, 'low');
  answer.catch(() => {});
  foreseen.set(url, answer);
}

function createLoader(film, media, { narrow, needed, free, calm, poses, changed, failed }) {
  const asked = new Map(), decoded = new Map(), stale = new Set(), ready = new Set();
  const compiling = new Set(), linked = new Set(), prepared = new Set();
  let flying = 0, busy = false, over = false, broken = false;
  const address = (name) => file(media, name, narrow);
  const pause = (ms) => new Promise((go) => setTimeout(go, ms));
  const idle = () => new Promise((go) => (self.requestIdleCallback ? requestIdleCallback(go, { timeout: 180 }) : setTimeout(go, 24)));
  const next = () => (calm() ? idle() : new Promise((go) => requestAnimationFrame(() => setTimeout(go))));

  async function picture(url, priority) {
    const blob = await ask(url, priority);
    if (lent.get(url) === '') lent.set(url, URL.createObjectURL(blob));
    try {
      return await createImageBitmap(blob, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
    } catch {
      const image = new Image();
      image.src = URL.createObjectURL(blob);
      await image.decode();
      URL.revokeObjectURL(image.src);
      return image;
    }
  }

  async function bring(name, priority) {
    const url = address(name), cut = narrow && CUTS[name];
    asked.set(name, url);
    flying++;
    let source;
    for (let i = 0; !source; i++) {
      try {
        source = await picture(url, priority);
      } catch (e) {
        if (i === AGAIN.length) throw e;
        await pause(AGAIN[i]);
      }
    }
    flying--;
    if (asked.get(name) === url) decoded.set(name, { source, cut });
    look();
  }

  function look() {
    if (over) return;
    const list = needed(), now = film.live() && list.length ? list[0][3] : [];
    for (const name of new Set([...stale, ...list.flatMap((part) => part[3])])) {
      if (flying === TOGETHER) break;
      if (asked.get(name) !== address(name)) bring(name, now.includes(name) ? 'high' : 'low').catch(stop);
    }
    work();
  }

  function compiled(scene) {
    if (!compiling.has(scene)) {
      compiling.add(scene);
      film.linked(scene).then(() => {
        linked.add(scene);
        work();
      }, stop);
    }
    return linked.has(scene);
  }

  async function practise(part) {
    for (const s of poses(part)) {
      if (film.live()) film.queue.push(s);
      else {
        film.rehearse(s);
        await film.finished();
      }
    }
  }

  async function prepare(part) {
    await practise(part);
    prepared.add(part[0]);
    changed();
  }

  async function finish(part) {
    await practise(part);
    ready.add(part);
    changed();
  }

  async function hang(name) {
    const { source, cut } = decoded.get(name);
    decoded.delete(name);
    film.keep(name, cut ? uncut(source, cut) : source);
    await film.finished();
    if (stale.delete(name)) changed();
  }

  function job() {
    const list = needed();
    for (const name of stale) if (decoded.has(name)) return () => hang(name);
    for (const part of list) {
      if (!free(part)) continue;
      const name = part[3].find((n) => decoded.has(n));
      if (name) return () => hang(name);
      if (!part[3].every(film.has)) continue;
      if (prepared.has(part[0])) return () => finish(part);
      if (compiled(part[0])) return () => prepare(part);
    }
    const left = (ready.size ? SHOTS : list.slice(0, 1)).find((part) => !prepared.has(part[0]));
    return left && compiled(left[0]) && calm() ? () => prepare(left) : null;
  }

  async function work() {
    if (busy) return;
    busy = true;
    try {
      while (!over && job()) {
        await next();
        const task = !over && job();
        if (task) await task();
      }
    } catch (e) {
      stop(e);
    }
    busy = false;
  }

  function stop(e) {
    if (broken) return;
    broken = over = true;
    failed(e);
  }

  function rest(on) {
    over = on || broken;
    look();
  }

  function widen() {
    if (!narrow) return;
    for (const name in CUTS) {
      if (!asked.has(name)) continue;
      stale.add(name);
      decoded.delete(name);
    }
    narrow = false;
    look();
  }
  return { ready, look, widen, rest, close: () => (broken = over = true) };
}

function createMover({ stiff, kick, most, near }, at = 0) {
  const m = {
    at, goal: at, speed: 0,
    get still() {
      return m.at === m.goal;
    },
    set(to) {
      m.at = m.goal = to;
      m.speed = 0;
    },
    send(to) {
      const away = to - m.at, way = Math.sign(away);
      m.goal = to;
      m.speed = way * Math.min(stiff * Math.abs(away), Math.max(kick, m.speed * way));
    },
    step(dt) {
      const away = m.at - m.goal, pull = m.speed + stiff * away, fade = Math.exp(-stiff * dt);
      const to = m.goal + (away + pull * dt) * fade, way = Math.sign(to - m.at);
      if (Math.abs(to - m.at) > most * dt) {
        m.speed = way * most;
        m.at += m.speed * dt;
      } else {
        m.speed = (m.speed - stiff * pull * dt) * fade;
        m.at = to;
      }
      if (Math.abs(m.goal - m.at) < near && Math.abs(m.speed) < 20 * near) m.set(m.goal);
      return !m.still;
    },
  };
  return m;
}

function createGestures({ pace = 1000 } = {}) {
  const REAL = 3, SHORT = 160, LONG = 330, APART = 230, TICK = 4.000244140625, RHYTHM = 95, WINDOW = 90, HALF = 450;
  let last = -1e6, stepped = -1e6, way = 0, sum = 0, spent = false, back = 0, events = 0, peak = 0, low = 0, lowest = 0, gaps = [], trail = [], doubt = null, pause = null;
  const total = (list) => list.reduce((s, [, size]) => s + size, 0);
  const heard = (from, to) => total(trail.filter(([t]) => t > from && t <= to));
  const usual = () => (gaps.length ? [...gaps].sort((a, b) => a - b)[gaps.length >> 1] : RHYTHM);
  const speedAt = (time, span = 260) => {
    const long = Math.min(span, time - trail[0][0] + 16);
    return heard(time - long, time) / long;
  };

  function notched() {
    const least = Math.min(...trail.map((e) => e[1]));
    return least >= 30 && trail.every(([, size]) => Math.abs(size / least - Math.round(size / least)) < .02);
  }

  function leftover(before, gap, size) {
    if (events < 3) return false;
    const speed = speedAt(before), due = speed * gap, least = .35 * Math.min(due, speedAt(before, 110) * gap);
    if (notched()) return size > 2.2 * Math.max(...trail.slice(-4).map((e) => e[1])) && size > .6 * due;
    if (size > 2 * due + 3 || (due > 40 ? size < least : gap > LONG)) return false;
    if (due <= 40) doubt = { at: before, speed, sum: 0 };
    return true;
  }

  function begin(to, rhythm = []) {
    way = to;
    sum = events = 0;
    spent = false;
    gaps = rhythm;
    trail = [];
    doubt = pause = null;
  }

  function step(time, what) {
    stepped = time;
    spent = true;
    peak = low = 0;
    return what;
  }

  function again(time, size) {
    begin(way);
    trail = [[time, size]];
    events = 1;
    return step(time, 'push');
  }

  function pushedAgain(time, size) {
    if (doubt) {
      doubt.sum += size;
      if (time - doubt.at > 700) doubt = null;
      else if (doubt.sum > 2 * doubt.speed * (time - doubt.at) + 6) return true;
    }
    if (time - stepped < 180 || notched()) return false;
    if (pause) {
      const { at, speed, first, least } = pause, given = pause.sum += size;
      if (time - at > 190) pause = null;
      else if (given > 24 && (first < least && size >= 1.5 * first || time - stepped > 250 && size !== first && given > 1.35 * speed * (time - at))) return true;
    }
    const speed = heard(time - WINDOW, time) / WINDOW, rose = time - lowest < 170 && low < .45 * peak && speed > .35 && speed > 2.2 * low;
    if (speed > peak) peak = low = speed;
    if (speed <= low) low = speed, lowest = time;
    return rose;
  }

  function goesOn(time) {
    if (time - stepped < pace) return false;
    const half = Math.max(HALF, 3.5 * usual()), from = Math.max(trail[0][0] - 1, time - 3 * half), now = heard(time - half, time);
    return now >= 60 && now >= .75 * heard(from, from + half);
  }

  function hear(time, by) {
    const size = by % 1 && !(by % TICK) ? 100 : Math.abs(by), to = Math.sign(by), before = last, gap = time - before;
    if (!size) return '';
    last = time;
    if (to !== way && gap <= LONG) {
      back += size;
      if (back < REAL) return '';
      begin(to);
      sum = back - size;
    } else if (to !== way || (gap > clamp(2.2 * usual(), SHORT, notched() ? APART : LONG) && !leftover(before, gap, size))) {
      begin(to, events === 1 && to === way && gap <= LONG ? [gap] : []);
    } else if (events) {
      if (events > 3 && gap > Math.max(27, 2.2 * usual())) {
        const speed = speedAt(before, WINDOW);
        pause = { at: before, speed, first: size, least: Math.max(.55 * total(trail.slice(-3)) / 3, .3 * speed * gap), sum: 0 };
      }
      gaps = [...gaps, gap].slice(-5);
    }
    back = 0;
    events++;
    sum += size;
    trail = [...trail.filter(([t]) => t > time - 3600), [time, size]];
    if (!spent) return sum < REAL ? '' : step(time, 'push');
    if (pushedAgain(time, size)) return again(time, size);
    return goesOn(time) ? step(time, 'on') : '';
  }

  return {
    hear,
    rest: (time) => (stepped = time),
    get way() {
      return way;
    },
    get open() {
      return !spent;
    },
  };
}

const SKY = { side: 22, top: 30, r: 34 }, TOP = 24, SPARE = 10, HOP = { stamp: 640, sky: 420 };

function createFlight() {
  const stamp = document.querySelector('.stamp'), seal = stamp.querySelector('img'), planet = document.createElement('div'), column = matchMedia('(max-width:760px)');
  const glow = document.createElement('i'), ball = document.createElement('b'), night = new Image(), day = seal.cloneNode(), title = document.createRange();
  const [{ c: middle, R, box: [left, top, wide, high] }] = PLATES;
  let home = 'stamp', room = null, goal = null, hop = null, size = 0, read = 0;
  planet.className = 'planet';
  planet.setAttribute('aria-hidden', 'true');
  ball.append(night, day);
  planet.append(glow, ball);
  document.body.append(planet);
  lent.set(MEDIA.earth0, '');
  for (const [side, v] of Object.entries({ left: left - middle[0] + R, top: top - middle[1] + R, width: wide, height: high })) night.style[side] = v / R * 50 + '%';
  title.selectNodeContents(document.querySelector('.letter h2'));

  const local = ({ x, y, r, turn }) => `translate(${(x - room.stamp.x).toFixed(2)}px,${(y - room.stamp.y).toFixed(2)}px) rotate(${turn.toFixed(4)}rad) scale(${(r / room.stamp.r).toFixed(4)})`;
  const rest = () => (home === 'sky' ? local(room.sky) : '');
  const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function whereabouts() {
    const m = new DOMMatrix(getComputedStyle(seal).transform), { x, y, r } = room.stamp;
    return { x: x + m.e, y: y + m.f, r: r * Math.hypot(m.a, m.b), turn: Math.atan2(m.b, m.a) };
  }

  function measure(top, width, height, head, floor, r) {
    size = 2 * r;
    planet.style.width = planet.style.height = size + 'px';
    const box = stamp.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(stamp, '::before').transform), rtl = root.dir === 'rtl';
    const below = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 - top, r: seal.offsetWidth / 2, turn: Math.atan2(m.b, m.a) };
    const sky = { x: rtl ? SKY.side + SKY.r : width - SKY.side - SKY.r, y: head + SKY.top + SKY.r, r: SKY.r, turn: 0 };
    const near = ({ left, right, bottom }) => {
      const x = mix(sky.x, below.x, clamp((bottom - top + below.r - sky.y) / (below.y - sky.y))), reach = Math.max(sky.r, below.r) + SPARE / 2;
      return rtl ? left < x + reach : right > x - reach;
    };
    room = {
      stamp: below, sky, far: column.matches, high: head, low: height - floor - SPARE,
      free: Math.max(0, ...[...title.getClientRects()].filter(near).map((line) => line.bottom - top)),
    };
    if (!room.far) home = 'stamp';
    if (!hop) seal.style.transform = rest();
  }

  function lodge(place, from = whereabouts()) {
    home = place;
    if (hop) hop.cancel();
    hop = null;
    seal.style.transform = rest();
    const to = room[home], leg = from && [local(from), local(to)];
    if (!from || apart(from, to) < 1) return;
    hop = place === 'sky' && room.free
      ? seal.animate({ transform: [leg[0], leg[0], leg[1], leg[1]], opacity: [1, 0, 0, 1], offset: [0, .4, .4, 1] }, HOP.sky)
      : seal.animate({ transform: leg }, { duration: HOP[place], easing: 'cubic-bezier(.45,.05,.2,1)' });
    hop.onfinish = () => (hop = null);
  }

  function look(y, ready, calmly) {
    if (!room || !room.far || goal || (y === read && !calmly)) return;
    read = y;
    const place = y <= TOP && ready ? 'sky' : y > room.free && room.stamp.y + room.stamp.r - y < room.low ? 'stamp' : home;
    if (place !== home) lodge(place, calmly ? null : undefined);
  }

  function begin(ready, out, y) {
    if (!room) return null;
    if (out && room.far) lodge(ready ? 'sky' : 'stamp', null);
    const to = out ? room[home] : whereabouts(), at = to.y - y;
    if (!ready || ![night, day].every((e) => e.naturalWidth) || at - to.r < room.high || at + to.r > room.low || (room.far && apart(to, room.sky) > SKY.r)) return null;
    goal = to;
    if (hop) hop.cancel();
    hop = null;
    stamp.classList.add('empty');
    return [to.x, at, to.r];
  }

  function fly({ x, y, r, share, light }) {
    planet.style.transform = `translate(${(x - size / 2).toFixed(2)}px,${(y - size / 2).toFixed(2)}px) rotate(${(goal.turn * share).toFixed(4)}rad) scale(${(r / (size / 2)).toFixed(4)})`;
    planet.style.opacity = light;
    day.style.opacity = ramp(share, .02, .62);
    glow.style.opacity = 1 - ramp(share, .1, .9);
  }

  function end(landed) {
    const from = goal;
    goal = null;
    planet.style.opacity = 0;
    stamp.classList.remove('empty');
    if (landed && from) lodge(home, from);
  }

  function prepare() {
    if (night.src) return;
    night.src = lent.get(MEDIA.earth0);
    seal.loading = day.loading = 'eager';
    for (const e of [night, day]) e.decode().catch(() => {});
  }

  function stop() {
    if (hop) hop.cancel();
    hop = goal = room = null;
    home = 'stamp';
    seal.style.transform = '';
    planet.style.opacity = 0;
    stamp.classList.remove('empty');
  }

  return { measure, look, prepare, begin, fly, end, stop };
}

const root = document.documentElement;
const all = (q, from = document) => [...from.querySelectorAll(q)];
const NAMES = ['hero', 'health', 'knowledge', 'opportunity'];
const LAST = 3, LETTER = 4, PACE = 1000, UPRIGHT = 1.2, ROOM = { upright: .92, bar: 8 }, SWIPE = .62, SLOP = 6, NOTCH = .5, ALOFT = 2.9, AHEAD = .1, TRAIL = .055, RUN = 9, NUDGE = .18;
const CLEAR = [[.1, .36], [.08, .3], [.06, .22], [.03, .18]], GONE = [[.2, .07], [.16, .05]];
const REEL = { stiff: 8.6, kick: 2.4, most: 4.6, near: .0012 }, SHEET = { stiff: 9, kick: 2.6, most: 12, near: .0006 };
const KEYS = { ArrowDown: 1, PageDown: 1, ' ': 1, ArrowUp: -1, PageUp: -1, Home: 0, End: LETTER };
const flow = track([0, 0], [0.25, 0.3762], [0.5, 0.5905], [0.75, 0.7857], [1, 1], [1.1, 1.08], [1.2, 1.155], [1.3, 1.24], [1.4, 1.33], [1.5, 1.425], [1.6, 1.525], [1.7, 1.635], [1.8, 1.76], [1.9, 1.89], [2, 2], [2.1, 2.1292], [2.2, 2.2032], [2.3, 2.27], [2.4, 2.39], [2.5, 2.545], [2.6, 2.665], [2.7, 2.79], [2.8, 2.91], [2.9, 2.97], [3, 3]);
const stage = document.querySelector('.stage'), canvas = document.querySelector('.picture'), bar = document.querySelector('.bar'), page = document.querySelector('.page'), foot = document.querySelector('.foot');
const scenes = NAMES.map((n) => document.querySelector('.scene.' + n));
const glass = createGlass();

function here(name) {
  for (const a of all('.nav a,.menu-box a')) {
    const on = a.dataset.scene === name || a.dataset.page === name || (name === 'other' && a.matches('.home'));
    a.classList.toggle('here', on);
    if (a.dataset.scene) on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  }
}

let part = '', scene = 0, noted;
function note() {
  const name = part || NAMES[scene];
  if (name !== noted) here(noted = name);
}
function watchParts() {
  const seen = new Set();
  const eye = new IntersectionObserver((list) => {
    for (const e of list) seen[e.isIntersecting ? 'add' : 'delete'](e.target);
    const last = [...seen].pop();
    part = last ? last.dataset.part || 'other' : '';
    note();
  }, { rootMargin: '-45% 0px -54% 0px' });
  all('.page section,.dusk,.foot').forEach((s) => eye.observe(s));
}

const calmer = matchMedia('(prefers-reduced-motion: reduce)');

function stills() {
  const eye = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting) scene = scenes.indexOf(e.target);
    note();
  }, { rootMargin: '-45% 0px -54% 0px' });
  scenes.forEach((s) => eye.observe(s));
  return () => eye.disconnect();
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-scene="hero"]');
  if (!a || root.classList.contains('film') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  scrollTo(0, 0);
});

function play() {
  const reel = createMover(REEL), sheet = createMover(SHEET), ears = createGestures({ pace: PACE }), flight = createFlight();
  let film, loader, pose, V = 1, W = 1, S = 1, words = [];
  let drawn = -1, frame = 0, last = 0, dead = false, gone = false, asked = false, resting = null;
  let wanted = false, eager = false, armed = false, live = false, posed = Math.max(0, NAMES.indexOf(root.dataset.scene));
  let below = false, kept = 0, parked = 0, guarded = false, free = false, verdict = '', stirred = -1e4, stepped = -1e4, was = scrollY, way = 1;
  let finger = null, grip = null, lost = 0, quality = 1, slow = 0, sharp = true, painted = '';
  let trip = null, came = 0, unit = 1;
  const low = matchMedia('(max-height:500px) and (max-width:1000px)');

  function over(s, share) {
    const words = s.querySelector('.words'), next = s.querySelector('.onward'), bar = glass.over();
    return words.offsetTop + words.offsetHeight - (next ? next.offsetTop : bar ? s.offsetHeight - bar - ROOM.bar : share * s.offsetHeight);
  }
  const tight = () => calmer.matches || low.matches || scenes.some((s) => over(s, stage.offsetWidth < UPRIGHT * stage.offsetHeight ? ROOM.upright : 1) > 0);
  const zoomed = () => !!self.visualViewport && visualViewport.scale > 1.02;
  const scrolls = (e) => {
    const box = e.target.closest && e.target.closest('.menu-box');
    return !!box && box.scrollHeight > box.clientHeight + 1;
  };
  const covers = ([, a, b], p) => a <= p && (p < b || b === 3);
  const has = (p) => SHOTS.some((s) => covers(s, p) && loader.ready.has(s));
  const showable = (p) => [p, p - 1e-4].find(has);
  const spot = () => flow(reel.at);
  const at = () => (sheet.goal ? LETTER : reel.goal);
  const sliding = () => sheet.goal || sheet.at > 0;
  const base = () => (sliding() ? kept : Math.round(reel.goal * NOTCH * V));
  const lowered = () => (grip ? (LAST * NOTCH + 1) * V : sliding() ? (1 - sheet.at) * V : base() + 2 * V);
  const edge = () => (below ? -scrollY : grip ? lowered() - scrollY : sheet.at > 0 ? (1 - sheet.at) * V : V);

  function measure() {
    V = stage.offsetHeight;
    W = stage.offsetWidth;
    S = scenes[0].offsetHeight;
    glass.measure();
    unit = 1080 / S;
    const top = scenes[0].getBoundingClientRect().top, deck = glass.over(), clear = {}, blocks = {};
    NAMES.forEach((n, i) => {
      const box = scenes[i].querySelector('.words');
      clear[n] = (box.offsetTop + box.offsetHeight) * unit;
      blocks[n] = all('.words>:not(.ways),.ways>*', scenes[i]).map((e) => e.getBoundingClientRect()).map((b) => [b.left, b.top - top, b.right, b.bottom - top].map((v) => v * unit));
    });
    pose = direct(W * unit, clear, deck && { floor: 1080 - deck * unit, blocks });
    if (trip && trip.land) flight.end();
    trip = null;
    flight.measure(page.getBoundingClientRect().top, W, S, deck ? 0 : bar.getBoundingClientRect().bottom, deck, pose(LAST).uGlobe[2] / unit);
    painted = '';
  }

  function size() {
    const ratio = Math.min(devicePixelRatio || 1, W < V ? 2 : 1350 / V, 2) * (sharp ? 1 : quality);
    const w = Math.round(W * ratio), h = Math.round(V * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  function reach(p) {
    if (!film) return posed;
    const q = drawn < 0 ? posed : drawn;
    if (p > q) {
      for (const s of SHOTS) if (s[2] > q && s[1] < p && !loader.ready.has(s)) return Math.max(q, s[1] - 1e-4);
    } else {
      for (const s of [...SHOTS].reverse()) if (s[1] < q && s[2] > p && !loader.ready.has(s)) return Math.min(q, s[2]);
    }
    const to = showable(p);
    return to === undefined ? q : to;
  }

  function lettering(dt) {
    let busy = false;
    NAMES.forEach((n, i) => {
      const away = Math.abs(reel.at - i) + sheet.at, coming = finger && finger.held || (i === reel.goal && !sheet.goal), leg = sheet.at > 0 ? LAST : Math.min(LAST - 1, Math.floor(reel.at)), [far, long] = GONE[+(sheet.at > 0)];
      const from = words[i], clear = 1 - (coming ? ramp(away, ...CLEAR[leg]) : ramp(away, 0, far));
      const to = Math.round((coming || from === undefined ? clear : Math.min(from, clear)) * 250) / 250;
      const o = from === undefined ? to : clamp(to, from - dt / long, from + dt / .09);
      if (o !== to) busy = true;
      if (o === from) return;
      words[i] = o;
      for (const el of all('.words,.onward', scenes[i])) el.style.opacity = o;
      scenes[i].classList.toggle('on', o > .5);
    });
    return busy;
  }

  function park(y) {
    parked = y;
    if (Math.abs(scrollY - y) > .5) scrollTo(0, y);
  }

  function lay() {
    if (!below && !grip && !sheet.goal) park(base());
    const down = below ? '' : `0 ${lowered()}px`, over = below || grip ? 0 : sheet.goal ? scrollY : kept;
    if (page.style.translate !== down) page.style.translate = foot.style.translate = down;
    for (const e of [page, foot]) {
      const cut = over > e.offsetTop ? `inset(${over - e.offsetTop}px 0 0)` : '';
      if (e.style.clipPath !== cut) e.style.clipPath = cut;
    }
  }

  function paint(p, left = edge()) {
    if (!live || left <= 0) return false;
    size();
    const away = trip && trip.land ? sheet.at : 0, lens = glass.lens(), key = [p.toFixed(5), away.toFixed(5), canvas.width, canvas.height, ...Object.values(lens || {}).map((v) => v.toFixed(2))].join();
    if (key !== painted || film.queue.length) {
      const now = pose(p, away, away && trip.land);
      painted = key;
      film.draw(now, { width: W, height: V, seen: S }, lens);
      drawn = p;
      if (away) flight.fly({ x: now.uGlobe[0] / unit, y: now.uGlobe[1] / unit, r: now.uGlobe[2] / unit, share: now.share || 0, light: now.light || 0 });
    }
    return film.queue.length > 0;
  }

  function voyage() {
    const on = sheet.at > 0 && sheet.at < 1;
    if (trip && trip.land && !(on && live)) {
      flight.end(!on && sheet.at);
      trip.land = null;
    }
    if (!on) {
      trip = null;
      came = sheet.at;
    } else if (!trip) {
      const land = flight.begin(live && reel.at > ALOFT && !late(LAST), !came, kept);
      trip = { land: land && land.map((v) => v * unit) };
    }
  }

  function keep(on) {
    history.scrollRestoration = on ? 'auto' : 'manual';
    if (!!(history.state || {}).below !== on) history.replaceState({ ...history.state, below: on }, '');
  }

  function land() {
    below = true;
    kept = 0;
    reel.set(LAST);
    root.classList.add('below');
    stepped = performance.now();
    ears.rest(stepped);
    keep(true);
  }

  function lift() {
    kept = scrollY;
    keep(false);
    if (!below) return;
    below = false;
    root.classList.remove('below');
  }

  function step(now) {
    const gap = Math.max(0, now - last), dt = Math.min(gap, 100) / 1000, from = reel.at + sheet.at;
    last = now;
    const held = !!grip || !!(finger && finger.held);
    let busy = held;
    if (finger && finger.rail) trail(finger, dt);
    if (!grip) {
      if (!reel.still && !(finger && finger.held === 'reel') && reel.step(dt)) busy = true;
      if (!sheet.still && !(finger && finger.held === 'sheet') && sheet.step(dt)) busy = true;
    }
    if (sheet.at === 1 && sheet.goal === 1 && !below && !grip) land();
    if (!sheet.at && !sheet.goal) kept = 0;
    lay();
    if (film && reel.goal === LAST && film.has('earth0')) flight.prepare();
    voyage();
    if (below) flight.look(scrollY, live);
    if (!live) reveal();
    const p = spot(), moving = Math.abs(reel.at + sheet.at - from) > 4e-4;
    if ((!live || late(p)) && root.dataset.scene !== NAMES[reel.goal] && Math.abs(reel.at - reel.goal) < .5) veil(reel.goal);
    if (moving && sharp && quality < 1) sharp = false;
    if (moving && gap < 400) {
      slow = mix(slow, gap, .14);
      if (slow > 21 && quality > .5) {
        quality = Math.max(.5, quality * .82);
        sharp = false;
        slow = 15;
      }
    }
    if (lettering(dt)) busy = true;
    const left = edge(), shown = reach(p);
    const ahead = reach(p + reel.speed * AHEAD), { sky, sea } = self.dawn || {}, dark = +(sky || ahead > NIGHTFALL), night = sky || p > NIGHTFALL;
    if (night !== (root.dataset.top === 'dark')) night ? (root.dataset.top = 'dark') : delete root.dataset.top;
    const shining = glass.run(now, dt * 1000, { page: left, y: below ? scrollY : 300 * from, dark, held, deep: +(sea || ahead > DEEP || (held && p > ROCK[0] && p < ROCK[1])), lens: live && !root.dataset.scene, place: reel.at + sheet.at, wide: at() !== LETTER });
    if (!sharp && !busy && !(live && left > 0 && film.queue.length)) {
      sharp = true;
      painted = '';
    }
    if (paint(shown, left)) busy = true;
    if (reel.goal !== scene) {
      scene = reel.goal;
      note();
    }
    guard();
    if (busy || !sharp) {
      frame = requestAnimationFrame(step);
      return;
    }
    address();
    frame = shining ? requestAnimationFrame(step) : 0;
    if (loader) loader.look();
  }
  const late = (p) => Math.abs(reach(p) - p) > .04;

  function wake() {
    if (frame || dead) return;
    last = performance.now() - 16;
    frame = requestAnimationFrame(step);
  }

  function address() {
    if (at() === LETTER) return;
    const want = reel.goal ? '#' + NAMES[reel.goal] : '';
    if (location.hash !== want) history.replaceState(history.state, '', want || location.pathname + location.search);
  }

  function go(to, record) {
    if (record) history.pushState(null, '', to ? '#' + NAMES[to] : location.pathname + location.search);
    if (to === LETTER) {
      if (!sheet.goal) park(sheet.at > 0 ? kept : 0);
      keep(true);
      free = false;
      if (LAST - reel.at <= 1) reel.send(LAST);
      sheet.send(1);
    } else {
      if (sheet.goal) {
        const covered = below;
        lift();
        if (covered && to !== reel.at) switchTo(to);
      }
      reel.send(to);
      sheet.send(0);
    }
    stepped = performance.now();
    approach();
    guard();
    wake();
  }

  function switchTo(to) {
    reel.set(to);
    drawn = -1;
    if (live && showable(flow(to)) !== undefined) drawn = flow(to);
    else veil(to);
  }

  function move(by) {
    const to = clamp(at() + by, 0, LETTER);
    if (to !== at()) go(to);
  }

  function veil(i) {
    const image = scenes[i].querySelector('.still img');
    posed = i;
    drawn = -1;
    live = false;
    root.dataset.scene = NAMES[i];
    root.dataset.lost = '';
    canvas.classList.remove('shown');
    image.fetchPriority = 'high';
    image.loading = 'eager';
    if (!image.complete) {
      image.classList.add('coming');
      image.decode().catch(() => {}).then(() => image.classList.remove('coming'));
    }
    if (loader) loader.look();
  }

  function guard() {
    const on = !dead && (!below || scrollY <= 1);
    if (on === guarded) return;
    guarded = on;
    const listen = on ? addEventListener : removeEventListener;
    listen('wheel', turn, { passive: false });
    listen('touchmove', drag, { passive: false });
  }

  const ours = (e) => !(e.ctrlKey || e.metaKey || e.shiftKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || zoomed() || scrolls(e));
  function hear(e) {
    stirred = performance.now();
    verdict = !dead && ours(e) ? ears.hear(e.timeStamp, e.deltaY * (e.deltaMode === 1 ? 30 : e.deltaMode ? V : 1)) : '';
  }

  function turn(e) {
    if (!ours(e)) return;
    if (at() === LETTER && e.deltaY > 0) {
      if (verdict || ears.open) free = true;
      if (free) return;
    }
    if (e.cancelable) e.preventDefault();
    if (verdict) move(ears.way);
  }

  function pull(f) {
    const by = f.by - f.from, sheets = f.base === LETTER || (f.base === LAST && f.start + by / (SWIPE * V) > LAST);
    let y = f.start + by / (sheets ? V : SWIPE * V);
    y = clamp(y, Math.max(0, f.base - 1), Math.min(LETTER, f.base + 1));
    f.held = y > LAST || f.base === LETTER ? 'sheet' : 'reel';
    if (f.held === 'sheet') sheet.at = y - LAST;
    else {
      reel.at = y;
      if (f.base === LAST) sheet.at = 0;
    }
    f.y = y;
  }

  function slide(y, dir) {
    if (dead) return;
    if (!finger || !finger.rail) {
      finger = { rail: true, held: 'reel', base: at(), start: reel.at + sheet.at };
      if (sheet.goal) lift();
      sheet.goal = 0;
      reel.speed = sheet.speed = 0;
      approach();
    }
    const f = finger;
    f.to = y;
    if (dir !== undefined) {
      const { base } = f, to = dir > 0 ? Math.ceil(y - NUDGE) : dir < 0 ? Math.floor(y + NUDGE) : Math.round(y);
      finger = null;
      go(clamp(to === base && Math.abs(y - base) > .02 ? base + Math.sign(dir) * (dir * (y - base) > 0) : to, 0, LETTER));
    }
    wake();
  }

  function trail(f, dt) {
    const from = reel.at + sheet.at, by = (f.to - from) * (1 - Math.exp(-dt / TRAIL)), y = Math.abs(f.to - from) < .002 ? f.to : from + clamp(by, -RUN * dt, RUN * dt);
    f.held = y > LAST ? 'sheet' : 'reel';
    reel.at = Math.min(y, LAST);
    sheet.at = Math.max(0, y - LAST);
    reel.goal = Math.min(LAST, Math.round(f.to));
  }

  function drag(e) {
    const f = finger;
    if (!f || f.rail) return;
    if (e.touches.length > 1) return drop();
    const { clientX, clientY } = e.touches[0], by = f.y0 - clientY, side = Math.abs(f.x0 - clientX);
    if (f.ours === undefined) {
      if (!by && !side) return;
      f.ours = e.cancelable && Math.abs(by) >= side && (below ? by < 0 : !(by > 0 && sheet.goal));
    }
    if (!f.ours) return;
    if (e.cancelable) e.preventDefault();
    f.by = by;
    f.trail = [...f.trail.filter(([t]) => t > e.timeStamp - 90), [e.timeStamp, by]];
    if (!f.held) {
      if (Math.abs(by) < SLOP) return;
      Object.assign(f, { base: at(), from: Math.sign(by) * SLOP, start: reel.at + sheet.at });
      if (sheet.goal) lift();
      sheet.goal = 0;
      reel.speed = sheet.speed = 0;
      approach();
    }
    pull(f);
    wake();
  }

  function drop() {
    const f = finger;
    finger = null;
    if (!f || !f.held) return;
    const [t0, y0] = f.trail[0], [t1, y1] = f.trail[f.trail.length - 1], speed = t1 > t0 ? (y1 - y0) / (t1 - t0) : 0;
    const travel = Math.sign(f.y - f.start), dir = Math.abs(speed) > .08 ? Math.sign(speed) : travel, mover = f.held === 'sheet' ? sheet : reel;
    mover.speed = speed * 1000 / (mover === sheet ? V : SWIPE * V);
    go(clamp(f.base + (dir === travel ? dir : 0), 0, LETTER));
  }

  function enter(y, from = clamp(1 + y / V, 1e-3)) {
    if (!sliding()) sheet.at = from;
    kept = Math.max(0, y);
    go(LETTER);
  }

  function stray() {
    const by = scrollY - parked, now = performance.now(), heard = now - stirred < 300;
    if (by > V + 1 && !heard) return enter(sliding() ? scrollY : scrollY - lowered());
    park(parked);
    if (!heard && ears.hear(now, by)) move(Math.sign(by));
  }

  function scrub() {
    const y = scrollY, x = y / V / NOTCH;
    if (y === grip.y) return;
    way = Math.sign(y - grip.y);
    grip.y = y;
    grip.moved = true;
    reel.at = clamp(x, 0, LAST);
    reel.goal = Math.round(reel.at);
    sheet.at = clamp(y / V - LAST * NOTCH);
  }

  function release() {
    const { moved } = grip, down = scrollY - lowered(), from = reel.at + sheet.at;
    grip = null;
    if (moved) {
      reel.goal = reel.at;
      kept = Math.max(0, down);
      go(clamp(way > 0 ? Math.floor(from + 1e-6) + 1 : Math.ceil(from - 1e-6) - 1, 0, LETTER));
    }
    wake();
  }

  addEventListener('scroll', () => {
    if (dead) return;
    const y = scrollY;
    if (below) {
      if (y <= 1 && was > 1) {
        stepped = performance.now();
        ears.rest(stepped);
      }
      guard();
    } else if (grip) scrub();
    else if (!sheet.goal && Math.abs(y - parked) > 1) stray();
    was = y;
    if (below || grip) wake();
  }, { passive: true });
  addEventListener('wheel', hear, { passive: true });
  addEventListener('touchstart', (e) => {
    stirred = performance.now();
    if (dead) return;
    if (finger && finger.rail) return;
    if (finger) drop();
    if (e.touches.length > 1 || zoomed() || scrolls(e) || (e.target.closest && e.target.closest('.menu'))) return;
    finger = { x0: e.touches[0].clientX, y0: e.touches[0].clientY, trail: [[e.timeStamp, 0]] };
  }, { passive: true });
  addEventListener('touchmove', () => (stirred = performance.now()), { passive: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, (e) => {
    stirred = performance.now();
    if (dead || !finger || finger.rail) return;
    finger.trail = finger.trail.filter(([t]) => t > e.timeStamp - 110);
    if (!finger.trail.length) finger.trail = [[e.timeStamp, finger.by]];
    drop();
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (dead || !(e.key in KEYS) || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || zoomed()) return;
    if (e.key === ' ' ? e.target.closest('summary,button') : e.shiftKey) return;
    if (e.key === 'End') {
      if (at() === LETTER) return;
      e.preventDefault();
      return enter(foot.offsetTop + foot.offsetHeight - innerHeight, 1e-3);
    }
    const by = e.shiftKey ? -1 : KEYS[e.key];
    const early = e.repeat && performance.now() - stepped < PACE;
    if (by && at() === LETTER && (by > 0 ? !early : below && scrollY > 1)) return;
    e.preventDefault();
    if (early) return;
    by ? move(by) : go(0);
  });
  addEventListener('pointerdown', (e) => {
    if (!dead && !below && e.target === root && !sheet.at) grip = { y: scrollY, moved: false };
  });
  for (const n of ['pointerup', 'pointercancel', 'pointermove', 'blur']) addEventListener(n, (e) => {
    if (grip && !(n === 'pointermove' && e.buttons)) release();
  }, { passive: true });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-scene]');
    if (!a || dead || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(NAMES.indexOf(a.dataset.scene), true);
  });
  document.addEventListener('focusin', (e) => {
    if (dead || !e.target.matches(':focus-visible')) return;
    const s = e.target.closest('.scene');
    if (s) {
      if (at() !== scenes.indexOf(s)) go(scenes.indexOf(s));
    } else if (!below && e.target.closest('.page,.foot')) {
      settle();
      e.target.scrollIntoView({ block: 'nearest' });
    }
  });

  function settle(y = Math.max(0, sliding() ? scrollY : scrollY - lowered())) {
    grip = finger = null;
    sheet.set(1);
    if (!below) land();
    lay();
    scrollTo(0, y);
    flight.look(y, live, true);
    guard();
    wake();
  }

  const hash = () => Math.max(0, NAMES.indexOf(location.hash.replace(/^#\/?/, '')));
  for (const n of ['popstate', 'hashchange']) addEventListener(n, () => {
    if (dead) return;
    if ((history.state || {}).below) {
      if (!below) settle(scrollY);
    } else if (at() !== hash()) go(hash());
  });
  addEventListener('resize', () => {
    if (dead) return again();
    if (tight()) return leave();
    const w = W, v = V, s = S;
    measure();
    if (loader && !narrow()) loader.widen();
    if (W !== w || V !== v || S !== s) wake();
  });

  const refit = () => {
    if (dead) return again();
    if (tight()) return leave();
    measure();
    wake();
  };
  calmer.addEventListener('change', refit);
  const fits = new ResizeObserver(refit);
  [bar, ...scenes.map((s) => s.querySelector('.words'))].forEach((e) => fits.observe(e));

  function leave() {
    if (dead) return;
    const i = reel.goal, top = page.getBoundingClientRect().top;
    dead = true;
    finger = grip = null;
    if (loader) loader.rest(true);
    guard();
    cancelAnimationFrame(frame);
    frame = 0;
    root.classList.remove('film', 'playing', 'below');
    history.scrollRestoration = 'auto';
    for (const k of ['scene', 'lost']) delete root.dataset[k];
    canvas.classList.remove('shown');
    glass.release();
    flight.stop();
    trip = null;
    for (const e of [page, foot]) e.style.translate = e.style.clipPath = '';
    all('.words,.onward').forEach((el) => (el.style.opacity = ''));
    scenes.forEach((s) => s.classList.remove('on'));
    words = [];
    resting = stills();
    if (below) scrollBy(0, page.getBoundingClientRect().top - top);
    else if (i) scenes[i].scrollIntoView();
    else scrollTo(0, 0);
  }

  function again() {
    if (gone) return;
    const i = scene, y = -page.getBoundingClientRect().top, inside = !!part;
    root.classList.add('film', 'playing');
    if (tight()) return root.classList.remove('film', 'playing');
    dead = false;
    resting();
    glass.attach(wake, { slide, send: go });
    measure();
    below = false;
    kept = 0;
    reel.set(i);
    sheet.set(0);
    if (inside) settle(Math.max(0, y));
    else {
      history.scrollRestoration = 'manual';
      lay();
    }
    veil(reel.goal);
    if (loader) {
      if (!narrow()) loader.widen();
      loader.rest(false);
    } else if (asked) open();
    guard();
    wake();
  }

  function giveUp() {
    gone = true;
    leave();
  }

  const narrow = () => W * 1080 / S <= NARROW;
  const poses = ([name, a, b]) => (a === b ? [pose(a)] : [.2, .8].map((t) => pose(mix(a, b, t))).filter((s) => s.scene === name));

  function needed() {
    const p = spot(), aim = reel.goal, way = Math.sign(aim - p) || 1;
    const lacking = (s) => s[3].filter((n) => !film.has(n)).length;
    const lightest = (q) => (showable(q) === undefined ? SHOTS.filter((s) => covers(s, q) || covers(s, q - 1e-4)).sort((a, b) => lacking(a) - lacking(b) || b[1] - a[1]).slice(0, 1) : []);
    if (!eager || at() === LETTER) return lightest(p);
    const away = ([, a, b]) => {
      const d = a > p ? a - p : b < p ? b - p : 0;
      return Math.abs(d) + (d * way < 0 ? (calm() ? .05 : 3) : 0);
    };
    const near = SHOTS.filter((s) => s[2] > Math.min(p, aim - 1) && s[1] < Math.max(p, aim + 1) && !loader.ready.has(s)).sort((a, b) => away(a) - away(b) || a[3].length - b[3].length);
    return [...new Set([...lightest(aim), ...near])];
  }
  const calm = () => reel.still && (sheet.still || !sheet.at) && !finger && !grip;
  function free_([, a, b]) {
    const p = spot(), to = reel.goal;
    return calm() || !live || (b > Math.min(p, to) && a < Math.max(p, to));
  }

  function approach() {
    eager = true;
    if (loader) loader.look();
  }

  async function arm() {
    const made = film, p = showable(spot());
    if (armed || p === undefined) return wake();
    size();
    film.draw(pose(p), { width: W, height: V, seen: S }, glass.lens(true));
    await film.finished();
    if (film !== made) return;
    armed = true;
    wake();
  }

  function reveal() {
    if (!armed || live || !wanted) return;
    const p = showable(spot());
    if (p === undefined) return;
    live = true;
    film.start();
    painted = '';
    if (!below) drawn = p;
    canvas.classList.add('shown');
    setTimeout(() => {
      if (live) delete root.dataset.scene, delete root.dataset.lost;
      wake();
    }, 320);
  }
  function want() {
    wanted = true;
    begin();
    wake();
  }

  function open() {
    if (film || dead) return;
    try {
      film = createFilm(canvas, STARS, PLATES);
    } catch {
      film = null;
    }
    if (!film) return giveUp();
    sharp = true;
    drawn = -1;
    loader = createLoader(film, MEDIA, { narrow: narrow(), needed, free: free_, calm, poses, changed: arm, failed: () => film.gl.isContextLost() || giveUp() });
    loader.look();
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (loader) loader.close();
    film = loader = null;
    live = armed = false;
    posed = reel.goal;
    drawn = -1;
    canvas.classList.remove('shown');
    if (dead) return;
    root.dataset.scene = NAMES[reel.goal];
    root.dataset.lost = '';
    lost = setTimeout(giveUp, 4000);
    wake();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    clearTimeout(lost);
    open();
  });

  function begun() {
    const first = posed, y = scrollY, started = root.classList.contains('below');
    const place = started ? LETTER : first + y / scenes[first].offsetHeight, past = y - (LETTER - first) * scenes[first].offsetHeight;
    root.classList.add('playing');
    measure();
    reel.set(clamp(Math.round(place), 0, LAST));
    if (started || past >= 0) settle(started ? y : past);
    else {
      history.scrollRestoration = 'manual';
      if (place > LAST + .5) {
        sheet.at = place - LAST;
        go(LETTER);
      }
      lay();
    }
    if (reel.at !== first) {
      posed = reel.at;
      root.dataset.scene = NAMES[posed];
    }
  }
  if (root.classList.contains('film')) {
    glass.attach(wake, { slide, send: go });
    begun();
    guard();
    wake();
  } else {
    dead = true;
    resting = stills();
  }
  document.fonts.ready.then(() => {
    if (!dead) measure();
    wake();
  });
  const begin = () => {
    if (asked) return;
    asked = true;
    open();
  };
  for (const n of ['wheel', 'touchstart', 'keydown', 'pointermove', 'pointerdown', 'scroll', 'focusin']) addEventListener(n, want, { once: true, passive: true });
  for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(n, approach, { once: true, passive: true });
  if (reel.at) wanted = true;
  const loaded = new Promise((go) => (document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true })));
  const firstPaint = new Promise((go) => {
    setTimeout(go, 3000);
    try {
      new PerformanceObserver((list, eye) => {
        eye.disconnect();
        go();
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      if (!PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) requestAnimationFrame(() => setTimeout(go, 100));
    } catch {
      setTimeout(go, 100);
    }
  });
  const lit = new Promise((go) => (self.dawn && !dawn.over ? addEventListener('dawn', () => dawn.over && go()) : go()));
  if (self.dawn) Promise.all([loaded, firstPaint]).then(() => {
    if (!asked && !dead) for (const n of SHOTS[0][3]) foresee(file(MEDIA, n, narrow()));
  });
  Promise.all([loaded, firstPaint, document.fonts.ready, lit]).then(() => (self.requestIdleCallback ? requestIdleCallback(begin, { timeout: 1200 }) : setTimeout(begin, 200)));
}

watchParts();
note();
if ('film' in root.dataset) play();
else {
  stills();
  calmer.addEventListener('change', () => location.reload());
}
})();
