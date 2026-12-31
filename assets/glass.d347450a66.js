(()=>{'use strict';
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

const GLASS_LIGHT = `
const vec3 LUMA = vec3(.2126, .7152, .0722);
vec3 slab(vec2 p, vec4 s, float r) {
vec2 b = s.zw * .5, c = p - s.xy - b, q = abs(c) - b + r, w = vec2(c.x < 0. ? -1. : 1., c.y < 0. ? -1. : 1.);
if (q.x > 0. && q.y > 0.) { float l = length(q); return vec3(l - r, w * q / max(l, .001)); }
return q.x > q.y ? vec3(q.x - r, w.x, 0.) : vec3(q.y - r, 0., w.y);
}
float share = 0.;
vec3 melt(vec3 a, vec3 b, float k) {
float h = clamp(.5 + .5 * (a.x - b.x) / max(k, .01), 0., 1.);
share = h;
return vec3(mix(a.x, b.x, h) - k * h * (1. - h), normalize(mix(a.yz, b.yz, h) + 1e-4));
}
vec3 glass(vec2 p, vec3 f, vec2 tone) {
float night = tone.x;
float t = clamp(-f.x / shape.x, 0., 1.), u = 1. - t, mid = smoothstep(.30, .85, t) * form;
vec2 n = f.yz;
vec3 k = texture(bends, vec2(t, .5)).rgb * shape.y * form, back;
if (t > .985) back = calm(p);
else {
float lod = (mix(.3, 3.2, smoothstep(.02, .62, t)) + calmer * 1.6) * form;
if (u > .42 && calmer < .9) {
vec3 a = crisp(p - n * k.r, lod), b = crisp(p - n * mix(k.r, k.g, .5), lod), c = crisp(p - n * k.g, lod), d = crisp(p - n * mix(k.g, k.b, .5), lod), e = crisp(p - n * k.b, lod);
back = vec3((a.r * 2. + b.r * 1.5 + c.r * .5) * .25, (b.g + c.g * 2. + d.g) * .25, (c.b * .5 + d.b * 1.5 + e.b * 2.) * .25);
back = mix(c, back, smoothstep(.42, .5, u));
} else back = crisp(p - n * k.g, lod);
if (mid > 0.) back = mix(back, calm(p - n * k.g), mid);
}
float held = min(tone.y, 1.), calmed = max(mid, max(tone.y - 1., 0.) * smoothstep(.06, .36, t) * form);
float luma = sqrt(dot(back * back, LUMA)), hold = mix(.3, 1., calmed) * held, veil = share * thick, film = mix(.08, .22, held) + .46 * veil;
float lit = max(mix(.05, film, calmed), clamp((.61 - luma) / max(rims.x - luma, .001), 0., .92) * hold);
float sunk = max(mix(.06, film + .02, calmed), clamp((luma - .375) / max(luma - rims.y, .001), 0., .92) * hold);
vec3 col = mix(mix(back, day, lit * form), mix(back, dusk, sunk * form), night);
float face = dot(n, sun), line = smoothstep(1.5, .25, -f.x) * form, glow = u * u * u * form, front = max(face, 0.), rear = max(-face, 0.);
float spark = front * front * front + .6 * rear * rear * rear * rear;
col *= 1. - glow * (1. - min(spark, 1.)) * mix(.10, .16, night);
col += glow * spark * mix(.10, .12, night);
vec2 s = p - sunny.xy;
s.y *= 1.5;
float near = sunny.z * (exp(-dot(s, s) / 420.) * .5 + exp(-dot(s, s) / 3200.) * .32);
col = mix(col, warm, near * mix(.62, .5, night));
vec2 z = p - touch.xy;
col += touch.z * exp(-dot(z, z) / 2600.) * mix(.10, .16, night);
return clamp(mix(col, mix(vec3(1., .996, .985), vec3(.93, .93, 1.), night), line * mix(.22 + .78 * spark, .16 + .7 * spark, night)), 0., 1.);
}
`;
function bendTable(rise, split, thick, size = 128) {
const out = new Float32Array(size * 4);
for (let i = 0; i < size; i++) {
const u = 1 - (i + .5) / size, u4 = u ** 4, h = Math.max(1 - u4, 0) ** .25, slope = rise * u ** 3 / Math.max(1 - u4, .004) ** .75, sn = slope / Math.sqrt(1 + slope * slope), lift = thick + rise * h;
[-1, 0, 1].forEach((c, k) => { out[i * 4 + k] = lift * Math.tan(Math.asin(sn) - Math.asin(sn / (1.5 + split * c * u))); });
}
return out;
}
const GLASS_LOOK = { band: 23, thick: .78, rise: .75, split: .2, soft: 7, day: [1, .98, .953], dusk: [.055, .05, .19], calmer: 0, light: -2.2, touch: [0, 0, 0], sunny: [0, 0, 0], below: false, warm: [1, .5, .3], form: 1, thicker: 1, heavy: 0, second: 0, shade: [.12, 7, 10], most: 2 };
const GLASS_COLS = 64, GLASS_ROOM = 52;

function createPane(gl, L, unit = 0) {
const COLS = GLASS_COLS, LUMA = (c) => Math.sqrt(c[0] * c[0] * .2126 + c[1] * c[1] * .7152 + c[2] * c[2] * .0722);
const make = (f) => {
const p = gl.createProgram();
for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\nout vec4 o;\n' + f]]) {
const h = gl.createShader(t);
gl.shaderSource(h, s);
gl.compileShader(h);
gl.attachShader(p, h);
}
gl.bindAttribLocation(p, 0, 'p');
gl.linkProgram(p);
if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
const at = {};
for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const u = gl.getActiveUniform(p, i); at[u.name.replace('[0]', '')] = gl.getUniformLocation(p, u.name); }
return { p, at };
};
const soften = make(`uniform sampler2D s; uniform vec2 size, along; uniform vec4 from; uniform float lod;
const float K[5] = float[5](.2270, .1946, .1216, .0541, .0162);
void main() { vec2 at = from.xy + gl_FragCoord.xy / size * from.zw; vec3 c = textureLod(s, at, lod).rgb * K[0];
for (int i = 1; i < 5; i++) { vec2 d = along * float(i) * .5; c += (textureLod(s, at + d, lod).rgb + textureLod(s, at - d, lod).rgb) * K[i]; } o = vec4(c, 1.); }`);
const pane = make(`uniform sampler2D ring, soft, bends; uniform vec2 corner, area, sun, rims; uniform vec4 from, frame, one, two, three; uniform vec2 joins; uniform vec3 shape, day, dusk, touch, sunny, warm, round_, shade; uniform float ratio, calmer, form, second, thick; uniform vec2 tones[${COLS}];
vec3 crisp(vec2 p, float lod) { return textureLod(ring, from.xy + clamp(p / area, .001, .999) * from.zw, lod).rgb; }
vec3 calm(vec2 p) { return textureLod(soft, clamp(p / area, .001, .999), 0.).rgb; }
vec2 tone(float x) { float f = clamp((x - frame.x) / frame.z * ${COLS}. - .5, 0., ${COLS - 1}. - .001); int i = int(f); return mix(tones[i], tones[i + 1], smoothstep(0., 1., f - float(i))); }
${GLASS_LIGHT}
vec3 field(vec2 p) {
vec3 a = slab(p, one, round_.x);
share = 0.;
if (two.z > 0.) a = melt(a, slab(p, two, round_.y), joins.x);
share = 0.;
return three.z > 0. ? melt(a, slab(p, three, round_.z), joins.y) : a;
}
void main() {
vec2 p = vec2(gl_FragCoord.x - corner.x, corner.y - gl_FragCoord.y) / ratio;
vec3 f = field(p);
float cover = clamp(.5 - f.x * ratio, 0., 1.);
if (cover < 1.) {
float far = max(field(p - vec2(0., shade.y)).x + 2., 0.), under = shade.x * form * exp(-far * far / (2. * shade.z * shade.z)) * (1. - cover);
o = vec4(vec3(.07, .05, .25) * under, under);
if (cover <= 0.) return;
f = field(p);
} else o = vec4(0.);
o += vec4(glass(p, f, mix(tone(p.x), vec2(second, 1.), share)), 1.) * cover; }`);
let flat = null;
const mesh = gl.createVertexArray();
gl.bindVertexArray(mesh);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.bindVertexArray(null);
const tex = (w, h, levels = 1, repeat = false, kind = gl.RGBA8) => {
const t = gl.createTexture();
gl.activeTexture(gl.TEXTURE0 + unit);
gl.bindTexture(gl.TEXTURE_2D, t);
gl.texStorage2D(gl.TEXTURE_2D, levels, kind, w, h);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
return t;
};
const aim = (w, h, levels = 1) => { const t = tex(w, h, levels), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
const drop = (s) => { if (s) { gl.deleteTexture(s.t); gl.deleteFramebuffer(s.f); } };
const bends = tex(128, 1, 1, false, gl.RGBA16F);
gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 128, 1, gl.RGBA, gl.FLOAT, bendTable(L.rise, L.split, L.thick));
const probe = aim(COLS, 2), pack = gl.createBuffer(), bytes = new Uint8Array(COLS * 8);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
let a = null, z = null, fence = null, seen = null, wide = false;
const look = (slot, t) => { gl.activeTexture(gl.TEXTURE0 + unit + slot); gl.bindTexture(gl.TEXTURE_2D, t); };
function pass(target, along, lod, from, row) {
gl.useProgram(soften.p);
gl.bindFramebuffer(gl.FRAMEBUFFER, target.f);
row === undefined ? gl.viewport(0, 0, target.w, target.h) : gl.viewport(0, row, target.w, 1);
gl.uniform1i(soften.at.s, unit);
gl.uniform2f(soften.at.size, target.w, target.h);
gl.uniform2f(soften.at.along, ...along);
gl.uniform1f(soften.at.lod, lod);
gl.uniform4f(soften.at.from, ...from);
gl.drawArrays(gl.TRIANGLES, 0, 3);
}
return {
tex, drop, aim,
paint(image) {
const t = tex(image.width, image.height);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, image);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
return t;
},
stack(target, sheets) {
flat ||= make(`uniform sampler2D s; uniform vec4 to, from;
void main() { vec2 at = (gl_FragCoord.xy - to.xy) / to.zw; if (min(at.x, at.y) < 0. || max(at.x, at.y) > 1.) discard; o = textureLod(s, from.xy + at * from.zw, 0.); }`);
gl.bindVertexArray(mesh);
gl.useProgram(flat.p);
gl.uniform1i(flat.at.s, unit);
gl.bindFramebuffer(gl.FRAMEBUFFER, target.f);
gl.viewport(0, 0, target.w, target.h);
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
for (const { t, to = [0, 0, target.w, target.h], from = [0, 0, 1, 1] } of sheets) {
look(0, t);
gl.uniform4f(flat.at.to, ...to);
gl.uniform4f(flat.at.from, ...from);
gl.drawArrays(gl.TRIANGLES, 0, 3);
}
gl.disable(gl.BLEND);
look(0, target.t);
gl.generateMipmap(gl.TEXTURE_2D);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
},
draw(source, { from, fine, area, view, corner, ratio, blend }, frame, [one, two, three], ask) {
const [W, H] = area, w = Math.max(1, Math.round(W / 2)), h = Math.max(1, Math.round(H / 2)), u = pane.at;
gl.bindVertexArray(mesh);
gl.disable(gl.BLEND);
if (!a || a.w !== w || a.h !== h) { drop(a); drop(z); a = aim(w, h); z = aim(w, h); }
look(0, source);
pass(a, [L.soft / W, 0], Math.log2(Math.max(1, L.soft * .5 * fine)), from);
look(0, a.t);
pass(z, [0, L.soft / H], 0, [0, 0, 1, 1]);
if (ask && !fence) {
look(0, z.t);
pass(probe, [0, frame.h * .19 / H], 0, [frame.x / W, (frame.y + frame.h / 2) / H, frame.w / W, 0], 0);
wide = !!three;
if (three) pass(probe, [0, three.h * .22 / H], 0, [three.x / W, (three.y + three.h / 2) / H, three.w / W, 0], 1);
gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes.length, gl.STREAM_READ);
gl.readPixels(0, 0, COLS, 2, gl.RGBA, gl.UNSIGNED_BYTE, 0);
gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
}
look(2, bends);
look(1, z.t);
look(0, source);
gl.useProgram(pane.p);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
gl.viewport(...view);
if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
gl.uniform1i(u.ring, unit);
gl.uniform1i(u.soft, unit + 1);
gl.uniform1i(u.bends, unit + 2);
gl.uniform4f(u.from, ...from);
gl.uniform2f(u.area, W, H);
gl.uniform2f(u.corner, ...corner);
gl.uniform1f(u.ratio, ratio);
for (const [at, s] of [[u.frame, frame], [u.one, one], [u.two, two], [u.three, three]]) gl.uniform4f(at, ...(s ? [s.x, s.y, s.w, s.h] : [0, 0, 0, 0]));
gl.uniform3f(u.round_, one.r, two ? two.r : 0, three ? three.r : 0);
gl.uniform2f(u.joins, two ? two.join : 0, three ? three.join : 0);
gl.uniform3f(u.shape, L.band * L.thicker, L.band * L.thicker, 0);
gl.uniform2fv(u.tones, L.tones);
gl.uniform1f(u.second, L.second);
gl.uniform1f(u.form, L.form);
gl.uniform1f(u.thick, L.heavy);
gl.uniform1f(u.calmer, L.calmer);
gl.uniform2f(u.sun, Math.cos(L.light), Math.sin(L.light));
gl.uniform2f(u.rims, LUMA(L.day), LUMA(L.dusk));
gl.uniform3f(u.day, ...L.day);
gl.uniform3f(u.dusk, ...L.dusk);
gl.uniform3f(u.touch, ...L.touch);
gl.uniform3f(u.sunny, ...L.sunny);
gl.uniform3f(u.warm, ...L.warm);
gl.uniform3f(u.shade, L.shade[0], L.shade[1] * L.thicker, L.shade[2] * L.thicker * L.thicker);
gl.drawArrays(gl.TRIANGLES, 0, 3);
if (blend) gl.disable(gl.BLEND);
gl.bindVertexArray(null);
gl.activeTexture(gl.TEXTURE0);
},
sense() {
if (!fence) return seen;
const s = gl.clientWaitSync(fence, gl.SYNC_FLUSH_COMMANDS_BIT, 0);
if (s !== gl.ALREADY_SIGNALED && s !== gl.CONDITION_SATISFIED) return null;
gl.deleteSync(fence);
fence = null;
gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pack);
gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, bytes);
gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
seen = Array.from({ length: COLS * 2 }, (_, i) => LUMA([bytes[i * 4], bytes[i * 4 + 1], bytes[i * 4 + 2]]) / 255);
seen.deep = wide ? seen.slice(COLS).reduce((a, b) => a + b) / COLS : null;
return seen;
},
};
}

