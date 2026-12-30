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
const bar = document.querySelector('.bar'), here = document.currentScript.src, plain = matchMedia('(prefers-contrast:more),(prefers-reduced-transparency:reduce),(forced-colors:active)');
const signs = ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'], menus = window.altioraMenus = createMenus(bar), page = location.pathname;
const add = (file) => { const s = document.createElement('script'); s.src = here.replace(/[^/]*$/, file); s.dataset.stay = ''; document.body.append(s); };
const load = () => {
for (const s of signs) removeEventListener(s, load);
add('glass.3ba19addff.js');
};
menus.home = bar.querySelector('.place').textContent;
if (window.altioraStage) load();
else if (scrollY > 40) addEventListener('load', load);
else for (const s of signs) addEventListener(s, load, { passive: true });
if (history.scrollRestoration === 'manual') {
history.scrollRestoration = 'auto';
if ((history.state || {}).y) scrollTo({ top: history.state.y, behavior: 'instant' });
}
addEventListener('popstate', () => { if (!window.altioraPassage && location.pathname !== page) location.reload(); });
addEventListener('load', () => setTimeout(add, 300, 'passage.ae1805f5c3.js'));
if (window.IntersectionObserver) {
const near = new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) { near.disconnect(); if (!window.altioraPerson) add('person.381bc69b02.js'); } }, { rootMargin: '600px' });
const look = () => { if (!window.altioraPerson) for (const el of document.querySelectorAll('.faces,.people')) near.observe(el); };
look();
document.addEventListener('page', look);
}
}
})();
