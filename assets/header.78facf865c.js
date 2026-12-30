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
  const signs = ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'], menus = window.altioraMenus = createMenus(bar);
  const load = () => {
    for (const s of signs) removeEventListener(s, load);
    const s = document.createElement('script');
    s.src = here.replace(/[^/]*$/, 'glass.5e8f488510.js');
    document.body.append(s);
  };
  if (window.altioraStage) load();
  else if (scrollY > 40) addEventListener('load', load);
  else for (const s of signs) addEventListener(s, load, { passive: true });
}
})();