const shifted = (s, x, y) => s && { ...s, x: s.x - x, y: s.y - y };
function glassLook(look) {
return { ...GLASS_LOOK, tones: new Float32Array(GLASS_COLS * 2), ...look };
}

function createLens({ host, echo, reach = 0, look = {} }) {
const canvas = document.createElement('canvas');
canvas.className = 'lens';
canvas.setAttribute('aria-hidden', 'true');
const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true });
if (!gl) return null;
const TILE = echo.tile, ROOM = GLASS_ROOM, L = glassLook(look), pane = createPane(gl, L), TOP = gl.getParameter(gl.MAX_TEXTURE_SIZE), have = new Map();
const pictures = new Map(), paper = document.createElement('canvas');
let W = 0, H = 0, ratio = 0, fine = 1, ring = null, RING = 0, x0 = 0, y0 = 0, left = 0, top = 0, near = 0, far = 0, whole = null, film = null;
canvas.style.cssText = 'position:absolute;z-index:-1;pointer-events:none';
host.prepend(canvas);
const spare = (gap) => Math.max(0, Math.min(ROOM, Math.floor(gap)));
function at() {
const b = host.getBoundingClientRect();
x0 = b.left + left;
y0 = b.top + top;
}
function measure(area) {
const k = Math.min(devicePixelRatio || 1, L.most), w = Math.ceil(area.w), h = Math.ceil(area.h);
left = area.x;
top = area.y;
at();
const a = spare(x0), z = spare(document.documentElement.clientWidth - x0 - w), same = a === near && z === far;
near = a;
far = z;
canvas.style.left = left - near + 'px';
canvas.style.top = top - ROOM + 'px';
if (w === W && h === H && k === ratio && same) return;
const wide = w !== W || k !== ratio;
W = w; H = h; ratio = k; fine = Math.min(k, 2, TOP / W);
canvas.width = Math.round((W + near + far) * ratio);
canvas.height = Math.round((H + 2 * ROOM) * ratio);
canvas.style.width = W + near + far + 'px';
canvas.style.height = H + 2 * ROOM + 'px';
const need = TILE * (Math.ceil(Math.max(H, reach) / TILE) + 3);
if (wide || need > RING) { if (ring) gl.deleteTexture(ring); RING = need; ring = pane.tex(Math.round(W * fine), Math.round(RING * fine), 5, true); have.clear(); }
}
const slot = (i) => ((i * TILE) % RING + RING) % RING / TILE;
function tile(i) {
const c = echo.paint(i, x0 + scrollX, W, fine);
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, ring);
gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, Math.round(slot(i) * TILE * fine), gl.RGBA, gl.UNSIGNED_BYTE, c);
have.set(slot(i), i);
}
function fill(ahead = 0, live = false) {
const doc = scrollY + y0, first = Math.floor(doc / TILE), last = Math.floor((doc + H) / TILE);
let n = 0;
for (let i = first; i <= last; i++) if (have.get(slot(i)) !== i || (live && echo.live(i))) { tile(i); n++; }
if (!n && ahead) {
const i = ahead > 0 ? last + 1 : first - 1;
if (i < 0 || have.get(slot(i)) === i || echo.gather(i)) return 0;
tile(i);
n = -1;
}
if (n) gl.generateMipmap(gl.TEXTURE_2D);
return n;
}
const strip = () => [scrollY + y0, scrollY + y0 + H];
function ahead(from, to) {
const doc = scrollY + y0 - top, last = Math.floor((doc + to) / TILE);
for (let i = Math.max(0, Math.floor((doc + from) / TILE)); i <= last; i++) if (have.get(slot(i)) !== i) {
tile(i);
gl.generateMipmap(gl.TEXTURE_2D);
return true;
}
return false;
}
const picture = (image) => { if (!pictures.has(image)) pictures.set(image, pane.paint(image)); return pictures.get(image); };
function hold(images) {
for (const [image, t] of pictures) if (!images.includes(image)) { gl.deleteTexture(t); pictures.delete(image); }
for (const image of images) picture(image);
}
function under(from, clear = false) {
if (film) gl.deleteTexture(film.t);
film = null;
if (!from) return;
const s = from.getBoundingClientRect(), k = from.width / s.width, w = paper.width = Math.round(W * fine), h = paper.height = Math.round(H * fine);
paper.getContext('2d').drawImage(from, (x0 - s.left) * k, (y0 - s.top) * k, W * k, H * k, 0, 0, w, h);
film = { t: pane.paint(paper), clear };
}
return {
gl, canvas, measure, at, fill, strip, ahead, hold, under, look: L, sense: pane.sense, forget: () => have.clear(),
get film() { return film; },
draw(frame, shapes, ask, over = null) {
const { touch, sunny } = L, ground = [0, (scrollY + y0) / RING, 1, H / RING];
L.touch = [touch[0] - left, touch[1] - top, touch[2]];
L.sunny = [sunny[0] - left, sunny[1] - top, sunny[2]];
if (over || film) {
const w = Math.round(W * fine), h = Math.round(H * fine);
if (!whole || whole.w !== w || whole.h !== h) { pane.drop(whole); whole = pane.aim(w, h, 5); }
pane.stack(whole, [...(film && !film.clear ? [] : [{ t: ring, from: ground }]), ...(film ? [film] : []), ...(over || []).map((s) => ({ t: picture(s.image), to: [(s.x - x0) * fine, (s.y - y0) * fine, s.w * fine, s.h * fine], from: s.from }))]);
} else if (whole) { pane.drop(whole); whole = null; }
pane.draw(whole ? whole.t : ring, { from: whole ? [0, 0, 1, 1] : ground, fine, area: [W, H], view: [0, 0, canvas.width, canvas.height], corner: [near * ratio, canvas.height - ROOM * ratio], ratio }, shifted(frame, left, top), shapes.map((s) => shifted(s, left, top)), ask);
Object.assign(L, { touch, sunny });
},
};
}

