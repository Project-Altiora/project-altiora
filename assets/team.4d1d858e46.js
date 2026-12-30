(function () {
const crew = document.querySelector('.crew'), cards = Array.from(document.querySelectorAll('.member')), people = cards.filter((c) => c.id);
if ('IntersectionObserver' in window) {
const near = new IntersectionObserver((seen) => {
for (const e of seen) if (e.isIntersecting) {
e.target.classList.add('near');
near.unobserve(e.target);
}
}, { rootMargin: '200px' });
cards.forEach((c) => near.observe(c));
} else cards.forEach((c) => c.classList.add('near'));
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
if (run.length > 5) {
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

const root = document.documentElement, dome = crew.querySelector('.dome'), side = root.dir === 'rtl' ? -1 : 1;
const groups = Array.from(crew.querySelectorAll('.group')).map((g) => ({ title: g.querySelector('h2'), cards: Array.from(g.querySelectorAll('.member')) }));
const sky = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), view = document.createElement('button');
let places = [], tall = 0;

function seats(n, r, wide, high, reach, low) {
const to = (t) => {
const s = Math.sin(t) + wide / r, c = Math.cos(t) - high / r;
return Math.min(s <= 1 ? Math.asin(s) : 9, c >= -1 ? Math.acos(c) : 9);
};
let t = n % 2 ? 0 : wide / 2 / r <= 1 ? Math.asin(wide / 2 / r) : 9;
const half = n % 2 ? [] : [t];
while (half.length < n >> 1) half.push(t = to(t));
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
boxes.push(...mine, ...(head ? [head] : []));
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
const step = slim ? 27 : 34, lines = [];
for (let r = globe + (slim ? 11 : 15); r < Math.hypot(width / 2, tall); r += step) if (rings.every((o) => Math.abs(o - r) > step * .42)) lines.push([r, 1.15]);
for (const r of rings) lines.push([r, 2]);
lanes(sky, { x: width / 2, y: 0, W: width, H: tall, rings: lines, boxes: boxes.map(([a, b, c, d]) => [width / 2 + a - 6, b - 6, width / 2 + c + 6, d + 6]) });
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
function look(orbit) {
crew.classList.toggle('orbit', orbit);
view.innerHTML = (orbit ? '<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M1 2h18M1 8h18M1 14h18"/></svg>' : '<svg viewBox="0 0 20 16" aria-hidden="true"><path d="M1 2a9 9 0 0 0 18 0M6 2a4 4 0 0 0 8 0"/></svg>') + '<span></span>';
view.lastChild.textContent = orbit ? T('List') : T('Orbit');
if (orbit) {
dome.prepend(sky);
seatAll();
} else sky.remove();
}
view.addEventListener('click', () => look(!crew.classList.contains('orbit')));
look(true);
crew.classList.add('set');
let wide = crew.clientWidth;
hear(window, 'resize', () => { if (crew.clientWidth !== wide && crew.classList.contains('orbit')) { wide = crew.clientWidth; seatAll(); } });
document.fonts.ready.then(() => { if (crew.classList.contains('orbit')) seatAll(); });
})();
