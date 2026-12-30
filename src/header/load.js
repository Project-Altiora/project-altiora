{
  const bar = document.querySelector('.bar'), here = document.currentScript.src, plain = matchMedia('(prefers-contrast:more),(prefers-reduced-transparency:reduce),(forced-colors:active)');
  const signs = ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'], menus = window.altioraMenus = createMenus(bar), page = location.pathname;
  const add = (file) => { const s = document.createElement('script'); s.src = here.replace(/[^/]*$/, file); s.dataset.stay = ''; document.body.append(s); };
  const load = () => {
    for (const s of signs) removeEventListener(s, load);
    add(GLASS_FILE);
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
  addEventListener('load', () => setTimeout(add, 300, PASSAGE_FILE));
  if (window.IntersectionObserver) {
    const near = new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) { near.disconnect(); if (!window.altioraPerson) add(PERSON_FILE); } }, { rootMargin: '600px' });
    const look = () => { if (!window.altioraPerson) for (const el of document.querySelectorAll('.faces,.people')) near.observe(el); };
    look();
    document.addEventListener('page', look);
  }
}