function createFilmLens(gl, host, look, echo) {
const canvas = gl.canvas, clear = gl.getContextAttributes().alpha, ROOM = GLASS_ROOM, EDGE = 32, TILE = echo.tile, L = glassLook(look), pane = createPane(gl, L, 12);
let strip = null, whole = null, ground = null, sw = 0, sh = 0, area = { x: 0, y: 0, w: 1, h: 1 };
function spot() {
const b = host.getBoundingClientRect(), s = canvas.getBoundingClientRect(), k = canvas.width / s.width, left = area.x - EDGE, top = area.y - EDGE, W = area.w + 2 * EDGE, H = area.h + 2 * EDGE;
return { left, top, W, H, k, x: b.left + left, y: b.top + top, px: b.left - s.left + left, py: b.top - s.top + top, w: Math.round(W * k), h: Math.round(H * k) };
}
function lay(a) {
const x = a.x + scrollX, y = a.y + scrollY, first = Math.floor(y / TILE), n = Math.floor((y + a.H) / TILE) - first + 1, key = [x, first, n, a.w, a.k].join();
if (ground && ground.key === key) return ground;
if (ground) gl.deleteTexture(ground.t);
const row = Math.round(TILE * a.k);
ground = { key, t: pane.tex(a.w, n * row), high: n * row, at: (y - first * TILE) * a.k };
for (let i = 0; i < n; i++) if (first + i >= 0) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i * row, a.w, row, gl.RGBA, gl.UNSIGNED_BYTE, echo.paint(first + i, x, a.w / a.k, a.k));
return ground;
}
return {
gl, canvas, look: L, sense: pane.sense, fill: () => 0, strip: () => null, ahead: () => false,
at() {},
measure(a) { area = a; },
forget() { if (ground) ground.key = ''; },
ready() { lay(spot()); },
draw(frame, shapes, ask) {
const a = spot(), { left, top, W, H, k, w, h } = a, x = Math.round(a.px * k), y = Math.round(canvas.height - (a.py + H) * k), { touch, sunny } = L;
if (w !== sw || h !== sh) { if (strip) gl.deleteTexture(strip); pane.drop(whole); whole = null; sw = w; sh = h; strip = pane.tex(w, h, 5, false, clear ? gl.RGBA8 : gl.RGB8); }
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
gl.activeTexture(gl.TEXTURE12);
gl.bindTexture(gl.TEXTURE_2D, strip);
const x1 = Math.max(0, x), y1 = Math.max(0, y), x2 = Math.min(canvas.width, x + w), y2 = Math.min(canvas.height, y + h);
gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, x1 - x, y1 - y, x1, y1, x2 - x1, y2 - y1);
if (L.below) { const g = lay(a); pane.stack(whole ||= pane.aim(w, h, 5), [{ t: g.t, from: [0, (g.at + h) / g.high, 1, -h / g.high] }, { t: strip }]); }
else gl.generateMipmap(gl.TEXTURE_2D);
L.touch = [touch[0] - left, touch[1] - top, touch[2]];
L.sunny = [sunny[0] - left, sunny[1] - top, sunny[2]];
const pad = Math.round((ROOM - EDGE) * k);
pane.draw(L.below ? whole.t : strip, { from: [0, 1, 1, -1], fine: k, area: [W, H], view: [x - pad, y - pad, w + 2 * pad, h + 2 * pad], corner: [x, y + h], ratio: k, blend: true }, shifted(frame, left, top), shapes.map((s) => shifted(s, left, top)), ask);
Object.assign(L, { touch, sunny });
},
};
}

