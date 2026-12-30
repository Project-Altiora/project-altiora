(function () {
if (window.altioraPerson || typeof HTMLDialogElement === 'undefined') return;
function lanes(svg, { x, y, W, H, rings, boxes, top = 0 }) {
const STEP = 6, REACH = 74, out = [];
svg.setAttribute('width', W);
svg.setAttribute('height', H);
for (const [r, wide, calm = 1] of rings) {
const near = calm ? boxes.filter(([a, b, c, d]) => { const dx = [a - x, c - x], dy = [b - y, d - y], least = Math.hypot(a < x && c > x ? 0 : Math.min(...dx.map(Math.abs)), b < y && d > y ? 0 : Math.min(...dy.map(Math.abs))), most = Math.hypot(Math.max(...dx.map(Math.abs)), Math.max(...dy.map(Math.abs))); return least < r && most > r; }) : [];
const n = Math.ceil(Math.PI * 2 * r / STEP), at = (i) => [x + r * Math.sin(i / n * Math.PI * 2), y + r * Math.cos(i / n * Math.PI * 2)];
const seen = (px, py) => px > -12 && px < W + 12 && py > top - 12 && py < H + 12;
const free = (px, py) => near.every(([a, b, c, d]) => px < a || px > c || py < b || py > d);
let run = [];
const cut = (open) => {
if (run.length > 12) {
const m = run.length - 1, outer = [], inner = [];
run.forEach(([px, py], i) => {
const end = Math.min(run.open ? 1e9 : i, open ? 1e9 : m - i) * STEP, w = wide / 2 * Math.sqrt(Math.min(1, (end + .5) / REACH)), k = w / r;
outer.push(`${(px + (px - x) * k).toFixed(1)} ${(py + (py - y) * k).toFixed(1)}`);
inner.push(`${(px - (px - x) * k).toFixed(1)} ${(py - (py - y) * k).toFixed(1)}`);
});
out.push(`M${outer.join('L')}L${inner.reverse().join('L')}Z`);
}
run = [];
};
for (let i = -Math.ceil(n / 2); i <= n / 2; i++) {
const [px, py] = at(i);
if (!seen(px, py)) cut(true);
else if (!free(px, py)) cut(false);
else {
if (!run.length) run.open = !seen(...at(i - 1));
run.push([px, py]);
}
}
cut(false);
}
svg.innerHTML = `<path d="${out.join('')}"/>`;
}

function rose(name) {
let seed = 7;
for (const c of name) seed = (seed * 31 + c.codePointAt(0)) % 99991;
const petals = 7 + seed % 10, twist = 2 + (seed >> 4) % 4, deep = 5 + (seed >> 7) % 3, strands = 6;
let d = '';
for (let j = 0; j < strands; j++) {
for (let i = 0; i <= 360; i++) {
const a = i / 180 * Math.PI, r = 91.5 + deep * Math.sin(petals * a + j / strands * Math.PI * 2) + (6.6 - deep) * Math.sin(petals * twist * a);
d += `${i ? 'L' : 'M'}${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
}
d += 'Z';
}
return `<svg class="rose" viewBox="-100 -100 200 200" aria-hidden="true"><path d="${d}"/><circle r="83"/><circle r="99.4"/></svg>`;
}

const LINK = 'a[href*="team/#"]', root = document.documentElement, plain = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)'), light = (navigator.connection || {}).saveData, base = document.createElement('base');
const part = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, k) => a + (b - a) * k, soft = (k) => k * k * (3 - 2 * k), grow = (a, b, k) => a * (b / a) ** k;
const clock = () => Math.max(document.timeline.currentTime || 0, performance.now() - 17), pause = (ms) => new Promise((r) => setTimeout(r, ms));
const STYLE = `.profile{--ink:#f6ecdc;--body:#e2dcea;--label:#c9c5e6;position:fixed;inset:0;width:100%;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;color:var(--ink);overflow:hidden auto;overflow-wrap:anywhere;overscroll-behavior:contain;touch-action:pan-y pinch-zoom;scrollbar-width:thin;scrollbar-color:#c9c5e6 transparent}
.profile::backdrop{background:none}
.profile.full{background:#0b0a2a}
.p-sky{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;pointer-events:none}
.p-drop{position:absolute;left:0;top:0;transform-origin:0 0}
.p-drop svg{position:absolute;overflow:visible}
.full .p-drop{visibility:hidden}
.p-sky .lanes{position:absolute;left:0;top:0;fill:#f6ecdc}
.p-ring{position:absolute;left:0;top:0}
.p-face{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none}
.p-photo{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;border-radius:50%;background:#ffd9c6;color:#1d155c;font:600 1em/1 var(--display);pointer-events:auto;cursor:pointer;user-select:none;-webkit-user-select:none}
.p-photo>*{grid-area:1/1}
.p-photo img{width:100%;height:100%;object-fit:cover;object-position:50% 40%;display:block}
.p-photo .p-large{opacity:0;transition:opacity .25s}
.p-photo .p-large.seen{opacity:1}
.rose{position:absolute;left:-12.5%;top:-12.5%;width:125%;height:125%;fill:none;stroke:#f6ecdc;stroke-width:.42}
.rose circle{stroke-width:.7}
.profile button{color:inherit;background:none;border:0;min-height:48px;cursor:pointer;font:560 17px/1.2 var(--text)}
.profile button svg{width:22px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
[dir=rtl] .profile-steps svg{scale:-1 1}
.profile-close{position:fixed;z-index:3;display:inline-flex;align-items:center;gap:.6em;top:max(14px,env(safe-area-inset-top));inset-inline-end:clamp(14px,3vw,44px);padding:0 1.25em;border:2px solid var(--ink)!important;border-radius:99px;background:#0b0a2a!important}
.profile-close:hover{background:var(--ink)!important;color:#0b0a2a!important}
.p-words{position:relative;z-index:2;display:flex;flex-direction:column;box-sizing:border-box;min-height:100%;padding:var(--deep) clamp(22px,5.5vw,110px) calc(20px + env(safe-area-inset-bottom))}
.profile-text{outline:0}
.profile h2{margin:0;font:600 clamp(40px,4.7vw,84px)/1 var(--display);letter-spacing:-.012em;text-wrap:balance}
.profile .works,.profile .member-acts{margin:12px 0 0;padding:0;list-style:none;color:var(--label);font:500 17px/1.45 var(--text)}
.profile .statement{margin:22px 0 0;color:#ffc49c;font:600 clamp(23px,2.1vw,38px)/1.22 var(--display)}
.profile p:not(.statement){margin:18px 0 0;max-width:38em;color:var(--body);white-space:pre-line}
.profile .member-links{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:14px}
.profile .member-links a{color:var(--ink)}
.profile .member-actions{display:flex;flex-wrap:wrap;gap:8px 12px;margin-top:18px}
.profile .member-actions .btn{padding-inline:1.2em;border:2px solid var(--ink);border-radius:99px}
.profile .review{margin-top:14px}
.profile-steps{display:flex;justify-content:space-between;gap:12px;margin-top:auto;padding-top:26px}
.profile-steps::before{content:none}
.profile .profile-steps button{display:inline-flex;align-items:center;gap:.55em;max-width:50%;padding:0;text-align:start}
.profile .profile-steps button:hover .p-name{text-decoration:underline;text-underline-offset:.2em}
.p-name{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
[dir=rtl] .profile-text :is(h2,p,li){text-align:right;unicode-bidi:plaintext}
.profile-close svg{width:14px!important;height:14px!important}
.profile :focus-visible{outline:3px solid #ffc49c;outline-offset:3px}
@media (min-width:761px) and (min-aspect-ratio:21/20){
.p-sky{position:fixed}
.p-photo{touch-action:none}
.p-words{margin-inline-start:50%;justify-content:center;padding:92px clamp(44px,5.5vw,110px) 40px 0}
[dir=rtl] .p-words{padding:92px 0 40px clamp(44px,5.5vw,110px)}
.profile-steps{margin-top:clamp(30px,6vh,70px);padding-top:14px;border-top:1.5px solid rgb(246 236 220/.4)}
}
@media (forced-colors:active){.profile.full{background:Canvas}.profile-close{border-color:ButtonText!important}}
`;

const rest = (v) => ({ p0: v, p1: v, v0: 0, t0: 0, D: 0 });
const along = (l, now) => { if (!l.D) return l.p1; const u = part((now - l.t0) / l.D), w = 1 - u; return w * w * (1 + 2 * u) * l.p0 + u * w * w * l.D * l.v0 + u * u * (3 - 2 * u) * l.p1; };
const pace = (l, now) => (along(l, now + 1) - along(l, now - 1)) / 2;
const move = (l, to, ms, v) => { const now = clock(), p0 = along(l, now), v0 = v === undefined ? pace(l, now) : v; Object.assign(l, { t0: now, D: ms, p0, v0, p1: to }); };

let dialog, drop, lines, ring, shell, box, steps, shut, folk = [], start = 0, here = 0, E = rest(0), P = rest(0), W = 0, H = 0, wide = false, side = 1, D = 0, middle, far = 0, faces = new Map(), runs = [], turn = 0, page_ = 0, origin = null, team = null, homes = new Map(), closing = false, drag = null, typed = false, free = 0;

const face = (el) => el && (el.querySelector('.avatar') || el.querySelector('img,b') || el);
const id = (link) => decodeURIComponent(link.hash.slice(1));
function gather(el) {
const card = el.closest('.member'), all = card ? [...document.querySelectorAll('.member[id]')] : [...(el.closest('.faces,.people') || el.parentNode).querySelectorAll(LINK)];
return all.map((x) => {
const at = face(x), img = at.matches('img') ? at : at.querySelector('img'), name = (card ? x.querySelector('h3') : x.lastElementChild || x).textContent.trim();
return { id: card ? x.id : id(x), el: x, name, small: img && (img.currentSrc || img.src), large: at.dataset.full ? new URL(at.dataset.full, document.baseURI).href : img && img.srcset ? new URL(img.srcset.split(',').pop().trim().split(' ')[0], document.baseURI).href : img && img.src };
});
}
const mod = (k) => folk[((k % folk.length) + folk.length) % folk.length];

function doc() {
if (document.querySelector('.crew')) return Promise.resolve({ page: document, base: document.baseURI });
const link = document.querySelector(LINK), url = new URL(link ? link.href : location.href);
url.hash = '';
if (team && team.url === url.href && performance.now() - team.at < 30000) return team.wait;
const wait = fetch(url, { headers: { Accept: 'text/html' } }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); }).then((text) => ({ page: new DOMParser().parseFromString(text, 'text/html'), base: url.href }));
team = { url: url.href, at: performance.now(), wait };
wait.catch(() => { team = null; });
return wait;
}
const title = (person) => Object.assign(document.createElement('h2'), { id: 'profile.title', dir: 'auto', textContent: person.name });
function words(person, { page, base }) {
const card = page.getElementById(person.id), out = [title(person)];
if (!card) return out;
for (const s of ['.works', '.statement', 'p[dir]:not(.statement)', '.member-acts', '.member-links', '.review', '.member-actions']) for (const el of card.querySelectorAll(s)) {
const copy = document.importNode(el, true);
for (const x of copy.querySelectorAll('[id]')) { x.removeAttribute('id'); x.removeAttribute('aria-labelledby'); }
for (const x of copy.querySelectorAll('[href]')) x.setAttribute('href', new URL(x.getAttribute('href'), base).href);
out.push(copy);
}
return out;
}

function measure() {
W = dialog.offsetWidth;
H = dialog.offsetHeight;
side = root.dir === 'rtl' ? -1 : 1;
wide = W > 760 && W * 20 >= H * 21;
D = wide ? Math.min(.42 * H, .27 * W, 460) : Math.min(.6 * W, .3 * H, 380);
middle = wide ? { x: side > 0 ? .28 * W : .72 * W, y: H / 2 } : { x: W / 2, y: D * .625 + 52 };
dialog.style.setProperty('--deep', middle.y + D * .625 + 18 + 'px');
}
function seat(t) {
const s = Math.abs(t), d = D * (1 - .56 * soft(Math.min(1, s)));
if (wide) {
const a = .15 * H, r = (a * a + H * H / 4) / 2 / a, w = Math.asin(Math.min(1, H / 2 / r)) * t;
return { x: middle.x - side * r * (1 - Math.cos(w)), y: middle.y + r * Math.sin(w), d };
}
const a = .13 * W, r = (a * a + W * W / 4) / 2 / a, w = Math.asin(Math.min(1, W / 2 / r)) * t;
return { x: middle.x + side * r * Math.sin(w), y: middle.y - r * (1 - Math.cos(w)), d };
}
function home(k) {
const got = homes.get(k);
if (got) return got;
const { x, y, d } = seat(k === start ? .001 : (k - start) * 2.1);
return { x, y, d, away: true };
}
function place(k, now) {
const e = along(E, now), s = seat(k - along(P, now));
if (e >= 1) return s;
const f = home(k), bend = f.away ? 0 : e * (1 - e) * 1.1;
const over = wide ? { x: s.x, y: f.y } : { x: f.x, y: s.y };
return { x: mix(mix(f.x, s.x, e), over.x, bend * .5), y: mix(mix(f.y, s.y, e), over.y, bend * .5), d: grow(f.d, s.d, Math.max(-.1, e)) };
}
const css = ({ x, y, d }) => `translate3d(${(x - d / 2).toFixed(2)}px,${(y - d / 2).toFixed(2)}px,0) scale(${(d / D).toFixed(5)})`;
function shown(k, now) {
const t = Math.abs(k - along(P, now)), e = along(E, now);
return { opacity: part(1 - t * 1.7) * part((e - .3) / .5), turn: (k - along(P, now)) * 70 - (1 - part(e)) * 90 };
}
function flood(now) {
const e = part(along(E, now)), from = homes.get(start) || { x: W / 2, y: H / 2, d: 40 }, r = grow(from.d / 2, far, part(e / .72));
return `translate3d(${from.x.toFixed(1)}px,${from.y.toFixed(1)}px,0) scale(${(r / drop.r).toFixed(5)})`;
}

function make(k) {
const person = mod(k), el = document.createElement('div'), photo = document.createElement('div'), letter = document.createElement('span');
el.className = 'p-face';
photo.className = 'p-photo';
if (person.el.isConnected) photo.style.background = getComputedStyle(face(person.el)).backgroundColor;
letter.textContent = person.name.slice(0, 1);
photo.append(letter);
if (person.small) {
const small = Object.assign(new Image(), { alt: '', decoding: 'sync', draggable: false, src: person.small });
small.onerror = () => small.remove();
photo.append(small);
}
size(el);
photo.addEventListener('click', () => { const to = Math.sign(k - P.p1); if (to) step(to); });
el.append(photo);
ring.append(el);
faces.set(k, el);
if (k === P.p1) sharpen(k);
}
function bloom(k) {
const el = faces.get(k);
if (!el || el.querySelector('.rose')) return;
el.insertAdjacentHTML('afterbegin', rose(mod(k).id));
Object.assign(el.firstChild.style, { opacity: 0 });
}
function size(el) {
el.style.width = el.style.height = D + 'px';
el.style.fontSize = D * .42 + 'px';
}
function sharpen(k) {
const el = faces.get(k), { large } = mod(k), photo = el && el.lastChild;
if (!photo || !large || photo.querySelector('.p-large')) return;
const sharp = Object.assign(new Image(), { alt: '', draggable: false, className: 'p-large', src: large });
photo.append(sharp);
sharp.decode().then(() => sharp.classList.add('seen'), () => sharp.remove());
}
function run() {
const now = clock(), ends = Math.max(E.D ? E.t0 + E.D : now, P.D ? P.t0 + P.D : now), ms = ends - now, mine = ++turn, old = runs, times = [], low = Math.min(along(P, now), P.p1), high = Math.max(along(P, now), P.p1);
const keep = folk.length > 1 ? [Math.floor(low) - 1, Math.ceil(high) + 1] : [start, start];
for (const [k, el] of faces) if (k < keep[0] || k > keep[1]) { el.remove(); faces.delete(k); }
for (let k = keep[0]; k <= keep[1]; k++) {
if (!faces.has(k)) make(k);
if (k >= low - .6 && k <= high + .6) bloom(k);
}
const n = Math.max(1, Math.ceil(ms / 16.7));
for (let i = 0; i <= n; i++) times.push(now + ms * i / n);
const last = times[n], play = (el, frames) => { const a = el.animate(frames, { duration: Math.max(1, ms), fill: 'both' }); a.startTime = now; return a; };
runs = [];
for (const [k, el] of faces) {
const flower = el.querySelector('.rose'), end = shown(k, last);
el.style.zIndex = k === Math.round(P.p1) ? 2 : 1;
el.style.transform = css(place(k, last));
if (ms > 0) runs.push(play(el, { transform: times.map((t) => css(place(k, t))) }));
if (!flower) continue;
flower.style.opacity = end.opacity;
flower.style.transform = `rotate(${end.turn.toFixed(2)}deg)`;
if (ms > 0) runs.push(play(flower, { opacity: times.map((t) => shown(k, t).opacity.toFixed(3)), transform: times.map((t) => `rotate(${shown(k, t).turn.toFixed(2)}deg)`) }));
}
if (E.D && !dialog.classList.contains('full')) {
drop.style.transform = flood(last);
lines.style.opacity = part(along(E, last) * 2 - 1);
runs.push(play(drop, { transform: times.map(flood) }), play(lines, { opacity: times.map((t) => part(along(E, t) * 2 - 1).toFixed(3)) }));
}
for (const a of old) a.cancel();
return pause(Math.max(0, ms) + 10).then(() => mine === turn);
}
function draw() {
const a = wide ? .15 * H : .13 * W, half = wide ? H / 2 : W / 2, r = (a * a + half * half) / 2 / a, x = wide ? middle.x - side * r : middle.x, y = wide ? middle.y : middle.y - r, gap = wide ? 46 : 34, rings = [];
for (let i = -9; i <= 14; i++) rings.push([r + i * gap, i ? 1.15 : 2, 1]);
const calm = [[middle.x - D * .64, middle.y - D * .64, middle.x + D * .64, middle.y + D * .64]], b = box.getBoundingClientRect(), s = steps.getBoundingClientRect();
if (wide) calm.push([b.left - 60, b.top - 60, b.right + 30, s.bottom + 30]);
else calm.push([-40, middle.y + D * .625 + 4, W + 40, H + 900]);
lanes(lines, { x, y, W, H, rings, boxes: calm, top: 0 });
}
function clear() {
const now = clock(), edge = wide ? W / 2 - 14 : middle.y + D * .625 + 4;
for (let t = 160; t < 700; t += 20) {
const { x, y, d } = place(start, now + t), r = d / 2 * (1 + .25 * shown(start, now + t).opacity);
if (wide ? (side > 0 ? x + r < edge : x - r > W - edge) : y + r < edge) return t;
}
return 420;
}
function spread() {
const at = homes.get(start) || { x: W / 2, y: H / 2, d: 40 }, down = -ring.getBoundingClientRect().top;
far = Math.hypot(Math.max(at.x, W - at.x), Math.max(at.y - down, H + down - at.y)) * 1.05 + 4;
drop.r = Math.min(far, 420);
const c = (r, w) => `<circle r="${(drop.r * r).toFixed(1)}" fill="none" stroke="#0b0a2a" stroke-width="${(drop.r * w).toFixed(2)}"/>`;
drop.innerHTML = `<svg width="1" height="1"><circle r="${drop.r}" fill="#0b0a2a"/>${c(1.035, .012)}${c(1.085, .008)}${c(1.15, .004)}</svg>`;
}
function anchor() {
homes.clear();
const { top, left } = ring.getBoundingClientRect();
for (const k of folk.length > 1 ? [start - 1, start, start + 1] : [start]) {
const el = face(k === start && origin ? origin : mod(k).el), b = el && el.isConnected && el.getBoundingClientRect();
if (!b || !b.width || b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > W) continue;
if (folk.length === 2 && k === start + 1) continue;
homes.set(k, { x: b.left - left + b.width / 2, y: b.top - top + b.height / 2, d: b.width, el });
}
}
const hide = (on) => { for (const { el } of homes.values()) el.style.visibility = on ? 'hidden' : ''; };

function build() {
if (dialog) return;
dialog = document.createElement('dialog');
dialog.className = 'profile';
dialog.dataset.stay = '';
dialog.setAttribute('aria-labelledby', 'profile.title');
dialog.innerHTML = `<style>${STYLE}</style><div class="p-sky" aria-hidden="true"><div class="p-drop"></div><svg class="lanes"></svg><div class="p-ring" data-over></div></div><div class="p-words"><div class="profile-text" aria-live="polite"></div></div>`;
[drop, lines, ring] = dialog.querySelector('.p-sky').children;
shell = dialog.lastChild;
box = shell.firstChild;
steps = document.createElement('div');
document.body.append(dialog);
dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
dialog.addEventListener('close', () => { if (folk.length && !dialog.open) end(); });
dialog.addEventListener('keydown', (e) => {
const to = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
if (to && !e.target.closest('input,textarea') && folk.length > 1) { e.preventDefault(); step(to * side); }
});
for (const t of ['wheel', 'touchmove']) dialog.addEventListener(t, (e) => { if (e.cancelable && !e.ctrlKey && !(e.touches && e.touches.length > 1) && (!dialog.classList.contains('full') || (drag && drag.moved) || dialog.scrollHeight - dialog.clientHeight < 2)) e.preventDefault(); }, { passive: false });
dialog.addEventListener('pointerdown', (e) => {
const photo = e.target.closest('.p-photo');
if (!e.isPrimary || e.button || closing || folk.length < 2 || e.target.closest('button,a,input,textarea') || (e.pointerType === 'mouse' && !photo) || (window.visualViewport && visualViewport.scale > 1.05)) return;
drag = { x: e.clientX, y: e.clientY, id: e.pointerId, tall: wide && !!photo, moved: false, last: [] };
});
dialog.addEventListener('pointermove', pull);
for (const t of ['pointerup', 'pointercancel']) dialog.addEventListener(t, let_);
}
const reach = (e) => (drag.tall ? -(e.clientY - drag.y) / (H * .46) : -side * (e.clientX - drag.x) / (W * (wide ? .3 : .5)));
function pull(e) {
if (!drag || e.pointerId !== drag.id) return;
if (!drag.moved) {
const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
if (drag.tall ? dy < 6 : dx < 6 || dx < dy * 1.2) return;
Object.assign(drag, { moved: true, x: e.clientX, y: e.clientY, p: along(P, clock()), from: P.p1 });
dialog.setPointerCapture(drag.id);
}
const to = reach(e);
drag.last.push([e.timeStamp, to]);
if (drag.last.length > 6) drag.last.shift();
P = rest(drag.p + Math.max(-1.2, Math.min(1.2, to)));
run();
}
function let_(e) {
if (!drag || e.pointerId !== drag.id) return;
const { moved, last, from } = drag;
drag = null;
if (!moved) return;
const [a, b] = [last[0], last[last.length - 1]], v = b[0] - a[0] > 4 && e.timeStamp - b[0] < 90 ? (b[1] - a[1]) / (b[0] - a[0]) : 0, now = P.p1, way = Math.abs(v) > .0003 ? Math.sign(v) : Math.sign(now - from);
const to = Math.max(from - 1, Math.min(from + 1, way > 0 ? Math.floor(now + .001) + 1 : way < 0 ? Math.ceil(now - .001) - 1 : from));
go(to, Math.max(-.0045, Math.min(.0045, v)));
}

function fit(got) {
if (shut) return;
const parts = got.page.getElementById('profile.parts').content.cloneNode(true);
shut = parts.querySelector('.profile-close');
steps = parts.querySelector('.profile-steps');
shell.before(shut);
shell.append(steps);
shut.addEventListener('click', () => close());
steps.querySelector('.profile-prev').addEventListener('click', () => step(-1));
steps.querySelector('.profile-next').addEventListener('click', () => step(1));
if (got.page !== document) for (const t of got.page.querySelectorAll('script[src]')) if (/\/(member|contact)\./.test(t.getAttribute('src'))) document.body.append(Object.assign(document.createElement('script'), { src: new URL(t.getAttribute('src'), got.base).href }));
shut.focus({ preventScroll: true, focusVisible: typed });
if (E.D) shut.animate({ opacity: [0, 1] }, { duration: 180, delay: 90, easing: 'ease-out', fill: 'backwards' });
}
async function fill(first) {
const person = mod(P.p1), k = P.p1, wait = first || plain.matches ? 0 : 120, mine = ++page_, slow = setTimeout(() => { if (mine === page_ && first) say([title(person)]); }, 600);
here = k;
if (wait && box.firstChild) box.animate({ opacity: [getComputedStyle(box).opacity, 0] }, { duration: wait, fill: 'forwards', easing: 'ease-out' });
let got;
try { [got] = await Promise.all([doc(), pause(wait)]); } catch (e) {
if (mine === page_ && dialog.open && !document.querySelector('.crew')) location.replace(person.el.href);
return;
} finally { clearTimeout(slow); }
if (mine !== page_ || !dialog.open) return;
fit(got);
steps.hidden = folk.length < 2;
if (folk.length > 1) for (const [name, to] of [['prev', -1], ['next', 1]]) steps.querySelector(`.profile-${name} .p-name`).textContent = mod(k + to).name;
say(words(person, got));
}
function say(parts) {
const late = !plain.matches && clock() > free;
box.replaceChildren(...parts);
if (!closing) dialog.scrollTop = 0;
for (const a of box.getAnimations()) a.cancel();
if (late) box.animate({ opacity: [0, 1] }, { duration: 200, easing: 'ease-out' });
draw();
}

function open(el, how = {}) {
build();
const quick = plain.matches || how.quick, card = el.closest('.member'), who = card ? card.id || card.dataset.person : id(el);
if (dialog.open && !closing) {
const at = folk.findIndex((p) => p.id === who);
if (at >= 0 && mod(P.p1).id !== who) go(P.p1 + (at - ((P.p1 % folk.length) + folk.length) % folk.length));
return at >= 0;
}
if (!closing || mod(P.p1).id !== who) {
if (closing) end();
folk = gather(el);
start = folk.findIndex((p) => p.id === who);
if (start < 0) { folk = []; return false; }
origin = card || el;
box.replaceChildren();
steps.hidden = true;
E = rest(0);
P = rest(start);
dialog.classList.remove('full');
dialog.showModal();
dialog.scrollTop = 0;
measure();
anchor();
spread();
}
closing = false;
for (const el of [shell, shut]) if (el) for (const a of el.getAnimations()) a.cancel();
if (how.push && how.push.pathname !== location.pathname) {
base.href = location.href.split('#')[0];
document.head.prepend(base);
}
if (how.push) history.pushState({ ...history.state, person: who, over: performance.timeOrigin }, '', how.push);
if (quick) {
E = rest(1);
free = Infinity;
run();
full();
fill(true);
return true;
}
hide(true);
const now = clock();
move(E, 1, 720 * Math.max(.5, 1 - along(E, now)), Math.max(pace(E, now), .0019));
run().then((ours) => { if (ours && E.p1 === 1) full(); });
const delay = clear();
free = now + delay;
shell.animate({ opacity: [0, 1] }, { duration: 200, delay, easing: 'ease-out', fill: 'backwards' });
if (shut) shut.animate({ opacity: [0, 1] }, { duration: 180, delay: 90, easing: 'ease-out', fill: 'backwards' });
fill(true);
return true;
}
function full() {
dialog.classList.add('full');
hide(false);
for (const k of faces.keys()) {
bloom(k);
if (!light) sharpen(k);
}
}
function go(to, v) {
if (closing) return;
move(P, to, plain.matches ? 0 : v === undefined ? 640 : 520, v);
run().then((ours) => { if (ours && !closing && E.p1 === 1) full(); });
sharpen(to);
if (to === here) return;
const url = new URL(location.href);
url.hash = mod(to).id;
history.replaceState({ ...history.state, person: mod(to).id }, '', url);
fill();
}
const step = (to) => { if (folk.length > 1) go(Math.round(P.p1) + to); };

function end() {
const back = origin;
hide(false);
for (const a of runs) a.cancel();
for (const f of faces.values()) f.remove();
faces.clear();
homes.clear();
runs = [];
folk = [];
page_++;
turn++;
closing = false;
drag = null;
box.replaceChildren();
dialog.classList.remove('full');
if (dialog.open) dialog.close();
if (back && back.isConnected) (back.querySelector('.profile-link') || back).focus({ preventScroll: true, focusVisible: typed });
}
function close(how = {}) {
if (!dialog || !dialog.open || closing) return;
closing = true;
if (!how.back) {
const { person, over, ...state } = history.state || {};
if (over === performance.timeOrigin) history.back();
else history.replaceState(state, '', location.pathname + location.search);
}
const now = Math.round(P.p1);
if (mod(now).id !== mod(start).id) origin = mod(now).el;
start = now;
if (plain.matches || how.quick) return end();
const at = face(origin), b = at && at.isConnected && at.getBoundingClientRect();
if (b && (b.top < 90 || b.bottom > innerHeight - 90)) at.scrollIntoView({ block: 'center', behavior: 'instant' });
anchor();
spread();
drop.style.transform = flood(clock());
if (!homes.has(start)) {
const a = dialog.animate({ opacity: [1, 0] }, { duration: 220, easing: 'ease-out', fill: 'forwards' });
return a.finished.then(() => { end(); a.cancel(); }, () => {});
}
dialog.classList.remove('full');
hide(true);
for (const el of [shell, shut]) if (el) el.animate({ opacity: [getComputedStyle(el).opacity, 0] }, { duration: 130, easing: 'ease-out', fill: 'forwards' });
move(E, 0, 620 * Math.max(.4, along(E, clock())), Math.min(pace(E, clock()), -.0011));
run().then((ours) => { if (ours && closing) end(); });
}

const takes = (a) => !!a && a.matches(LINK) && !a.target && !!a.closest('.faces,.people') && a.origin === location.origin;
function look(quick) {
const crew = document.querySelector('.crew'), who = (history.state || {}).person || (crew ? decodeURIComponent(location.hash.slice(1)) : '');
const el = who && (crew ? document.querySelector(`.member[id="${CSS.escape(who)}"]`) : [...document.querySelectorAll(LINK)].find((a) => id(a) === who && takes(a)));
if (el) open(el, { quick });
else if (dialog && dialog.open) close({ back: true, quick });
}
document.addEventListener('click', (e) => {
if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
const el = e.target.closest('.profile-link,' + LINK), card = el && el.closest('.member');
if (!card && !takes(el)) return;
e.preventDefault();
typed = e.detail === 0;
const url = new URL(card ? location.href : el.href);
if (card) url.hash = card.id || card.dataset.person;
open(el, { push: url });
}, true);
const soon = (e) => {
const el = e.target.closest && e.target.closest('.profile-link,' + LINK), card = el && el.closest('.member');
if (!card && !takes(el)) return;
if (!card) doc().catch(() => {});
if (light && e.type !== 'pointerdown') return;
const { large } = gather(el).find((p) => p.el === (card || el)) || {};
if (large && !soon.warm.has(large)) {
const picture = Object.assign(new Image(), { src: large });
soon.warm.set(large, picture);
picture.decode().catch(() => {});
}
};
soon.warm = new Map();
for (const t of ['pointerover', 'pointerdown', 'focusin']) document.addEventListener(t, soon, { passive: true });
addEventListener('keydown', () => { typed = true; }, true);
addEventListener('popstate', (e) => {
if (base.isConnected && new URL(base.href).pathname === location.pathname) base.remove();
look(e.hasUAVisualTransition);
});
addEventListener('hashchange', () => { if (document.querySelector('.crew')) look(); });
addEventListener('resize', () => {
if (!dialog || !dialog.open || closing || (W === dialog.offsetWidth && H === dialog.offsetHeight)) return;
measure();
for (const el of faces.values()) size(el);
E = rest(1);
P = rest(Math.round(P.p1));
run();
full();
draw();
});
document.addEventListener('leave', () => { base.remove(); if (dialog && dialog.open) { origin = null; end(); } });
document.addEventListener('page', () => look(true));
window.altioraPerson = { look, takes, get state() { return { open: !!dialog && dialog.open, closing, e: E.p1, p: P.p1 }; } };
look(true);
})();
