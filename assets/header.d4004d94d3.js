(()=>{'use strict';
function createMenus(bar) {
const lists = [...bar.querySelectorAll('.menu,.langs-bar')], shown = (d) => d.open && !d.classList.contains('going');
const ask = (d, what) => d.dispatchEvent(new CustomEvent(what, { bubbles: true, cancelable: true }));
function open(d) {
if (shown(d)) return;
for (const o of lists) if (o !== d) shut(o, true);
if (ask(d, 'unfold')) d.open = true;
}
function shut(d, now) {
if (!d.open) return;
if (now) ask(d, 'drop');
if (now || (shown(d) && ask(d, 'fold'))) d.open = false;
}
for (const d of lists) {
const button = d.querySelector('summary');
button.addEventListener('click', (e) => { e.preventDefault(); shown(d) ? shut(d) : open(d); });
d.addEventListener('click', (e) => { if (e.target.closest('a')) shut(d); });
d.addEventListener('focusout', (e) => { if (e.relatedTarget && !d.contains(e.relatedTarget)) shut(d); });
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !shown(d)) return; shut(d); button.focus(); });
document.addEventListener('click', (e) => { if (!d.contains(e.target)) shut(d); });
addEventListener('pageshow', (e) => { if (e.persisted) shut(d, true); });
}
return { open, shut, lists };
}

{
const bar = document.querySelector('.bar'), here = document.currentScript.src, calm = matchMedia('(prefers-reduced-motion:reduce),(forced-colors:active)');
const signs = ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'], menus = window.altioraMenus = createMenus(bar), page = location.pathname;
const add = (file) => { const s = document.createElement('script'); s.src = here.replace(/[^/]*$/, file); s.dataset.stay = ''; document.body.append(s); return s; };
let glass = null, folk = null, early = null;
const load = () => { glass = glass || add('glass.d347450a66.js'); };
const people = () => {
if (folk || window.altioraPerson) return;
folk = add('person.79cd560a93.js');
folk.onload = () => { if (early && early.isConnected) early.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })); early = null; };
folk.onerror = () => { folk.remove(); folk = null; };
};
const crew = () => { if (document.querySelector('.crew') && (window.altioraHand || location.hash || (history.state || {}).person)) people(); };
const felt = (e) => {
if (e.type === 'pointermove' && !e.clientX && !e.clientY) return;
for (const s of signs) removeEventListener(s, felt);
window.altioraHand = true;
load();
crew();
document.dispatchEvent(new Event('hand'));
};
menus.home = bar.querySelector('.place').textContent;
for (const s of signs) addEventListener(s, felt, { passive: true });
if (window.altioraStage) load();
else if (scrollY > 40) addEventListener('load', load);
if (history.scrollRestoration === 'manual') {
history.scrollRestoration = 'auto';
if ((history.state || {}).y) scrollTo({ top: history.state.y, behavior: 'instant' });
}
addEventListener('popstate', () => { if (!window.altioraPassage && location.pathname !== page) location.reload(); });
const ways = () => { if (calm.matches) calm.addEventListener('change', ways, { once: true }); else setTimeout(add, 300, 'passage.0df26a25a7.js'); };
addEventListener('load', ways);
document.addEventListener('click', (e) => {
const face = !window.altioraPerson && e.target.closest('.profile-link');
if (face) { early = face; people(); }
});
const near = window.IntersectionObserver && new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) { near.disconnect(); people(); } }, { rootMargin: '600px' });
const look = () => {
if (window.altioraPerson) return;
crew();
if (near) for (const el of document.querySelectorAll('.faces,.people')) near.observe(el);
};
look();
document.addEventListener('page', look);
}
})();