function createGlass(host, { words = [], plan, lazy = false, step = null } = {}) {
const plain = matchMedia('(prefers-contrast: more), (prefers-reduced-transparency: reduce), (forced-colors: active)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
const off = new AbortController(), { signal } = off, reels = new WeakMap(), KEYS = ['x', 'y', 'w', 'h'], NONE = { x: 0, y: 0, w: 0, h: 0 };
const toward = (a, b, k, near = .004) => (Math.abs(b - a) < near ? b : b + (a - b) * k);
const items = words.flatMap((kin) => [].concat(kin).map((el, n) => ({ el, kin, low: n > 0, night: 0, next: 0, a: 0, b: 0, here: false }))), goal = new Float32Array(GLASS_COLS * 2);
let echo = null, lens = null, page = null, film = null, reel = null, frame = 0, last = 0, y = scrollY, speed = 0, calmer = 0, stale = true, restless = 0, late = 0, stirred = 0, cost = 2, painted = 0, settle = 0, touch = 0, want = 0, where = [0, 0], light = -2.2, asked = 0, waiting = false, heard = false, since = 0, spot = 0, idle = 0, lost = 0;
let veil = null, kept = [], P = null, area = null, one = null, two = null, three = null, open = false, grown = 0, deep = 0, formed = 1, form = 1, onclosed = null, gone = null, sized = false, forward = true;

const shape = (r) => ({ ...r, r: Math.min(r.h / 2, r.w / 2, 34), join: 0, v: { ...NONE }, to: r });
const right = (s) => s.x + s.w;
const same = (a, b) => KEYS.every((k) => Math.abs(a[k] - b[k]) < .5);
function glide(s, dt, stiff, damp) {
for (let left = dt; left > 0; left -= .008) {
const h = Math.min(left, .008);
for (const k of KEYS) {
s.v[k] += (stiff * (s.to[k] - s[k]) - damp * s.v[k]) * h;
s[k] += s.v[k] * h;
}
}
if (!calm.matches && KEYS.some((k) => Math.abs(s.to[k] - s[k]) > .15 || Math.abs(s.v[k]) > 4)) return false;
for (const k of KEYS) { s[k] = s.to[k]; s.v[k] = 0; }
return true;
}

const hear = () => (echo ||= createEcho({ ready: change }));
function ready() {
if (page || plain.matches || signal.aborted) return;
page = createLens({ host, echo: hear(), reach: plan().reach || 0 });
if (!page) return;
page.canvas.style.visibility = 'hidden';
page.hold(kept);
page.canvas.addEventListener('webglcontextlost', () => { lost++; drop(); setTimeout(back, 1200); });
}
function begin() {
if (plain.matches || signal.aborted) return;
if (reel) {
if (!reels.has(reel.gl)) reels.set(reel.gl, createFilmLens(reel.gl, host, {}, hear()));
film = reels.get(reel.gl);
} else { film = null; ready(); }
use(film || page);
}
function use(next) {
if (next === lens) return;
if (next && lens) { next.look.tones.set(lens.look.tones); next.look.second = lens.look.second; }
if (page) page.canvas.style.visibility = next === page ? '' : 'hidden';
lens = next;
waiting = heard = false;
host.classList.toggle('glassy', !!lens);
if (lens) place(true);
}
function back() {
if (!page && !reel && !document.hidden && lost < 4) begin();
}
function finish() {
if (!three) return;
const s = three, done = onclosed;
clear();
if (done) done();
else if (s.show) s.show(1, true, { ...s.full, full: s.full });
}
function clear() {
three = onclosed = null;
grown = 0;
sized = true;
}
function drop() {
if (!page) return;
if (lens === page) { finish(); use(null); }
page.canvas.remove();
page = null;
}
function rest() {
finish();
use(null);
drop();
if (echo) echo.canvas.remove();
echo = film = null;
}
function end() {
off.abort();
for (const o of eyes) o.disconnect();
clearTimeout(idle);
cancelAnimationFrame(frame);
rest();
host.classList.remove('glassy');
for (const i of items) i.el.removeAttribute('data-night');
}

function place(still) {
if (!lens) return;
P = plan();
const b = host.getBoundingClientRect();
for (const i of items) {
const r = i.el.getBoundingClientRect();
i.here = r.width > 0 && (!i.low || P.line);
i.a = (r.left - b.left - P.full.x) / P.full.w * GLASS_COLS;
i.b = (r.right - b.left - P.full.x) / P.full.w * GLASS_COLS;
}
if (!one) { one = shape(calm.matches ? P.parts[0] : P.from || P.parts[0]); if (P.parts[1]) two = shape(P.parts[1]); }
if (three && open && three.again) { const n = three.again(); if (!same(n.full, three.full)) { Object.assign(three, n.full, { to: n.full, full: n.full, seed: n.seed, v: { ...NONE } }); } }
aim();
sized = true;
if (still !== true) stale = true;
wake();
}
function aim() {
const [a, b] = P.parts;
if (!b && !two) { one.to = a; return; }
const far = b || two.aim, before = far.x + far.w / 2 < (P.apart || a).x + (P.apart || a).w / 2, r = P.full.h / 2, cut = before ? (right(far) + (P.apart || a).x) / 2 : (right(P.apart || a) + far.x) / 2;
forward = before;
if (!two) {
const halves = [{ ...one, x: cut - r, w: right(one) - cut + r }, { ...one, w: cut + r - one.x }];
const [main, other] = before ? halves : halves.reverse(), v = one.v;
one = { ...shape(main), v: { ...v } };
two = { ...shape(other), v: { ...v } };
}
if (b) { two.aim = b; two.to = b; one.to = a; two.whole = false; return; }
const halves = [{ ...a, x: cut - r, w: right(a) - cut + r }, { ...a, w: cut + r - a.x }], [main, other] = before ? halves : halves.reverse();
one.to = main;
two.to = other;
two.whole = a;
}
function extent() {
let { x, y, w, h } = P.most || P.full, r = x + w, b = y + h;
if (three) for (const s of [three, three.to]) { x = Math.min(x, s.x); y = Math.min(y, s.y); r = Math.max(r, right(s)); b = Math.max(b, s.y + s.h); }
x = Math.floor(x); y = Math.floor(y);
area = { x, y, w: Math.ceil(r) - x, h: Math.ceil(b) - y };
lens.measure(area);
}
function change() { if (!stale) late = 1; stale = true; wake(); }

function judge(seen) {
if (three && seen.deep !== null) {
const night = deep ? (seen.deep > .6 ? 0 : 1) : (seen.deep < .46 ? 1 : 0);
if (three.el) three.el.toggleAttribute('data-night', !!night);
if (three.first && grown < .5) { three.first = false; lens.look.second = night; }
deep = night;
}
const live = items.filter((i) => i.here), together = P.full.w < 480, reach = 48 * GLASS_COLS / P.full.w, tall = live.filter((i) => Array.isArray(i.kin));
for (const i of live) {
i.sum = i.n = 0;
for (let c = Math.max(0, Math.floor(i.a)); c < Math.min(GLASS_COLS, Math.ceil(i.b)); c++) { const w = Math.min(c + 1, i.b) - Math.max(c, i.a); i.sum += seen[c] * w; i.n += w; }
}
for (const i of live) {
const of = together ? live : live.filter((o) => o.kin === i.kin), n = of.reduce((s, o) => s + o.n, 0), v = n ? of.reduce((s, o) => s + o.sum, 0) / n : 1, was = of[0].night, night = was ? (v > .56 ? 0 : 1) : (v < .43 ? 1 : 0);
i.next = night;
}
for (const i of items) {
if (i.low && !i.here) i.next = (live.find((o) => o.kin === i.kin) || i).next;
if (i.next !== i.night) { i.night = i.next; i.el.toggleAttribute('data-night', !!i.night); }
}
for (let c = 0; c < GLASS_COLS; c++) {
let best = 1e9, night = 0;
for (const i of live) { const far = Math.max(i.a - c - .5, c + .5 - i.b, 0); if (far < best) { best = far; night = i.night; } }
const s = together ? 1 : Math.min(1, Math.max(0, 1 - (best - 1) / reach)), away = Math.min(1, ...tall.map((i) => Math.max(i.a - c - .5, c + .5 - i.b, 0) / reach));
goal[c * 2] = night;
goal[c * 2 + 1] = s * s * (3 - 2 * s) + Math.max(0, 1 - away * 3);
}
}

function flow(dt) {
let busy = !glide(one, dt, 95, 16.5);
if (two) {
const still = glide(two, dt, 95, 16.5), [a, b] = forward ? [two, one] : [one, two], gap = b.x - right(a), r = P.full.h / 2, t = Math.min(1, Math.max(0, (gap / r + 1.7) / 1.4));
two.r = Math.min(two.h / 2, two.w / 2, 34);
two.join = 26 * t * t * (3 - 2 * t);
if (!still || busy) busy = true;
else if (two.whole) { one = { ...shape(two.whole) }; two = null; }
}
one.r = Math.min(one.h / 2, one.w / 2, 34);
if (three) {
const still = glide(three, dt, open ? 170 : 420, open ? 20.5 : 40), all = Math.hypot(three.to.w - three.w, three.to.h - three.h), span = Math.hypot(three.full.w - three.seed.w, three.full.h - three.seed.h) || 1;
grown = open ? 1 - Math.min(1, all / span) : Math.min(1, all / span);
three.r = Math.min(three.h / 2, three.w / 2, 27);
three.join = 24 * (1 - grown * grown);
if (three.show) three.show(grown, open, three);
if (!still) busy = true;
else if (!open) { three = null; grown = 0; sized = true; if (onclosed) onclosed(); onclosed = null; }
else if (three.join) { three.join = 0; busy = true; }
}
return busy;
}

function tick(now, below = false, at = 0) {
frame = 0;
clearTimeout(idle);
if (!lens) return false;
const dt = Math.min(100, Math.max(1, now - last)), next = scrollY, v = (next - y) / dt * 1000;
last = now;
speed = toward(speed, v, Math.exp(-dt / 60));
y = next;
let busy = flow(dt / 1000);
const other = sized || at !== spot;
spot = at;
if (sized) { extent(); sized = false; } else lens.at();
const over = veil && !film ? veil() : null, soon = stale && late, strip = lens.strip(), stir = soon ? stirred : strip && !over ? echo.heed(...strip) : 0, anew = !soon && (stale || stir > 1);
if (anew) { for (const e of [echo, page, film]) if (e) e.forget(); stale = false; }
late = 0;
lens.look.below = below;
if (!over || !over.full) {
const start = performance.now(), live = stir ? start - painted > 3 * cost : stirred;
lens.fill(Math.sign(v), live);
if (live && !anew) { painted = performance.now(); cost += (painted - start - cost) * .3; }
}
if (other || v || anew || stir || stirred) { since = now; heard = false; }
if (stir || stirred) busy = true;
stirred = stir;
const L = lens.look, fast = Math.min(1, Math.max(0, (Math.abs(speed) - 500) / 1800));
calmer = toward(calmer, fast, Math.exp(-dt / (fast > calmer ? 60 : 160)));
touch = toward(touch, want, Math.exp(-dt / (want ? 70 : 220)));
form = calm.matches ? formed : formed > form ? Math.min(formed, form + dt / 420) : Math.max(formed, form - dt / 260);
light = calm.matches ? -2.2 : -2.2 + Math.sin(next / 520) * .5 + (where[0] / Math.max(1, P.full.w) - .5) * .5 * touch;
for (let c = 0; c < GLASS_COLS * 2; c++) { const t = toward(L.tones[c], goal[c], Math.exp(-dt / 70)); if (t !== goal[c]) busy = true; L.tones[c] = t; }
if (three) { const t = toward(L.second, deep, Math.exp(-dt / 70)); if (t !== deep) busy = true; L.second = t; }
Object.assign(L, { calmer, touch: [where[0], where[1], touch], light, form, thicker: 1 + .3 * grown, heavy: grown });
if (step && step(dt, { one, two, three, lens })) busy = true;
const ask = !waiting && now - asked > 90;
lens.draw(P.full, [one, two, three], ask, over);
if (ask) asked = now;
if (ask || waiting) { const seen = lens.sense(); waiting = !seen; if (seen) { judge(seen); heard = asked >= since; } }
if (waiting && now - asked > 3000) { waiting = false; heard = true; }
if (v || anew || Math.abs(speed) > 1) settle = now;
busy = busy || stale || !!over || calmer || form !== formed || touch !== want || waiting || !heard;
if (!form && !formed && gone) { const f = gone; gone = null; f(); }
if (!film && (busy || now - settle < 240)) wake();
else if (!busy) early();
return busy;
}
function early() {
if (film) return void (idle = setTimeout(warm, 320, 0));
const t = echo.tile, tall = document.documentElement.scrollHeight, at = Math.floor((scrollY + host.getBoundingClientRect().top) / t), queue = [], span = P.opens;
for (let i = 1; i <= 16; i++) { queue.push(at + i); if (i < 4) queue.push(at - i); }
const next = () => { if (lens && span && !three && lens.ahead(span.y, span.y + span.h)) { idle = setTimeout(next, 40); return; } while (echo && queue.length) { const i = queue.shift(); if (i >= 0 && i * t < tall && echo.gather(i)) { idle = setTimeout(next, 24); return; } } };
idle = setTimeout(next, 60);
}
function warm(step) {
if (!film || lens !== film || three) return;
if (!step) ready();
else if (!page) return;
else if (step === 1) { page.measure(area); page.fill(); }
else if (step === 2) { Object.assign(page.look, { form, thicker: 1, heavy: 0, tones: page.look.tones }); page.draw(P.full, [one, two, three], false); }
else return void film.ready();
idle = setTimeout(warm, 60, step + 1);
}
function wake() {
if (film) return reel.wake();
if (frame || !lens) return;
if (!last || performance.now() - last > 100) last = performance.now() - 16;
frame = requestAnimationFrame(tick);
}

const near = (el) => { if (!one) return false; const b = host.getBoundingClientRect(), r = el.getBoundingClientRect(), all = [one, two, three].filter(Boolean); return all.some((s) => r.top < b.top + s.y + s.h && r.bottom > b.top + s.y && r.left < b.left + right(s) && r.right > b.left + s.x); };
const eye = new MutationObserver((list) => { if (!stale && page && list.some((m) => near(m.target.nodeType === 1 ? m.target : m.target.parentElement || document.body))) change(); else if (echo) echo.forget(); });
function turn() {
eye.disconnect();
for (const el of document.querySelectorAll(document.querySelector('.film .stage') ? '.page,.foot' : 'main,footer')) eye.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'open', 'hidden', 'src', 'srcset', 'aria-expanded', 'aria-pressed', 'checked', 'value'] });
change();
}
turn();
const lively = () => { if (!restless || !lens) return; const now = performance.now(); if (now > restless) { restless = 0; return change(); } change(); setTimeout(lively, 66); };
for (const t of ['transitionrun', 'animationstart']) document.addEventListener(t, (e) => {
if (!lens || host.contains(e.target) || !near(e.target)) return;
wake();
if (!/color|background|shadow/.test(e.propertyName) || e.target.offsetWidth < 40) return;
const was = restless;
restless = performance.now() + 900;
if (!was) lively();
}, { signal });
addEventListener('load', change, { capture: true, signal });
addEventListener('input', change, { capture: true, signal });
addEventListener('scroll', wake, { passive: true, signal });
addEventListener('resize', place, { signal });
addEventListener('pageshow', (e) => { if (e.persisted) change(); }, { signal });
const eyes = [eye, new ResizeObserver(place), new ResizeObserver(change)];
eyes[1].observe(host);
eyes[2].observe(document.body);
document.addEventListener('visibilitychange', back, { signal });
plain.addEventListener('change', () => { plain.matches ? rest() : begin(); }, { signal });
document.fonts.ready.then(place);
const point = (e) => { const b = host.getBoundingClientRect(); where = [e.clientX - b.left, e.clientY - b.top]; };
host.addEventListener('pointermove', (e) => { point(e); if (e.pointerType === 'mouse') want = .5; wake(); }, { passive: true, signal });
host.addEventListener('pointerdown', (e) => { point(e); want = 1; wake(); }, { passive: true, signal });
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) host.addEventListener(t, (e) => { want = t === 'pointerup' && e.pointerType === 'mouse' ? .5 : 0; wake(); }, { passive: true, signal });
if (!lazy) begin();
return {
begin, rest, end, place, wake, change, turn,
run: tick,
attach(gl, wakeFilm) { reel = { gl, wake: wakeFilm }; begin(); },
release() { reel = film = null; last = 0; if (page) page.under(null); begin(); wake(); },
hush() { reel = film = null; use(null); },
meet(gl) { if (!plain.matches && !reels.has(gl)) reels.set(gl, createFilmLens(gl, host, {}, hear())); },
hold(images) { kept = images; if (page) page.hold(images); },
veil(next) { veil = next; if (!veil && page) { page.under(null); page.hold(kept); } wake(); },
under(canvas, clear) { if (!page || lens !== page) return; if (sized) { extent(); sized = false; } page.under(canvas, clear); wake(); },
get lens() { return lens; },
get shown() { return form; },
get shapes() { return { one, two, three }; },
form(on, then) { formed = on ? 1 : 0; gone = then; if (P && P.from) { if (on && !form) one = null; else if (!on) one.to = P.from; } on ? place() : wake(); },
set(v) { form = formed = v; wake(); },
split() { if (!lens) return; P = plan(); for (const i of items) if (i.low && i.here !== !!P.line) { i.here = !!P.line; heard = false; wake(); } const [a, b] = P.parts, other = two && !two.whole && two.to; if (!same(one.to, a) || (b ? !other || !same(other, b) : other)) { aim(); wake(); } },
grow(seed, full, show, again, el) {
if (!lens) return false;
open = true;
onclosed = null;
if (!three) { three = shape(seed || full); three.first = true; }
Object.assign(three, { el, to: full, full, seed: seed || three.seed || again().seed, show, again });
sized = true;
wake();
return true;
},
clear() { clear(); wake(); },
fold(done) {
if (!lens || !three) return false;
open = false;
three.to = three.seed;
onclosed = done;
wake();
return true;
},
};
}

