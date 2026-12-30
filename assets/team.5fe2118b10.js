(function () {
const crew = document.querySelector('.crew'), cards = Array.from(document.querySelectorAll('.member')), people = cards.filter((c) => c.id);
const MOST = 30000 - ((performance.getEntriesByType('navigation')[0] || {}).encodedBodySize || 8000), line = navigator.connection || {}, slow = line.saveData || /2g|3g/.test(line.effectiveType || ''), here = new Set(), sharp = new WeakSet();
const box = (card) => card.querySelector('.avatar'), middle = ({ boundingClientRect: b }) => Math.abs(b.left + b.width / 2 - innerWidth / 2);
let spent = 0, eye = null, busy = false, moved = 0;
function watch(margin, most) {
if (eye) eye.disconnect();
eye = new IntersectionObserver((seen) => {
for (const { target } of seen.filter((e) => e.isIntersecting).sort((a, b) => middle(a) - middle(b))) {
const size = +box(target).dataset.size || 0;
if (spent + size > most) return;
spent += size;
target.classList.add('near');
eye.unobserve(target);
}
}, { rootMargin: margin });
for (const c of cards) if (!c.classList.contains('near')) eye.observe(c);
}
const blunt = (card) => { const b = box(card), img = b.querySelector('img'); return img && img.complete && b.dataset.full && !sharp.has(b) && b.offsetWidth * devicePixelRatio >= 150; };
async function sharpen() {
if (busy) return;
busy = true;
for (let card; crew.isConnected; ) {
const wait = moved + 600 - performance.now();
if (wait > 0) {
await new Promise((r) => setTimeout(r, wait));
continue;
}
if (!(card = [...here].find(blunt))) break;
const b = box(card), large = Object.assign(new Image(), { src: b.dataset.full });
sharp.add(b);
await large.decode().then(() => { const img = b.querySelector('img'); if (img) { img.decoding = 'sync'; img.src = large.src; } }, () => {});
}
busy = false;
}
function hand() {
watch('200px', 1 / 0);
if (slow) return;
moved = performance.now();
hear(window, 'scroll', () => { moved = performance.now(); }, { passive: true });
const view = new IntersectionObserver((seen) => {
for (const e of seen) here[e.isIntersecting ? 'add' : 'delete'](e.target);
if (here.size) sharpen();
}, { threshold: .6 });
for (const c of cards) view.observe(c);
}
if (!window.IntersectionObserver) for (const c of cards) c.classList.add('near');
else if (window.altioraHand) hand();
else {
watch('0px', MOST);
hear(document, 'hand', hand, { once: true });
}
const lost = (img) => { if (img instanceof HTMLImageElement && img.closest('.avatar')) img.remove(); };
hear(document, 'error', (e) => lost(e.target), { capture: true });
for (const c of cards) { const img = c.querySelector('.avatar img'); if (img && img.complete && !img.naturalWidth && c.classList.contains('near')) lost(img); }
hear(window, 'pageshow', (e) => { if (e.persisted) location.reload(); });
if (!people.length || typeof HTMLDialogElement === 'undefined') return;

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

const root = document.documentElement, dome = crew.querySelector('.dome'), side = root.dir === 'rtl' ? -1 : 1, still = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)');
const groups = Array.from(crew.querySelectorAll('.group')).map((g) => ({ title: g.querySelector('h2'), cards: Array.from(g.querySelectorAll('.member')) }));
const sky = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), view = document.createElement('button');
let places = [], tall = 0, waiting = [];

function seats(n, r, wide, high, reach, low) {
const to = (t) => {
const s = Math.sin(t) + wide / r, c = Math.cos(t) - high / r;
return Math.min(s <= 1 ? Math.asin(s) : 9, c >= -1 ? Math.acos(c) : 9);
};
let t = n % 2 ? 0 : wide / 2 / r <= 1 ? Math.asin(wide / 2 / r) : 9;
const half = n % 2 ? [] : [t];
while (half.length < n >> 1 && t < 1.6) half.push(t = to(t));
if (t > 1.6 || r * Math.sin(t) + wide / 2 > reach || r * Math.cos(t) < low) return null;
return [...half.map((a) => -a).reverse(), ...(n % 2 ? [0] : []), ...half];
}
function spread(n, r, wide, high, reach, low, most) {
for (let k = most; k > 1; k -= .03) {
const got = seats(n, r, wide * k, high * k, reach + wide * (k - 1) / 2, low);
if (got) return got;
}
return seats(n, r, wide, high, reach, low);
}
const apart = (a, b, gap) => a[2] + gap <= b[0] || b[2] + gap <= a[0] || a[3] + gap <= b[1] || b[3] + gap <= a[1];

