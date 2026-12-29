{
  const bar = document.querySelector('.bar'), here = document.currentScript.src, plain = matchMedia('(prefers-contrast:more),(prefers-reduced-transparency:reduce),(forced-colors:active)');
  const signs = ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'], menus = window.altioraMenus = createMenus(bar);
  const load = () => {
    for (const s of signs) removeEventListener(s, load);
    const s = document.createElement('script');
    s.src = here.replace(/[^/]*$/, GLASS_FILE);
    document.body.append(s);
  };
  if (window.altioraStage) load();
  else if (scrollY > 40) addEventListener('load', load);
  else for (const s of signs) addEventListener(s, load, { passive: true });
}