function createHeader(bar, menus, { slide = null, go = null, drop = null, home = '' } = {}) {
const off = new AbortController(), { signal } = off;
const root = document.documentElement, $ = (s, e = bar) => e.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)');
const low = matchMedia('(max-width: 1020px), (max-height: 500px)').matches, rtl = root.dir === 'rtl';
const brand = $('.brand'), byline = $('.byline'), nav = $('.nav'), tongue = $('.langs-bar'), menu = $('.menu'), dock = $('.dock'), box = $('.menu-box'), place = $('.place'), PAD = 22, SUN = 18;
const host = low ? dock : bar, links = [...(low ? box : nav).querySelectorAll(':scope > a')], names = links.map((a) => a.textContent.trim()), current = () => links.findIndex((a) => a.matches('[aria-current="page"],.here'));
const rect = (el) => { const b = host.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }; };
const around = (a, b) => { if (!b) return a; const x = Math.min(a.x, b.x); return { ...a, x, w: Math.max(a.x + a.w, b.x + b.w) - x }; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sky = document.createElement('span'), sun = document.createElement('i');
sky.className = 'sky';
sky.setAttribute('aria-hidden', 'true');
sky.append(sun);
host.append(sky);
let small = false, at = null, vx = 0, goal = current(), up = goal < 0 ? 0 : 1, stops = [], word = null, held = null, drag = null, lit = -1, glass = null;
if (low && goal >= 0) place.textContent = names[goal];

function plan() {
const b = host.getBoundingClientRect(), W = b.width, H = b.height, tight = low ? 46 : Math.round(H * .8), y = (H - tight) / 2, full = { x: 0, y: 0, w: W, h: H };
const start = (to) => (rtl ? { x: W - to - PAD, y, w: to + PAD, h: tight } : { x: 0, y, w: to + PAD, h: tight }), finish = (from) => (rtl ? { x: 0, y, w: from + PAD, h: tight } : { x: from - PAD, y, w: W - from + PAD, h: tight });
const near = (r) => (rtl ? r.x + r.w : r.x), first = rect(low ? $('.word') : nav), line = !!$('.nav .here[data-scene]'), lead = around(rect(brand), line && rect(byline)), tail = finish(near(first)), part = small && !drag ? tail : full;
word = low && rect(place);
stops = links.map((a, i) => {
if (!low) { const r = rect(a); return r.x + r.w / 2; }
const f = i / (links.length - 1), a0 = part.x + 34, a1 = part.x + part.w - 34;
return rtl ? a1 - (a1 - a0) * f : a0 + (a1 - a0) * f;
});
if (low) return { full, parts: [part], opens: { y: -500, h: 560 }, reach: 620 };
return { full, line, parts: small ? [tail, start(rtl ? W - lead.x : lead.x + lead.w)] : [full], apart: tail, opens: { y: 0, h: H + 440 }, reach: H + 440 };
}
function step(dt, { one, lens }) {
let busy = false;
const to = drag ? clamp(drag.x, Math.min(...stops), Math.max(...stops)) : stops[goal], floor = one.y + one.h;
if (at === null || (up === 0 && !drag)) at = to ?? one.w / 2;
if (to !== undefined) {
const [stiff, damp] = drag ? [900, 60] : [110, 19];
for (let left = dt / 1000; left > 0; left -= .008) { const h = Math.min(left, .008); vx += (stiff * (to - at) - damp * vx) * h; at += vx * h; }
if (calm.matches || (Math.abs(to - at) < .1 && Math.abs(vx) < 2)) { at = to; vx = 0; } else busy = true;
}
const want = goal >= 0 || drag ? 1 : 0;
up = calm.matches || Math.abs(want - up) < .004 ? want : up + (want - up) * (1 - Math.exp(-dt / 170));
if (up !== want) busy = true;
sky.style.transform = `translateY(${(floor - SUN - 1.2).toFixed(2)}px)`;
sun.style.transform = `translate(${(at - SUN / 2).toFixed(2)}px,${(SUN * (1 - .48 * up)).toFixed(2)}px)`;
lens.look.sunny = [at, floor, up];
if (low) { const cut = rtl ? word.x + word.w - one.x - one.w + 16 : one.x + 16 - word.x; place.style.clipPath = cut > 0 ? (rtl ? `inset(0 ${cut.toFixed(1)}px 0 0)` : `inset(0 0 0 ${cut.toFixed(1)}px)`) : ''; }
if (drag) light(choice());
return busy;
}
const nearest = (x) => stops.reduce((best, s, i) => (Math.abs(s - x) < Math.abs(stops[best] - x) ? i : best), 0);
function choice() {
const x = clamp(drag.x, Math.min(...stops), Math.max(...stops)), i = nearest(x), away = between(x) - drag.from;
return i === drag.from && Math.abs(away) > .15 ? i + Math.sign(away) : i;
}
function light(i) {
if (i === lit) return;
if (!low) links.forEach((a, n) => a.classList.toggle('near', n === i));
else say(i < 0 ? goal : i);
lit = i;
}
function say(i) {
const text = i < 0 ? home : names[i];
if (place.textContent === text) return;
place.textContent = text;
if (!calm.matches) place.animate({ opacity: [0, 1] }, 240);
}

function track(e) {
const b = host.getBoundingClientRect();
if (e.type === 'pointerdown') {
if (e.button || !e.isPrimary || (!low && Math.abs(e.clientX - b.left - at) > 30)) return;
held = { id: e.pointerId, x: e.clientX, y: e.clientY };
return;
}
if (!held || e.pointerId !== held.id) return;
if (e.type === 'pointermove') {
const dx = e.clientX - held.x, dy = e.clientY - held.y;
if (!drag && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) { drag = { x: 0, from: goal }; host.setPointerCapture(e.pointerId); glass.split(); }
if (!drag) { if (low && dy < -14 && !menu.open) { held = null; dodge(); menus.open(menu); } return; }
drag.x = e.clientX - b.left;
if (slide) slide(between(clamp(drag.x, Math.min(...stops), Math.max(...stops))));
glass.wake();
return;
}
const was = drag, i = was ? choice() : -1;
held = null;
if (!was) return;
drag = null;
setTimeout(() => light(-1), 0);
if (e.type === 'pointerup' && i !== was.from) { goal = i; if (!go || !go(i, links[i])) links[i].click(); } else if (drop) drop();
dodge();
glass.split();
glass.wake();
}
function dodge() {
const stop = (c) => { c.preventDefault(); c.stopPropagation(); };
addEventListener('click', stop, { capture: true, once: true });
setTimeout(() => removeEventListener('click', stop, { capture: true }), 80);
}
const between = (x) => { const list = rtl ? stops.map((s) => -s) : stops, v = rtl ? -x : x, n = Math.max(1, list.findIndex((s) => s >= v)); return n - 1 + clamp((v - list[n - 1]) / (list[n] - list[n - 1]), 0, 1); };
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) host.addEventListener(t, track, { signal });
for (const a of links) a.draggable = false;

