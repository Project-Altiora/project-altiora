function createDawn(lid, draw) {
  const root = document.documentElement, hero = document.querySelector('.hero'), { state, signal } = lid;
  if (!root.classList.contains('night') || lid.motion.to || lid.motion.x) { root.classList.remove('night'); return draw; }
  const words = hero.querySelector('.words'), pale = words.cloneNode(true);
  let key = '', box = null, far = 0;
  pale.classList.add('pale');
  pale.setAttribute('aria-hidden', 'true');
  pale.inert = true;
  for (const el of pale.querySelectorAll('[id]')) el.removeAttribute('id');
  words.after(pale);
  root.classList.replace('night', 'dawn');
  state.light = 0;
  const tidy = () => {
    state.light = 1;
    words.style.clipPath = '';
    pale.remove();
    root.classList.remove('dawn');
  };
  signal.addEventListener('abort', tidy);
  return (s) => {
    if (s.light < 1) {
      s.light = clamp((s.t - 0.12) / 1.2);
      if (lit(s) === 1) tidy();
      else {
        const sun = sunrise(s, lit(s)), now = [s.width, s.seen].join();
        if (now !== key) {
          key = now;
          box = words.getBoundingClientRect();
          const b = document.querySelector('.brand').getBoundingClientRect();
          far = Math.hypot(b.left + b.width / 2 - sun.x, b.top + b.height / 2 - sun.y);
        }
        if (sun.r > far) root.classList.remove('dawn');
        const at = `at ${(sun.x - box.left).toFixed(1)}px ${(sun.y - box.top).toFixed(1)}px`, r = sun.r.toFixed(1);
        words.style.clipPath = `circle(${r}px ${at})`;
        pale.style.webkitMaskImage = pale.style.maskImage = `radial-gradient(circle ${at},transparent ${r}px,#000 ${r}px)`;
      }
    }
    draw(s);
  };
}
