function createEcho({ skip = 'header,.tray,dialog,script,style,template,[hidden],.film .stage', tile = 128, ready = () => {} } = {}) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { alpha: false });
  canvas.lang = document.documentElement.lang;
  canvas.style.display = 'none';
  canvas.dataset.stay = '';
  document.body.append(canvas);
  const lines = new WeakMap(), pictures = new Map(), drawn = new Map(), lists = new Map(), stirs = new Map(), paths = new WeakMap(), known = new WeakMap(), fades = [1];
  let live = false, ops = [], x0 = 0, y0 = 0, top = 0, bottom = 0, paper = '#fff', tilt = null, mirror = null;
  const num = (v) => parseFloat(v) || 0;
  const clear = (c) => !c || c === 'transparent' || /^rgba\(.*, 0\)$|\/ 0\)$/.test(c);
  const part = (v, whole) => (/%$/.test(v) ? num(v) / 100 * whole : num(v));
  const split = (s) => {
    const out = [];
    let deep = 0, at = 0;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') deep++;
      else if (s[i] === ')') deep--;
      else if (s[i] === ',' && !deep) { out.push(s.slice(at, i).trim()); at = i + 1; }
    }
    out.push(s.slice(at).trim());
    return out;
  };
  const fetched = (src) => {
    let p = pictures.get(src);
    if (!p) {
      p = new Image();
      p.src = src;
      p.decode().then(() => { p.ok = true; ready(); }, () => {});
      pictures.set(src, p);
    }
    return p.ok ? p : null;
  };
  function flat(b, cs) {
    let w = b.width, h = b.height, x = b.left + x0 + w / 2, y = b.top + y0 + h / 2;
    if (mirror !== null) x = 2 * mirror - x;
    if (tilt) {
      const { cos, sin } = tilt, s = Math.abs(sin), k = cos * cos - s * s, dx = x - tilt.x, dy = y - tilt.y;
      [w, h] = cs && /px$/.test(cs.width) ? [num(cs.width) * tilt.wide, num(cs.height) * tilt.tall] : [(w * cos - h * s) / k, (h * cos - w * s) / k];
      x = tilt.x + dx * cos + dy * sin;
      y = tilt.y + dy * cos - dx * sin;
    }
    return { x: x - w / 2, y: y - h / 2, w, h };
  }
  function turned(cs) {
    const [, a = 1, b = 0, c = 0, d = 1] = (cs.transform.match(/^matrix\((.*)\)$/) || ['', ''])[1].split(',').reduce((all, v) => (v ? [...all, +v] : all), [0]);
    const angle = Math.atan2(b, a) + (/deg$/.test(cs.rotate) ? num(cs.rotate) * Math.PI / 180 : 0);
    return Math.abs(angle) > .002 ? { angle, wide: Math.hypot(a, b), tall: Math.hypot(c, d) } : null;
  }
  function matrix(cs) {
    const sizes = (v) => (/%|none/.test(v) ? [] : v.split(' ').map(num)), [x = 0, y = 0] = sizes(cs.translate), [a = 1, b = a] = sizes(cs.scale);
    return new DOMMatrix().translateSelf(x, y).rotateSelf(num(cs.rotate)).scaleSelf(a, b).multiplySelf(new DOMMatrix(cs.transform === 'none' ? '' : cs.transform));
  }
  const pose = (el) => { const cs = getComputedStyle(el); return { cs, at: matrix(cs) }; };
  function followed(el, b, draw) {
    const { cs, at } = pose(el), [ox, oy] = cs.transformOrigin.split(' ').map(num), mid = at.transformPoint({ x: num(cs.width) / 2 - ox, y: num(cs.height) / 2 - oy }), x = b.left + x0 + b.width / 2 - mid.x, y = b.top + y0 + b.height / 2 - mid.y, back = at.inverse(), was = [top, bottom], reach = stirs.get(el);
    ops.push(() => {
      const m = pose(el).at.multiply(back);
      g.save();
      if (Number.isFinite(m.a)) { g.translate(x, y); g.transform(m.a, m.b, m.c, m.d, m.e, m.f); g.translate(-x, -y); }
    });
    top -= reach;
    bottom += reach;
    live = true;
    draw();
    [top, bottom] = was;
    ops.push(() => { g.restore(); });
  }
  function trimmed(cs, x, y, w, h, draw) {
    const cut = (cs.clipPath || '').match(/^polygon\((?:nonzero, )?([^a-z].*)\)$/);
    if (!cut) return draw();
    const points = split(cut[1]).map((p) => p.split(' ')).map(([a, b]) => [x + part(a, w), y + part(b, h)]);
    ops.push(() => { g.save(); g.beginPath(); for (const p of points) g.lineTo(...p); g.closePath(); g.clip(); });
    draw();
    ops.push(() => { g.restore(); });
  }
  const inked = (c, alpha) => { const m = c.match(/[\d.]+/g); return m && m.length > 2 ? `rgba(${m[0]}, ${m[1]}, ${m[2]}, ${alpha})` : c; };
  function shades(list, length) {
    const all = list.map((s) => { const m = s.match(/^(.*?)(?:\s+(-?[\d.]+(?:px|%)))?$/); return [m[1], m[2] === undefined ? null : part(m[2], length) / length]; });
    const last = all.length - 1;
    all[0][1] ??= 0;
    all[last][1] ??= 1;
    for (let i = 1; i < last; i++) if (all[i][1] === null) {
      let j = i;
      while (all[j][1] === null) j++;
      const from = all[i - 1][1], step = (all[j][1] - from) / (j - i + 1);
      for (; i < j; i++) all[i][1] = all[i - 1][1] + step;
    }
    const out = [];
    all.forEach(([c, at], i) => {
      const spot = Math.max(0, Math.min(1, at));
      if (!clear(c)) return out.push([spot, c]);
      if (i) out.push([spot, inked(all[i - 1][0], 0)]);
      if (i < last) out.push([spot, inked(all[i + 1][0], 0)]);
    });
    return out;
  }
  const poured = (into, stops) => { for (const [at, c] of stops) into.addColorStop(at, c); return into; };
  function gradient(image, x, y, w, h) {
    const kind = image.match(/^(linear|radial)-gradient\((.*)\)$/s);
    if (!kind) return null;
    const list = split(kind[2]);
    if (kind[1] === 'linear') {
      let turn = Math.PI;
      if (/^-?[\d.]+deg/.test(list[0])) turn = num(list.shift()) * Math.PI / 180;
      else if (/^to /.test(list[0])) turn = { 'to top': 0, 'to right': Math.PI / 2, 'to bottom': Math.PI, 'to left': -Math.PI / 2 }[list.shift()] ?? Math.PI;
      const l = Math.abs(w * Math.sin(turn)) + Math.abs(h * Math.cos(turn)), dx = Math.sin(turn) * l / 2, dy = -Math.cos(turn) * l / 2, cx = x + w / 2, cy = y + h / 2, fill = poured(g.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy), shades(list, l));
      return () => { g.fillStyle = fill; g.fillRect(x - 1, y - 1, w + 2, h + 2); };
    }
    let rx = w / 2, ry = h / 2, cx = w / 2, cy = h / 2;
    if (!/^(rgb|#|color)/.test(list[0])) {
      const [size, place] = list.shift().split(/\s*\bat\b\s*/), s = size.replace(/ellipse|circle/, '').trim().split(/\s+/).filter(Boolean);
      if (place) { const at = place.split(/\s+/); cx = part(at[0], w); cy = part(at[1] ?? '50%', h); }
      if (/^[\d.]/.test(s[0] || '')) { rx = part(s[0], w); ry = part(s[1] ?? s[0], h); }
      else {
        const near = /closest-side/.test(size), fx = near ? Math.min(cx, w - cx) : Math.max(cx, w - cx), fy = near ? Math.min(cy, h - cy) : Math.max(cy, h - cy), k = near ? 1 : Math.SQRT2;
        if (/circle/.test(size)) rx = ry = near ? Math.min(fx, fy) : Math.hypot(fx, fy);
        else { rx = fx * k; ry = fy * k; }
      }
    }
    const fill = poured(g.createRadialGradient(0, 0, 0, 0, 0, rx || 1), shades(list, rx || 1));
    return () => { g.save(); g.translate(x + cx, y + cy); g.scale(1, ry / rx || 1); g.fillStyle = fill; g.fillRect(-1e4, -1e4, 2e4, 2e4); g.restore(); };
  }
  const even = (x, y, w, h) => {
    const { a: k, b: turn, d: l, e, f } = g.getTransform();
    if (turn || !k || !l) return [x, y, w, h];
    const [x1, x2] = [x, x + w].map((v) => (Math.round(v * k + e) - e) / k), [y1, y2] = [y, y + h].map((v) => (Math.round(v * l + f) - f) / l);
    return [x1, y1, x2 - x1, y2 - y1];
  };
  const outline = (x, y, w, h, r) => { g.beginPath(); r.some((v) => v > 0) ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  const spots = (v) => { const [a, b = '50%'] = v.match(/calc\(.*?\)|\S+/g); return [a, b]; };
  const along = (v, whole, own) => { const [, share, sign = '+', px = 0] = /(-?[\d.]+)%(?: ([+-]) ([\d.]+)px)?/.exec(v) || []; return share ? (whole - own) * share / 100 + +(sign + px) : num(v); };
  const fit = (o, p, x, y, w, h, contain, spot = '50% 50%') => {
    const s = (contain ? Math.min : Math.max)(w / p.naturalWidth, h / p.naturalHeight), iw = p.naturalWidth * s, ih = p.naturalHeight * s, [a, b] = spots(spot);
    o.drawImage(p, x + along(a, w, iw), y + along(b, h, ih), iw, ih);
  };
  function seen(y, h) {
    const back = g.getTransform().inverse(), at = [[0, 0], [canvas.width, 0], [0, canvas.height], [canvas.width, canvas.height]].map(([a, b]) => back.transformPoint({ x: a, y: b }).y);
    return [Math.max(y, Math.min(...at)), Math.min(y + h, Math.max(...at))];
  }
  const spun = new Map();
  function sheet(p, w, h, k) {
    const key = p.src + Math.round(w * k) + 'x' + Math.round(h * k);
    let c = spun.get(key);
    if (!c) {
      c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k));
      c.height = Math.max(1, Math.round(h * k));
      c.getContext('2d').drawImage(p, 0, 0, c.width, c.height);
      if (spun.size > 5) spun.delete(spun.keys().next().value);
      spun.set(key, c);
    }
    return c;
  }
  function tiled(o, p, x, y, w, h, size, repeat, spot) {
    const iw = p.naturalWidth, ih = p.naturalHeight, [sw, sh = 'auto'] = size.split(' '), [px, py] = spots(spot);
    let tw = sw === 'auto' ? 0 : part(sw, w), th = sh === 'auto' ? 0 : part(sh, h);
    if (!tw && !th) { tw = iw; th = ih; }
    tw ||= th * iw / ih;
    th ||= tw * ih / iw;
    const across = /^repeat(-x)?$/.test(repeat), down = /^repeat(-y)?$/.test(repeat), [from, to] = seen(y, h), one = sheet(p, tw, th, Math.abs(o.getTransform().a) || 1);
    let x1 = x + along(px, w, tw), y1 = y + along(py, h, th);
    if (across) x1 -= Math.ceil((x1 - x - .5) / tw) * tw;
    if (down) y1 -= Math.ceil((y1 - y - .5) / th) * th;
    for (let b = y1; b < y + h && (down || b === y1); b += th) if (b + th > from && b < to) for (let a = x1; a < x + w && (across || a === x1); a += tw) o.drawImage(one, a, b, tw, th);
  }
  function box(cs, x, y, w, h) {
    const r = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => Math.min(part(v, Math.min(w, h)), w / 2, h / 2));
    const fill = cs.backgroundColor, image = cs.backgroundImage;
    if (!clear(fill)) ops.push(() => { outline(...even(x, y, w, h), r); g.fillStyle = fill; g.fill(); });
    if (image !== 'none') {
      const sizes = split(cs.backgroundSize), repeats = split(cs.backgroundRepeat), spots = split(cs.backgroundPosition), layers = split(image).map((one, i) => {
        const url = one.match(/^url\("?(.*?)"?\)$/), size = sizes[i % sizes.length], repeat = repeats[i % repeats.length], spot = spots[i % spots.length];
        if (!url) return gradient(one, x, y, w, h);
        fetched(url[1]);
        return (...at) => { const p = fetched(url[1]); if (p) /cover|contain/.test(size) ? fit(g, p, ...at, size === 'contain', spot) : tiled(g, p, ...at, size, repeat, spot); };
      }).filter(Boolean).reverse();
      ops.push(() => { const at = even(x, y, w, h); g.save(); outline(...at, r); g.clip(); for (const one of layers) one(...at); g.restore(); });
    }
    const side = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map(num), ink = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor], look = [cs.borderTopStyle, cs.borderRightStyle, cs.borderBottomStyle, cs.borderLeftStyle], t = side[0];
    if (t && side.every((v) => v === t) && ink.every((v) => v === ink[0]) && !clear(ink[0]) && look[0] !== 'none') {
      const inner = r.map((v) => Math.max(0, v - t / 2)), dash = look[0] === 'dashed' ? [t * 3, t * 3] : look[0] === 'dotted' ? [t, t] : [];
      ops.push(() => { const [a, b, c, d] = even(x, y, w, h); outline(a + t / 2, b + t / 2, c - t, d - t, inner); g.strokeStyle = ink[0]; g.lineWidth = t; g.setLineDash(dash); g.stroke(); g.setLineDash([]); });
    } else side.forEach((v, i) => {
      if (!v || clear(ink[i]) || look[i] === 'none') return;
      ops.push(() => { const [a, b, c, d] = even(x, y, w, h); g.fillStyle = ink[i]; g.fillRect(...[[a, b, c, v], [a + c - v, b, v, d], [a, b + d - v, c, v], [a, b, v, d]][i]); });
    });
    return r;
  }
  function rows(node) {
    const text = node.data, was = lines.get(node), range = document.createRange();
    if (was && was.text === text && was.wide === innerWidth && was.at === place(node)) return was.out;
    const out = [];
    range.selectNodeContents(node);
    const total = range.getClientRects();
    const put = (a, b) => {
      while (a < b && /\s/.test(text[a])) a++;
      while (b > a && /\s/.test(text[b - 1])) b--;
      if (a === b) return;
      range.setStart(node, a);
      range.setEnd(node, b);
      const r = flat(range.getBoundingClientRect());
      if (r.w) out.push({ t: text.slice(a, b).replace(/\s+/g, ' '), ...r });
    };
    if (total.length === 1) put(0, text.length);
    else if (total.length) for (let a = 0; a < text.length;) {
      let low = a + 1, high = text.length, first = null;
      range.setStart(node, a);
      const same = (b) => { range.setEnd(node, b); const r = range.getClientRects(); if (!r.length) return true; first ??= r[0]; return r[r.length - 1].top - first.top < first.height * .6; };
      if (same(high)) low = high;
      else while (high - low > 1) { const m = (low + high) >> 1; same(m) ? low = m : high = m; }
      put(a, low);
      a = low;
    }
    lines.set(node, { text, wide: innerWidth, at: place(node), out });
    return out;
  }
  const place = (node) => { const r = node.parentElement.getBoundingClientRect(); return `${Math.round(r.left + x0)} ${Math.round(r.top + y0)} ${Math.round(r.width)}`; };
  const letters = (cs) => ({ font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, ink: cs.color, way: cs.direction, apart: cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing, words: cs.wordSpacing === 'normal' ? '0px' : cs.wordSpacing });
  const dress = (f) => { g.font = f.font; g.direction = f.way; g.textAlign = 'left'; if ('letterSpacing' in g) { g.letterSpacing = f.apart; g.wordSpacing = f.words; } };
  function write(node, cs, line) {
    const f = letters(cs);
    dress(f);
    for (const r of rows(node)) {
      if (r.y > bottom || r.y + r.h < top) continue;
      const t = cs.textTransform === 'uppercase' ? r.t.toUpperCase() : r.t, m = g.measureText(t), k = m.width ? r.w / m.width : 1, base = r.y + (r.h + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2, size = num(cs.fontSize);
      ops.push(() => { dress(f); g.fillStyle = f.ink; g.save(); g.translate(r.x, base); g.scale(k, 1); g.fillText(t, 0, 0); g.restore(); });
      if (line) { const at = [r.x, base + (line.off === 'auto' ? size * .1 : num(line.off)), r.w, Math.max(1, num(line.thick) || size / 18)]; ops.push(() => { g.fillStyle = f.ink; g.fillRect(...at); }); }
    }
  }
  function strokes(svg, cs, x, y) {
    const ink = cs.color;
    for (const e of svg.children) {
      const n = (k) => +e.getAttribute(k), at = /\((-?[\d.]+)/.exec(e.getAttribute('transform')) || [0, 0];
      if (e.localName === 'path' && !paths.has(e)) paths.set(e, new Path2D(e.getAttribute('d')));
      ops.push(() => { g.fillStyle = ink; g.save(); g.translate(x + +at[1], y); e.localName === 'path' ? g.fill(paths.get(e)) : g.fillRect(n('x'), n('y'), n('width'), n('height')); g.restore(); });
    }
  }
  function vector(svg, cs, x, y, w, h) {
    const key = svg.outerHTML + cs.color + Math.round(w);
    let src = drawn.get(key);
    if (!src) {
      const copy = svg.cloneNode(true), from = [svg, ...svg.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
      from.forEach((e, i) => { const s = getComputedStyle(e); for (const n of ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity']) to[i].setAttribute(n, s.getPropertyValue(n)); });
      copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      copy.style.rotate = copy.style.transform = 'none';
      copy.setAttribute('width', w);
      copy.setAttribute('height', h);
      src = 'data:image/svg+xml,' + encodeURIComponent(copy.outerHTML);
      drawn.set(key, src);
    }
    fetched(src);
    ops.push(() => { const p = fetched(src); if (p) g.drawImage(p, x, y, w, h); });
  }
  const mould = (s, what) => s['mask' + what] || s['webkitMask' + what] || '';
  function stencil(s, x, y, w, h) {
    const [, url] = mould(s, 'Image').match(/url\("?(.*?)"?\)/) || [];
    if (!url) return false;
    const fill = clear(s.backgroundColor) ? s.color : s.backgroundColor, size = mould(s, 'Size'), repeat = mould(s, 'Repeat'), spot = mould(s, 'Position');
    fetched(url);
    ops.push(() => {
      const p = fetched(url), [from, to] = seen(y, h);
      if (!p || to <= from) return;
      const c = document.createElement('canvas'), k = 2, o = c.getContext('2d');
      c.width = Math.ceil(w * k);
      c.height = Math.ceil((to - from) * k);
      o.setTransform(k, 0, 0, k, -x * k, -from * k);
      /cover|contain/.test(size) ? fit(o, p, x, y, w, h, size === 'contain', spot) : tiled(o, p, x, y, w, h, size, repeat, spot);
      o.setTransform(1, 0, 0, 1, 0, 0);
      o.globalCompositeOperation = 'source-in';
      o.fillStyle = fill;
      o.fillRect(0, 0, c.width, c.height);
      g.drawImage(c, x, from, c.width / k, c.height / k);
    });
    return true;
  }
  function extra(el, which, cs, x, y, w, h) {
    const s = getComputedStyle(el, which);
    if (s.content === 'none' || s.content === 'normal' || s.display === 'none') return;
    const pw = num(s.width), ph = num(s.height);
    if (!pw || !ph) return;
    let area, k = 1;
    if (s.position === 'absolute') {
      let home = el;
      while (home && getComputedStyle(home).position === 'static' && home !== document.body) home = home.parentElement;
      const hs = getComputedStyle(home), at = flat(home.getBoundingClientRect(), hs);
      k = at.w / num(hs.width) || 1;
      area = [at.x + (num(hs.borderLeftWidth) + num(s.left)) * k, at.y + (num(hs.borderTopWidth) + num(s.top)) * k, (pw + (s.boxSizing === 'border-box' ? 0 : 2 * num(s.borderLeftWidth))) * k, ph * k];
    } else if (/flex/.test(cs.display)) {
      const start = (which === '::before') === (cs.direction !== 'rtl');
      area = [start ? x + num(cs.paddingLeft) : x + w - num(cs.paddingRight) - pw, cs.alignItems === 'center' ? y + (h - ph) / 2 : y + num(cs.paddingTop), pw, ph];
    } else return;
    const m = matrix(s), [ox, oy] = s.transformOrigin.split(' ').map((v) => num(v) * k), [ax, ay] = [area[0] + ox, area[1] + oy];
    if (!m.isIdentity) ops.push(() => { g.save(); g.translate(ax, ay); g.transform(m.a, m.b, m.c, m.d, m.e * k, m.f * k); g.translate(-ax, -ay); });
    trimmed(s, ...area, () => stencil(s, ...area) || box(s, ...area));
    if (!m.isIdentity) ops.push(() => { g.restore(); });
  }
  function field(el, cs, x, y, w, h) {
    const name = el.localName, t = name === 'select' ? el.selectedOptions[0]?.text : /checkbox|radio/.test(el.type) ? '' : el.value || el.placeholder;
    if (!t) return;
    const f = { ...letters(el.placeholder && !el.value ? getComputedStyle(el, '::placeholder') : cs), way: cs.direction }, rtl = cs.direction === 'rtl';
    dress(f);
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: low } = g.measureText(t), long = name === 'textarea', from = x + num(cs.borderLeftWidth) + num(cs.paddingLeft), wide = w - num(cs.borderLeftWidth) - num(cs.paddingLeft) - num(cs.paddingRight) - num(cs.borderRightWidth), high = num(cs.lineHeight) || num(cs.fontSize) * 1.2, said = long ? [] : [t];
    if (long) for (const part of t.split('\n')) {
      let one = '';
      for (const word of part.split(/(?<= )/)) { if (one && g.measureText(one + word.trimEnd()).width > wide) { said.push(one); one = ''; } one += word; }
      said.push(one);
    }
    const over = long ? y + num(cs.borderTopWidth) + num(cs.paddingTop) - el.scrollTop : y + (h - high) / 2;
    said.forEach((one, i) => {
      const at = over + high * i;
      if (!one.trim() || at + high < Math.max(y, top) || at > Math.min(y + h, bottom)) return;
      dress(f);
      const left = rtl ? from + wide - g.measureText(one.trimEnd()).width : from, base = at + (high + up - low) / 2;
      ops.push(() => { dress(f); g.fillStyle = f.ink; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillText(one.trimEnd(), left, base); g.restore(); });
    });
  }
  function walk(el, line) {
    const b = el.getBoundingClientRect(), stirring = stirs.has(el), reach = 40 + (stirs.get(el) || 0);
    const away = b.bottom + y0 < top - reach || b.top + y0 > bottom + reach, hollow = !b.width && !b.height;
    if ((away && (b.height > 60 || !el.children.length)) || (hollow && !el.children.length)) return;
    if (el.matches(skip)) return;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || (!stirring && !+cs.opacity)) return;
    stirring ? followed(el, b, () => seat(el, cs, b, line)) : seat(el, cs, b, line);
  }
  function seat(el, cs, b, line) {
    const turn = tilt ? null : turned(cs);
    if (mirror === null && num(cs.scale) < 0) {
      const o = mirror = b.left + x0 + b.width / 2;
      ops.push(() => { g.save(); g.translate(2 * o, 0); g.scale(-1, 1); });
      paint(el, cs, b, line);
      ops.push(() => { g.restore(); });
      mirror = null;
    } else if (turn) {
      const { angle, wide, tall } = turn, o = tilt = { x: b.left + x0 + b.width / 2, y: b.top + y0 + b.height / 2, cos: Math.cos(angle), sin: Math.sin(angle), wide, tall };
      ops.push(() => { g.save(); g.translate(o.x, o.y); g.rotate(angle); g.translate(-o.x, -o.y); });
      paint(el, cs, b, line);
      ops.push(() => { g.restore(); });
      tilt = null;
    } else paint(el, cs, b, line);
  }
  function paint(el, cs, b, line) {
    const { x, y, w, h } = flat(b, cs);
    const own = +cs.opacity, name = el.localName, stirring = stirs.has(el), faded = own < 1 || stirring;
    if (faded) ops.push(() => { fades.push(g.globalAlpha = fades[fades.length - 1] * (stirring ? +getComputedStyle(el).opacity : own)); });
    const done = () => { if (faded) ops.push(() => { fades.pop(); g.globalAlpha = fades[fades.length - 1]; }); };
    if (stencil(cs, x, y, w, h)) return done();
    const inline = cs.display === 'inline', r = inline && clear(cs.backgroundColor) ? [0, 0, 0, 0] : box(cs, x, y, w, h);
    if (name === 'svg') { el.parentNode.matches('.swell') ? strokes(el, cs, x, y) : vector(el, cs, x, y, w, h); return done(); }
    if (name === 'img') {
      const spot = cs.objectPosition, how = cs.objectFit;
      if (!el.complete) el.addEventListener('load', ready, { once: true });
      ops.push(() => { if (!el.complete || !el.naturalWidth) return; const at = even(x, y, w, h); g.save(); outline(...at, r); g.clip(); how === 'fill' ? g.drawImage(el, ...at) : fit(g, el, ...at, how === 'contain', spot); g.restore(); });
      return done();
    }
    if (name === 'canvas') { ops.push(() => { if (el.width && el.height) g.drawImage(el, x, y, w, h); }); return done(); }
    if (/^(input|select|textarea)$/.test(name)) { field(el, cs, x, y, w, h); return done(); }
    const under = /underline/.test(cs.textDecorationLine) ? { off: cs.textUnderlineOffset, thick: cs.textDecorationThickness } : inline ? line : null;
    if (cs.display === 'list-item' && cs.listStyleType === 'disc') { const s = num(cs.fontSize), at = [cs.direction === 'rtl' ? x + w + s * .85 : x - s * .85, y + num(cs.lineHeight || s * 1.5) / 2, s * .17], ink = cs.color; ops.push(() => { g.fillStyle = ink; g.beginPath(); g.arc(...at, 0, 7); g.fill(); }); }
    const cuts = cs.overflowY !== 'visible';
    if (cuts) ops.push(() => { g.save(); cs.overflowY === 'clip' ? (g.beginPath(), g.rect(x - 1e4, y, w + 2e4, h)) : outline(x, y, w, h, r); g.clip(); });
    extra(el, '::before', cs, x, y, w, h);
    const shut = name === 'details' && !el.open;
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { if (n.data.trim()) write(n, cs, under); }
      else if (n.nodeType === 1 && (!shut || n.localName === 'summary')) walk(n, under);
    }
    extra(el, '::after', cs, x, y, w, h);
    if (cuts) ops.push(() => { g.restore(); });
    done();
  }
  function gather(i) {
    if (lists.has(i)) return false;
    x0 = scrollX;
    y0 = scrollY;
    top = i * tile;
    bottom = top + tile;
    ops = [];
    live = false;
    const c = getComputedStyle(document.body).backgroundColor;
    paper = clear(c) ? '#fff' : c;
    for (const el of document.body.children) walk(el, null);
    ops.live = live;
    lists.set(i, ops);
    return true;
  }
  function heed(from, to) {
    const now = new Map();
    let fresh = false;
    for (const a of document.getAnimations()) {
      const e = a.effect, el = e && !e.pseudoElement && e.target;
      if (!el || a.playState !== 'running' || el.closest(skip)) continue;
      if (!known.has(a)) {
        const frames = e.getKeyframes(), said = [frames[0], frames[frames.length - 1]].map((f) => `${f.transform || ''} ${f.translate || ''}`).join().match(/-?[\d.]+(?=px)/g) || [];
        known.set(a, ['transform', 'translate', 'rotate', 'scale', 'opacity'].some((k) => k in frames[0]) ? Math.max(0, ...said.map(Math.abs)) : -1);
      }
      const reach = known.get(a), b = reach < 0 ? null : el.getBoundingClientRect();
      if (b && b.bottom + scrollY + reach > from && b.top + scrollY - reach < to) now.set(el, Math.max(reach, now.get(el) || 0));
    }
    for (const el of now.keys()) if (!stirs.has(el)) fresh = true;
    if (!fresh) for (const el of now.keys()) now.set(el, stirs.get(el));
    if (fresh || now.size !== stirs.size) { stirs.clear(); for (const [el, reach] of now) stirs.set(el, reach); }
    return fresh ? 2 : now.size ? 1 : 0;
  }
  return {
    canvas, gather, tile, heed,
    live: (i) => !!(lists.get(i) || {}).live,
    paint(i, left, wide, scale) {
      gather(i);
      top = i * tile;
      bottom = top + tile;
      fades.length = 1;
      const W = Math.round(wide * scale), H = Math.round(tile * scale);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      g.setTransform(scale, 0, 0, scale, -left * scale, -i * tile * scale);
      g.globalAlpha = 1;
      g.fillStyle = paper;
      g.fillRect(left - 10, i * tile - 10, wide + 20, tile + 20);
      for (const op of lists.get(i)) op();
      return canvas;
    },
    forget() { lists.clear(); },
  };
}