const show = (panel, stage = document.querySelector('.stage')) => { let whole = false; return (k, on, s) => {
if (stage && low) stage.style.setProperty('--away', on ? Math.min(1, k * 1.6).toFixed(3) : Math.max(0, k * 2 - 1).toFixed(3));
const t = clamp(on ? (k - .25) / .5 : (k - .7) / .3, 0, 1), f = s.full;
whole = on && (whole || k >= .999);
panel.style.opacity = whole ? 1 : t;
panel.style.clipPath = whole ? '' : 'inset(' + [s.y - f.y, f.x + f.w - s.x - s.w, f.y + f.h - s.y - s.h, s.x - f.x].map((v) => Math.max(0, v + 3).toFixed(1) + 'px').join(' ') + ' round 24px)';
}; };
const parts = (d) => ({ panel: d.querySelector('.menu-box, ul'), button: $('summary', d) });
function plainly(d) {
const { panel } = parts(d), stage = document.querySelector('.stage');
if (stage) stage.style.removeProperty('--away');
d.classList.remove('going');
panel.inert = false;
panel.style.opacity = panel.style.clipPath = '';
}
const measured = (d) => () => { const { panel, button } = parts(d), s = rect($('.word', button) || button); return { seed: { x: s.x + 2, y: s.y + 2, w: s.w - 4, h: s.h - 4 }, full: rect(panel) }; };
function unfold(d) {
if (!glass.lens) return false;
const { panel } = parts(d), fresh = !d.open, now = measured(d);
d.classList.remove('going');
panel.inert = false;
d.open = true;
if (fresh) panel.style.opacity = 0;
glass.grow(now().seed, now().full, show(panel), now, panel);
return true;
}
function fold(d) {
const { panel } = parts(d);
if (!glass.fold(() => { d.open = false; plainly(d); })) return false;
d.classList.add('going');
panel.inert = true;
return true;
}
const take = (d) => glass.grow(null, rect(parts(d).panel), show(parts(d).panel), measured(d), parts(d).panel);
bar.addEventListener('unfold', (e) => { if (unfold(e.target)) e.preventDefault(); }, { signal });
bar.addEventListener('fold', (e) => { if (fold(e.target)) e.preventDefault(); }, { signal });
bar.addEventListener('drop', (e) => { glass.clear(); plainly(e.target); }, { signal });
bar.addEventListener('toggle', (e) => {
const d = e.target, outer = d.closest('.menu, .langs-bar');
if (!outer || !outer.open || outer.classList.contains('going')) return;
if (d !== outer || !glass.shapes.three) take(outer);
}, { capture: true, signal });
glass = createGlass(host, { words: [low ? [] : [brand, byline], ...nav.querySelectorAll('a'), ...bar.querySelectorAll('.menu > summary > *, .langs-bar > summary > *')].filter((e) => !e.nodeType || host.contains(e)), plan, step });
for (const d of menus.lists) if (d.open) take(d);
const tuck = () => { const b = host.getBoundingClientRect(), w = $('.word').getBoundingClientRect(); host.style.setProperty('--gap', ((rtl ? b.right - w.right : w.left - b.left) - PAD).toFixed(1) + 'px'); };
const eye = low && new ResizeObserver(tuck);
if (eye) for (const el of [host, $('.word')]) eye.observe(el);
const rolled = () => { const was = small; small = small ? scrollY > 40 : scrollY > 90; if (was !== small) { if (low) tuck(); host.classList.toggle('slim', small); glass.split(); } };
addEventListener('scroll', rolled, { passive: true, signal });
rolled();
const point = (i, text = home) => {
home = text;
goal = i;
if (low && i < 0) dock.style.removeProperty('--at');
else if (low) dock.style.setProperty('--at', (i / (links.length - 1)).toFixed(4));
if (!drag) { light(-1); if (low) say(goal); }
glass.wake();
};
return { glass, names, end() { off.abort(); if (eye) eye.disconnect(); host.classList.remove('slim'); glass.end(); sky.remove(); place.style.clipPath = ''; }, at(name) { point(links.findIndex((a) => name && a.dataset.scene === name)); glass.split(); },
aim(url) { const i = links.findIndex((a) => a.pathname === url.pathname && a.hash === url.hash); point(i, i < 0 ? place.textContent : home); },
turn(text) { point(current(), text); if (!low) place.textContent = text; glass.turn(); rolled(); },
get state() { return { at, up, goal, small, stops, drag }; } };
}

