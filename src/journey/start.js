const NAMES = ['hero', 'health', 'knowledge', 'opportunity'];
const FORWARD = [2, 2.2, 2.2, 1.9], BACK = [1.5, 1.7, 1.7, 1.5];
const GROUNDS = [[255, 196, 156], [255, 217, 198], [207, 217, 251], [11, 10, 42]], NIGHT = [18, 12, 56];
function sizes({ height }) {
  const seen = Math.min(height, document.querySelector('.scene').offsetHeight || height), dock = document.querySelector('.dock').getBoundingClientRect(), post = document.querySelector('.stamp');
  const at = post && post.getBoundingClientRect(), w = post && post.offsetWidth, h = post && post.offsetHeight;
  return {
    seen, base: dock.height && dock.top > seen / 2 ? dock.top : seen,
    stamp: w ? { x: at.left + (at.width - w) / 2, y: at.top + scrollY + (at.height - h) / 2, w, h } : null,
  };
}
function fitWords({ width, seen }) {
  const tall = width < seen * 0.95, most = Math.min(seen * (tall ? 0.43 : 0.68), innerHeight * 0.8);
  return [...document.querySelectorAll('.words')].every((el) => {
    for (let s = 1; s > 0.5; s *= 0.95) {
      el.style.setProperty('--s', s.toFixed(3));
      const parts = [...el.children], high = parts[parts.length - 1].getBoundingClientRect().bottom - parts[0].getBoundingClientRect().top;
      if (high < most && el.scrollWidth <= el.clientWidth + 1) return true;
    }
    return false;
  });
}
const mark = (name) => {
  for (const a of document.querySelectorAll('.nav a[data-scene],.menu-box a[data-scene]')) a.classList.toggle('here', a.dataset.scene === name);
  document.dispatchEvent(new CustomEvent('stage', { detail: name }));
};
function watchScroll() {
  const scenes = [...document.querySelectorAll('.scene')];
  let at = '';
  const look = () => {
    const y = innerHeight * 0.45, n = scenes.findIndex((s) => { const b = s.getBoundingClientRect(); return b.top <= y && b.bottom > y; }), name = NAMES[n] || 'page';
    if (name !== at) mark(at = name);
  };
  addEventListener('scroll', look, { passive: true });
  addEventListener('resize', look);
  look();
}
function startStage() {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const lid = createLid({
    stage: document.querySelector('.stage'), scenes: [...document.querySelectorAll('.scene')], page: document.querySelector('.page'), names: NAMES, grounds: GROUNDS, night: NIGHT,
    time: (leg, way) => (way > 0 ? FORWARD : BACK)[leg], sizes, fits: fitWords, tint: (c) => { document.querySelector('meta[name="theme-color"]').content = `rgb(${c})`; }, arrive: (n) => mark(NAMES[n] || 'page'), plainly: watchScroll,
  });
  quiet.addEventListener('change', () => { if (quiet.matches) lid.end(); }, { signal: lid.signal });
  return lid;
}
if (document.documentElement.classList.contains('film')) {
  const lid = window.altioraStage = startStage(), film = document.querySelector('.film-script').content.cloneNode(true).firstElementChild;
  film.onerror = () => lid.end();
  if (!lid.signal.aborted) document.body.append(film);
} else watchScroll();
