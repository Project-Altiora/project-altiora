function createEcho({ skip = 'header,.tray,dialog,script,style,template,[hidden]', ready = () => {} } = {}) {
  const lines = new WeakMap(), pictures = new Map(), parsed = new Map();
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { alpha: false });
  let ratio = 1, top = 0, bottom = 0, left = 0;
  const num = (v) => parseFloat(v) || 0;
  const clear = (c) => !c || c === 'transparent' || /, 0\)$|\/ 0\)$/.test(c);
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
  const split = (s) => { const out = []; let deep = 0, at = 0; for (let i = 0; i < s.length; i++) { if (s[i] === '(') deep++; else if (s[i] === ')') deep--; else if (s[i] === ',' && !deep) { out.push(s.slice(at, i).trim()); at = i + 1; } } out.push(s.slice(at).trim()); return out; };
  const part = (v, whole) => (/%$/.test(v) ? num(v) / 100 * whole : num(v));
  const stops = (list, length, add) => {
    const all = list.map((s) => { const m = s.match(/^(.*?)(?:\s+(-?[\d.]+(?:px|%)))?$/); return [m[1], m[2] === undefined ? null : part(m[2], length) / length]; });
    if (all[0][1] === null) all[0][1] = 0;
    if (all[all.length - 1][1] === null) all[all.length - 1][1] = 1;
    for (let i = 1; i < all.length; i++) if (all[i][1] === null) { let j = i; while (all[j][1] === null) j++; const from = all[i - 1][1], step = (all[j][1] - from) / (j - i + 1); for (; i < j; i++) all[i][1] = all[i - 1][1] + step; }
    const none = (c) => clear(c) || /^rgba\(0, 0, 0, 0\)$/.test(c), bare = (c) => { const m = c.match(/[\d.]+/g); return m && m.length >= 3 ? `rgba(${m[0]}, ${m[1]}, ${m[2]}, 0)` : c; };
    all.forEach(([c, at], i) => {
      const spot = Math.max(0, Math.min(1, at));
      if (!none(c)) return add.addColorStop(spot, c);
      if (i) add.addColorStop(spot, bare(all[i - 1][0]));
      if (i < all.length - 1) add.addColorStop(spot, bare(all[i + 1][0]));
    });
    return add;
  };
  function wash(image, x, y, w, h) {
    const kind = image.match(/^(linear|radial)-gradient\((.*)\)$/s);
    if (!kind) return;
    const list = split(kind[2]);
    if (kind[1] === 'linear') {
      let turn = Math.PI;
      if (/^-?[\d.]+deg/.test(list[0])) turn = num(list.shift()) * Math.PI / 180;
      else if (/^to /.test(list[0])) { const to = list.shift(); turn = { 'to top': 0, 'to right': Math.PI / 2, 'to bottom': Math.PI, 'to left': -Math.PI / 2 }[to] ?? Math.PI; }
      const l = Math.abs(w * Math.sin(turn)) + Math.abs(h * Math.cos(turn)), cx = x + w / 2, cy = y + h / 2, dx = Math.sin(turn) * l / 2, dy = -Math.cos(turn) * l / 2;
      g.fillStyle = stops(list, l, g.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy));
      g.fillRect(x, y, w, h);
      return;
    }
    let rx = w / 2, ry = h / 2, cx = w / 2, cy = h / 2;
    if (!/^(rgb|#|color)/.test(list[0])) {
      const [size, place] = list.shift().split(/\s*\bat\b\s*/), s = size.replace(/ellipse|circle/, '').trim().split(/\s+/).filter(Boolean);
      if (place) { const at = place.split(/\s+/); cx = part(at[0], w); cy = part(at[1] ?? '50%', h); }
      if (/^[\d.]/.test(s[0] || '')) { rx = part(s[0], w); ry = part(s[1] ?? s[0], h); }
      else { const fx = Math.max(cx, w - cx), fy = Math.max(cy, h - cy); if (/circle/.test(size)) rx = ry = Math.hypot(fx, fy); else { rx = fx * Math.SQRT2; ry = fy * Math.SQRT2; } }
    }
    g.save();
    g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.translate(x + cx, y + cy); g.scale(1, ry / rx || 1);
    g.fillStyle = stops(list, rx, g.createRadialGradient(0, 0, 0, 0, 0, rx));
    g.fillRect(-1e4, -1e4, 2e4, 2e4);
    g.restore();
  }
  const shape = (x, y, w, h, r) => { g.beginPath(); r.some((v) => v > 0) ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  function box(el, cs, b) {
    const x = b.left - left, y = b.top, w = b.width, h = b.height, r = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => Math.min(/%/.test(v) ? num(v) / 100 * Math.min(w, h) : num(v), w / 2, h / 2));
    const image = cs.backgroundImage;
    if (!clear(cs.backgroundColor)) { shape(x, y, w, h, r); g.fillStyle = cs.backgroundColor; g.fill(); }
    if (image !== 'none') {
      g.save(); shape(x, y, w, h, r); g.clip();
      for (const one of split(image).reverse()) { const url = one.match(/^url\("?(.*?)"?\)$/); if (url) { const p = fetched(url[1]); if (p) cover(p, x, y, w, h, /contain/.test(cs.backgroundSize)); } else wash(one, x, y, w, h); }
      g.restore();
    }
    const side = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map(num), ink = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor], look = [cs.borderTopStyle, cs.borderRightStyle, cs.borderBottomStyle, cs.borderLeftStyle];
    if (side[0] && side.every((v) => v === side[0]) && ink.every((v) => v === ink[0]) && !clear(ink[0]) && look[0] !== 'none') {
      const t = side[0];
      shape(x + t / 2, y + t / 2, w - t, h - t, r.map((v) => Math.max(0, v - t / 2)));
      g.strokeStyle = ink[0]; g.lineWidth = t; g.setLineDash(look[0] === 'dashed' ? [t * 3, t * 3] : look[0] === 'dotted' ? [t, t] : []); g.stroke(); g.setLineDash([]);
    } else side.forEach((t, i) => {
      if (!t || clear(ink[i]) || look[i] === 'none') return;
      g.fillStyle = ink[i];
      if (i === 0) g.fillRect(x, y, w, t); else if (i === 1) g.fillRect(x + w - t, y, t, h); else if (i === 2) g.fillRect(x, y + h - t, w, t); else g.fillRect(x, y, t, h);
    });
    return r;
  }
  function cover(p, x, y, w, h, contain, px = 0.5, py = 0.5) {
    const iw = p.naturalWidth || p.width, ih = p.naturalHeight || p.height, s = (contain ? Math.min : Math.max)(w / iw, h / ih);
    g.drawImage(p, x + (w - iw * s) * px, y + (h - ih * s) * py, iw * s, ih * s);
  }
  function rows(node) {
    const text = node.data, was = lines.get(node), out = [], range = document.createRange();
    if (was && was.text === text && was.wide === innerWidth) return was.out;
    range.selectNodeContents(node);
    const total = range.getClientRects();
    if (!total.length) return out;
    const y0 = scrollY, x0 = scrollX;
    const put = (a, b) => {
      range.setStart(node, a); range.setEnd(node, b);
      const r = range.getBoundingClientRect(), t = text.slice(a, b).replace(/\s+/g, ' ').trim();
      if (t && r.width) out.push({ t, x: r.left + x0, y: r.top + y0, w: r.width, h: r.height });
    };
    if (total.length === 1) put(0, text.length);
    else {
      let a = 0;
      while (a < text.length) {
        range.setStart(node, a);
        let low = a + 1, high = text.length, first = null;
        const same = (b) => { range.setEnd(node, b); const r = range.getClientRects(); if (!r.length) return true; if (first === null) first = r[0]; return r[r.length - 1].top - first.top < first.height * 0.6; };
        if (same(high)) low = high;
        else while (high - low > 1) { const m = (low + high) >> 1; same(m) ? (low = m) : (high = m); }
        put(a, low);
        a = low;
      }
    }
    lines.set(node, { text, wide: innerWidth, out });
    return out;
  }
  function write(node, cs, line) {
    const list = rows(node);
    if (!list.length) return;
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    g.fillStyle = cs.color;
    g.direction = cs.direction;
    g.textAlign = 'left';
    if ('letterSpacing' in g) { g.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing; g.wordSpacing = cs.wordSpacing === 'normal' ? '0px' : cs.wordSpacing; }
    for (const r of list) {
      const y = r.y - scrollY;
      if (y > bottom || y + r.h < top) continue;
      const t = cs.textTransform === 'uppercase' ? r.t.toUpperCase() : r.t, m = g.measureText(t), k = m.width ? r.w / m.width : 1, base = y + (r.h - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
      g.save();
      g.translate(r.x - scrollX - left, base);
      g.scale(k, 1);
      g.fillText(t, 0, 0);
      g.restore();
      if (line) { const size = num(cs.fontSize), off = line.off === 'auto' ? size * 0.1 : num(line.off); g.fillRect(r.x - scrollX - left, base + off, r.w, Math.max(1, num(line.thick) || size / 18)); }
    }
  }
  function draw(svg, cs, b) {
    const key = svg.outerHTML + cs.color + Math.round(b.width);
    let src = parsed.get(key);
    if (!src) {
      const copy = svg.cloneNode(true), from = [svg, ...svg.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')];
      from.forEach((e, i) => { const s = getComputedStyle(e); for (const n of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity']) to[i].setAttribute(n, s.getPropertyValue(n)); });
      copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); copy.setAttribute('width', b.width); copy.setAttribute('height', b.height);
      src = 'data:image/svg+xml,' + encodeURIComponent(copy.outerHTML);
      parsed.set(key, src);
    }
    const p = fetched(src);
    if (p) g.drawImage(p, b.left - left, b.top, b.width, b.height);
  }
  function walk(el, line) {
    const b = el.getBoundingClientRect();
    if (b.bottom < top - 40 || b.top > bottom + 40 || (!b.width && !b.height && !el.children.length)) return;
    if (el.matches(skip)) return;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return;
    const fade = +cs.opacity;
    if (!fade) return;
    const was = g.globalAlpha;
    g.globalAlpha = was * fade;
    const mask = cs.maskImage && cs.maskImage !== 'none' ? cs.maskImage : cs.webkitMaskImage;
    if (mask && mask !== 'none') {
      const url = mask.match(/url\("?(.*?)"?\)/), p = url && fetched(url[1]);
      if (p) {
        const c = document.createElement('canvas'); c.width = Math.ceil(b.width * ratio); c.height = Math.ceil(b.height * ratio);
        const o = c.getContext('2d'), s = Math.min(c.width / p.naturalWidth, c.height / p.naturalHeight), w = p.naturalWidth * s, h = p.naturalHeight * s;
        o.drawImage(p, (c.width - w) / 2, (c.height - h) / 2, w, h); o.globalCompositeOperation = 'source-in'; o.fillStyle = clear(cs.backgroundColor) ? cs.color : cs.backgroundColor; o.fillRect(0, 0, c.width, c.height);
        g.drawImage(c, b.left - left, b.top, b.width, b.height);
      }
      g.globalAlpha = was;
      return;
    }
    const inline = cs.display === 'inline';
    let r = [0, 0, 0, 0];
    if (!inline || !clear(cs.backgroundColor)) r = box(el, cs, b);
    const name = el.localName;
    if (name === 'svg') { draw(el, cs, b); g.globalAlpha = was; return; }
    if (name === 'img') {
      if (el.complete && el.naturalWidth) {
        const at = cs.objectPosition.split(' ').map((v) => num(v) / 100);
        g.save(); shape(b.left - left, b.top, b.width, b.height, r); g.clip();
        cs.objectFit === 'fill' ? g.drawImage(el, b.left - left, b.top, b.width, b.height) : cover(el, b.left - left, b.top, b.width, b.height, cs.objectFit === 'contain', at[0], at[1]);
        g.restore();
      }
      g.globalAlpha = was;
      return;
    }
    if (/^(input|select|textarea)$/.test(name)) {
      const t = name === 'select' ? (el.selectedOptions[0] || {}).text : el.type === 'checkbox' || el.type === 'radio' ? '' : el.value || el.placeholder;
      if (t) { if ('letterSpacing' in g) g.letterSpacing = g.wordSpacing = '0px'; g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color; g.direction = cs.direction; g.textAlign = cs.direction === 'rtl' ? 'right' : 'left'; const m = g.measureText(t); g.save(); shape(b.left - left, b.top, b.width, b.height, [0, 0, 0, 0]); g.clip(); g.fillText(t, cs.direction === 'rtl' ? b.right - left - num(cs.paddingRight) : b.left - left + num(cs.paddingLeft), b.top + (b.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); g.restore(); }
      g.globalAlpha = was;
      return;
    }
    const under = /underline/.test(cs.textDecorationLine) ? { off: cs.textUnderlineOffset, thick: cs.textDecorationThickness } : inline ? line : null;
    if (cs.display === 'list-item' && cs.listStyleType === 'disc') { const s = num(cs.fontSize), rtl = cs.direction === 'rtl'; g.fillStyle = cs.color; g.beginPath(); g.arc(rtl ? b.right - left + s * 0.85 : b.left - left - s * 0.85, b.top + num(cs.lineHeight || s * 1.5) / 2, s * 0.17, 0, 7); g.fill(); }
    const hides = cs.overflowX !== 'visible' && cs.overflowX !== 'clip';
    if (hides) { g.save(); shape(b.left - left, b.top, b.width, b.height, r); g.clip(); }
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { if (n.data.trim()) write(n, cs, under); }
      else if (n.nodeType === 1) walk(n, under);
    }
    if (hides) g.restore();
    g.globalAlpha = was;
  }
  return {
    canvas,
    paint(x, y, w, h, scale) {
      ratio = scale; left = x; top = y; bottom = y + h;
      const W = Math.round(w * scale), H = Math.round(h * scale);
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      g.setTransform(scale, 0, 0, scale, 0, -y * scale);
      g.globalAlpha = 1;
      const paper = getComputedStyle(document.body).backgroundColor;
      g.fillStyle = clear(paper) ? '#fff' : paper;
      g.fillRect(-10, y - 10, w + 20, h + 20);
      for (const el of document.body.children) walk(el, null);
      return canvas;
    },
    forget() { },
  };
}