{
const bar = document.querySelector('.bar'), menus = window.altioraMenus, slim = matchMedia('(max-width: 1020px), (max-height: 500px)');
let film = null, head = null, on = null, veil = null, kept = [], home = menus.home;
const steer = {
slide(v) { if (film && film.motion.to < film.last) film.slide(v + 1); },
drop() { if (film) film.drop(); },
go(i, link) { if (!film) return false; const at = film.names.indexOf(link.dataset.scene); film.drop(); if (at < 0 || film.signal.aborted) return false; film.go(at); return true; },
};
function build() {
if (head) {
for (const d of menus.lists) menus.shut(d, true);
head.end();
}
on = null;
window.altioraHeader = head = createHeader(bar, menus, { ...steer, home });
head.glass.hold(kept);
head.glass.veil(veil);
head.glass.set(menus.lists.some((d) => d.open) ? 1 : 0);
head.glass.form(true);
if (film) film.wake();
}
function over(now, reel, x) {
if (!film) return false;
const { glass } = head, open = x > film.last - 1, next = veil ? 'veil' : reel ? reel.gl : x === film.last || film.signal.aborted ? 'page' : 'none';
if (next !== on) {
on = next;
if (next === 'none') glass.hush();
else if (reel && !veil) glass.attach(reel.gl, film.wake);
else glass.release();
}
if (!veil) return reel ? glass.run(now, open, x) : false;
if (reel) { glass.meet(reel.gl); glass.under(reel.gl.canvas, open); }
return false;
}
function meet() {
const lid = window.altioraStage, next = lid && !lid.away && !lid.signal.aborted ? lid : null;
if (next === film) return;
film = next;
on = null;
if (film) film.lay(over);
else head.glass.release();
}
window.altioraGuide = {
get home() { return home; },
aim(url) { head.aim(url); },
turn(text) { home = text; meet(); head.turn(text); },
hold(images) { head.glass.hold(kept = images); },
veil(next) {
veil = next;
head.glass.veil(next);
if (!film) return;
film.redraw();
if (next) head.glass.run(performance.now());
},
};
document.addEventListener('stage', (e) => head.at(e.detail));
slim.addEventListener('change', build);
build();
meet();
window.altioraGlass = createGlass;
document.dispatchEvent(new Event('glass'));
}
})();