function plan(rows, { width, face, cell, globe, slim }) {
const low = face / 2 + (slim ? 14 : 24), reach = width / 2 - (slim ? 5 : 16), gap = slim ? 20 : 26, boxes = [], out = [], rings = [];
let lowest = globe + (slim ? 6 : 14);
for (const { title: [tw, th], cards: list } of rows) {
let left = list.map((h, i) => [h, i]), titled = false;
while (left.length) {
const high = Math.max(...left.map(([h]) => h)) + gap, start = lowest + (titled ? gap : 0) + face / 2, most = slim ? 1.02 : 1.28;
const fits = (n, r) => { for (; n > 1 && !seats(n, r, cell, high, reach, low); n--); return n; };
let n = left.length, from = start;
while (from < reach && !seats(n, from, cell, high, reach, low)) from += 4;
if (!seats(n, from, cell, high, reach, low)) {
let sum = 0, lines = 0;
while (sum < n) sum += fits(n, start + lines++ * high);
n = Math.min(fits(n, start), Math.floor(n / lines) + (n % lines && slim ? 1 : 0)) || 1;
from = start;
}
for (let r = from; ; r += 3) {
const angles = spread(n, r, cell, high, reach, low, most) || (r > from + 900 ? [0] : null);
if (!angles) continue;
const spots = angles.map((a, i) => ({ a, r, x: r * Math.sin(a), y: r * Math.cos(a), h: left[i][0], i: left[i][1] }));
const mine = spots.map(({ x, y, h }) => [x - cell / 2, y - face / 2, x + cell / 2, y - face / 2 + h]);
let head = null;
if (!titled) {
const foot = Math.min(...mine.filter((b) => b[0] < tw / 2 + 8 && b[2] > -tw / 2 - 8).map((b) => b[1])) - (slim ? 12 : 16);
head = [-tw / 2, foot - th, tw / 2, foot];
}
if (!mine.every((b) => boxes.every((o) => apart(b, o, slim ? 8 : 12))) || (head && (head[1] < globe + (slim ? 12 : 20) || !boxes.every((o) => apart(head, o, slim ? 18 : 26))))) continue;
boxes.push(...mine, ...(head ? [[...head, 9]] : []));
out.push({ spots, head });
rings.push(r);
lowest = Math.max(...mine.map((b) => b[3]), 0);
titled = true;
left = left.slice(n);
break;
}
}
}
return { out, rings, boxes, tall: Math.max(...boxes.map((b) => b[3])) };
}

function seatAll() {
const width = crew.clientWidth, slim = width <= 760, avatar = cards[0].querySelector('.avatar'), globe = crew.querySelector('.globe').offsetHeight / 2;
const rows = groups.map((g) => ({ title: [g.title.offsetWidth, g.title.offsetHeight], cards: g.cards.map((c) => c.offsetHeight) })), face = avatar.offsetWidth, cell = cards[0].offsetWidth;
const { out, rings, boxes, tall: deep } = plan(rows, { width, face, cell, globe, slim });
tall = Math.ceil(deep + (slim ? 40 : 64));
places = [];
let at = 0;
groups.forEach((g) => {
let done = 0;
while (done < g.cards.length) {
const { spots, head } = out[at++];
if (head) set(g.title, 0, head[1]);
for (const s of spots) {
const card = g.cards[done++];
set(card, side * s.x, s.y - face / 2);
places.push({ card, a: side * s.a, r: s.r });
}
}
});
dome.style.setProperty('--tall', tall + 'px');
const lines = [];
for (let r = globe + (slim ? 10 : 14), step; r < Math.hypot(width / 2, tall); r += step) {
step = Math.min(slim ? 40 : 58, (slim ? 11 : 14) + (r - globe) * .11);
if (rings.every((o) => Math.abs(o - r) > step * .45)) lines.push([r, 1.15]);
}
for (const r of rings) lines.push([r, 2]);
lanes(sky, { x: width / 2, y: 0, W: width, H: tall, rings: lines, boxes: boxes.map(([a, b, c, d, more = 0]) => [width / 2 + (side > 0 ? a : -c) - 6, b - 6, width / 2 + (side > 0 ? c : -a) + 6, d + 6 + more]) });
}
const set = (el, x, y) => { el.style.setProperty('--x', x.toFixed(1)); el.style.setProperty('--y', y.toFixed(1)); };

sky.setAttribute('class', 'lanes');
sky.setAttribute('aria-hidden', 'true');
for (const list of crew.querySelectorAll('.team')) list.classList.add('directory');
cards.forEach((card) => {
const button = document.createElement('button');
button.type = 'button';
button.setAttribute('aria-haspopup', 'dialog');
button.setAttribute('aria-labelledby', card.querySelector('h3').id);
button.className = 'profile-link';
card.append(button);
});
view.type = 'button';
view.className = 'view';
document.querySelector('.page-head .wrap').append(view);
const words = (card) => card.querySelector('.member-top').lastElementChild, part = (x) => Math.min(1, Math.max(0, x)), soft = (x) => x * x * (3 - 2 * x);
function look(orbit) {
crew.classList.toggle('orbit', orbit);
view.innerHTML = (orbit ? '<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M1 2h18M1 8h18M1 14h18"/></svg>' : '<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M1 2a9 9 0 0 0 18 0M6 2a4 4 0 0 0 8 0"/></svg>') + '<span></span>';
view.lastChild.textContent = orbit ? T('List') : T('Orbit');
if (orbit) {
dome.prepend(sky);
seatAll();
} else sky.remove();
}

