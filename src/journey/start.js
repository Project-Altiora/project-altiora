const NAMES = ['hero', 'health', 'knowledge', 'opportunity'];
const FORWARD = [2, 2.2, 2.2, 1.9], BACK = [1.5, 1.7, 1.7, 1.5];
const GROUNDS = [[255, 196, 156], [255, 217, 198], [207, 217, 251], [11, 10, 42]], NIGHT = [18, 12, 56];
function sizes({ height }) {
  const seen = Math.min(height, document.querySelector('.scene').offsetHeight || height), dock = document.querySelector('.dock').getBoundingClientRect(), post = document.querySelector('.stamp');
  const at = post && post.getBoundingClientRect();
  return {
    seen, dock: dock.height && [dock.left + dock.width / 2, dock.top + dock.height / 2, dock.width / 2 + 5, dock.height / 2 + 5], base: dock.height && dock.top > seen / 2 ? dock.top : seen,
    stamp: at && at.width ? { x: at.left, y: at.top + scrollY, w: at.width, h: at.height } : null,
  };
}
const shape = () => [...document.querySelectorAll('.words > *')].map((el) => { const line = document.createRange(); line.selectNodeContents(el); return [el.offsetWidth, el.offsetHeight, Math.round(line.getBoundingClientRect().width)].join('x'); }).join();
function fitWords({ width, seen }) {
  const tall = width < seen * 0.95, most = tall ? Math.min(seen * 0.43 + Math.max(0, 640 - seen) * 0.25, innerHeight * 0.8) : Math.min(seen - 84, Math.max(seen * 0.68, 300));
  return [...document.querySelectorAll('.words')].every((el) => {
    for (let s = 1; s > 0.5; s *= 0.95) {
      el.style.setProperty('--s', s.toFixed(3));
      const parts = [...el.children], high = parts[parts.length - 1].getBoundingClientRect().bottom - parts[0].getBoundingClientRect().top;
      if (high < most && el.scrollWidth <= el.clientWidth + 7) return true;
    }
    return false;
  }) && shape();
}
const mark = (name) => {
  for (const a of document.querySelectorAll('.nav a[data-scene],.menu-box a[data-scene]')) a.classList.toggle('here', a.dataset.scene === name);
  document.dispatchEvent(new CustomEvent('stage', { detail: name }));
};
function watchScroll() {
  const scenes = [...document.querySelectorAll('.scene')];
  let at = '';
  const look = () => {
    if (!scenes[0].isConnected) return;
    const y = innerHeight * 0.45, n = scenes.findIndex((s) => { const b = s.getBoundingClientRect(); return b.top <= y && b.bottom > y; }), name = NAMES[n] || 'page';
    if (name !== at) mark(at = name);
  };
  addEventListener('scroll', look, { passive: true });
  addEventListener('resize', look);
  document.addEventListener('page', () => { at = ''; look(); });
  look();
}
function startStage() {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const lid = createLid({
    stage: document.querySelector('.stage'), scenes: [...document.querySelectorAll('.scene')], page: document.querySelector('.page'), names: NAMES, grounds: GROUNDS, night: NIGHT,
    time: (leg, way) => (way > 0 ? FORWARD : BACK)[leg], sizes, fits: fitWords, tint: (c) => { document.querySelector('meta[name="theme-color"]').content = `rgb(${c})`; }, arrive: (n) => mark(NAMES[n] || 'page'), plainly: watchScroll,
  });
  quiet.addEventListener('change', () => { if (quiet.matches) lid.end(); }, { signal: lid.signal });
  const eye = new ResizeObserver(() => { if (shape() !== lid.state.text) lid.fit(); });
  for (const el of document.querySelectorAll('.words > *')) eye.observe(el);
  lid.signal.addEventListener('abort', () => eye.disconnect());
  if (lid.signal.aborted) eye.disconnect();
  return lid;
}
if (document.documentElement.classList.contains('film')) {
  const lid = window.altioraStage = startStage(), film = document.querySelector('.film-script').content.cloneNode(true).firstElementChild;
  film.onerror = () => lid.end();
  if (!lid.signal.aborted) document.body.append(film);
} else watchScroll();