function roll() {
const first = Math.min(...places.map((p) => p.r)), way = Math.min(430, crew.clientWidth * .66), rings = new Map(), face = cards[0].querySelector('.avatar').offsetWidth;
for (const p of places) rings.set(p.r, [...(rings.get(p.r) || []), p]);
for (const [r, list] of rings) {
const turn = side * way * Math.sqrt(first / r) / r, at = (a, x) => r * Math[x](a), moves = [];
let top = 1e9;
for (const { card, a } of list) {
const frames = Array.from({ length: 25 }, (_, i) => { const b = a - turn * (1 - i / 24); return `translate(${(at(b, 'sin') - at(a, 'sin')).toFixed(1)}px,${(at(b, 'cos') - at(a, 'cos')).toFixed(1)}px)`; });
moves.push(card.querySelector('.avatar').animate({ transform: frames }, { duration: 1350, easing: 'cubic-bezier(.2,.62,.28,1)', fill: 'backwards' }), words(card).animate({ opacity: [0, 1] }, { duration: 360, delay: 460, easing: 'ease-out', fill: 'backwards' }));
top = Math.min(top, at(a, 'cos') - face / 2, Math.max(0, at(a - turn, 'cos') - face / 2));
}
for (const m of moves) m.pause();
waiting.push({ top, low: Math.max(...list.map((p) => at(p.a, 'cos'))) + face, moves });
}
begin();
}
const clouded = () => window.altioraPassage && altioraPassage.moving;
function begin() { if (clouded()) requestAnimationFrame(begin); else start(); }
function start() {
if (!waiting.length || clouded()) return;
const { top } = dome.getBoundingClientRect();
waiting = waiting.filter((w) => {
if (top + w.top > innerHeight - 24) return true;
for (const m of w.moves) if (top + w.low < 0) m.cancel(); else m.play();
return false;
});
}
function rest() {
for (const w of waiting) for (const m of w.moves) m.cancel();
waiting = [];
}

function turn(orbit) {
rest();
if (still.matches) return look(orbit);
const spot = () => cards.map((c) => c.querySelector('.avatar').getBoundingClientRect()), before = spot(), old = crew.cloneNode(true), ground = crew.getBoundingClientRect();
for (const x of old.querySelectorAll('.globe,img,.profile-link')) x.remove();
for (const x of old.querySelectorAll('[id]')) x.removeAttribute('id');
old.classList.add('gone');
old.setAttribute('aria-hidden', 'true');
old.style.top = crew.offsetTop + 'px';
crew.classList.add('hush');
look(orbit);
setTimeout(() => crew.classList.remove('hush'), 420);
const after = spot(), cx = ground.left + ground.width / 2, cy = crew.getBoundingClientRect().top, polar = (b) => { const x = b.left + b.width / 2 - cx, y = b.top + b.height / 2 - cy; return [Math.atan2(x, y), Math.hypot(x, y)]; };
crew.after(old);
old.animate({ opacity: [1, 0] }, { duration: 140, easing: 'ease-out', fill: 'forwards' }).finished.then(() => old.remove(), () => old.remove());
cards.forEach((card, i) => {
const a = before[i], b = after[i];
if ((a.bottom < 0 || a.top > innerHeight) && (b.bottom < 0 || b.top > innerHeight)) return;
const [a0, r0] = polar(a), [a1, r1] = polar(b), frames = [];
for (let n = 0; n <= 32; n++) {
const k = 1 - (1 - n / 32) ** 2.6, w = a.width + (b.width - a.width) * k, t = a0 + (a1 - a0) * soft(part(k)), r = r0 + (r1 - r0) * k;
frames.push(`translate(${(cx + r * Math.sin(t) - b.left - b.width / 2).toFixed(1)}px,${(cy + r * Math.cos(t) - b.top - b.height / 2).toFixed(1)}px) scale(${(w / b.width).toFixed(4)})`);
}
card.querySelector('.avatar').animate({ transform: frames }, { duration: 760 });
words(card).animate({ opacity: [0, 1] }, { duration: 260, delay: 440, easing: 'ease-out', fill: 'backwards' });
});
for (const el of [sky, ...groups.map((g) => g.title)]) if (el.isConnected) el.animate({ opacity: [0, 1] }, { duration: 300, delay: 240, easing: 'ease-out', fill: 'backwards' });
}
view.addEventListener('click', () => {
const orbit = !crew.classList.contains('orbit');
turn(orbit);
if (here.size) sharpen();
history.replaceState({ ...history.state, list: !orbit }, '');
});

const orbit = !(history.state || {}).list;
look(orbit);
if (orbit && !still.matches && !location.hash) roll();
crew.classList.add('set');
let wide = crew.clientWidth;
hear(window, 'resize', () => { if (crew.clientWidth !== wide && crew.classList.contains('orbit')) { wide = crew.clientWidth; rest(); seatAll(); } });
hear(window, 'beforeprint', rest);
document.fonts.ready.then(() => { if (crew.classList.contains('orbit')) seatAll(); });
hear(window, 'scroll', start, { passive: true });
})();
