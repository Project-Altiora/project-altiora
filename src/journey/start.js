const NAMES = ['hero', 'health', 'knowledge', 'opportunity'];
const FORWARD = [2, 2.2, 2.2, 1.9], BACK = [1.5, 1.7, 1.7, 1.5];
const GROUNDS = [[255, 196, 156], [255, 217, 198], [207, 217, 251], [11, 10, 42]];
function fitWords({ width, height }) {
  const tall = width < height * 0.95, most = Math.min(height * (tall ? 0.43 : 0.68), innerHeight * 0.8);
  return [...document.querySelectorAll('.words')].every((el) => {
    for (let s = 1; s > 0.5; s *= 0.95) {
      el.style.setProperty('--s', s.toFixed(3));
      const parts = [...el.children], high = parts[parts.length - 1].getBoundingClientRect().bottom - parts[0].getBoundingClientRect().top;
      if (high < most && el.scrollWidth <= el.clientWidth + 1) return true;
    }
    return false;
  });
}
function startStage() {
  const links = [...document.querySelectorAll('.bar a[data-scene]')], quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const lid = createLid({
    stage: document.querySelector('.stage'), scenes: [...document.querySelectorAll('.scene')], page: document.querySelector('.page'), names: NAMES, grounds: GROUNDS,
    time: (leg, way) => (way > 0 ? FORWARD : BACK)[leg], fits: fitWords,
    arrive: (n) => links.forEach((a) => a.classList.toggle('here', a.dataset.scene === NAMES[n])),
  });
  quiet.addEventListener('change', () => { if (quiet.matches) lid.end(); }, { signal: lid.signal });
  return lid;
}
if (document.documentElement.classList.contains('film')) {
  const lid = window.altioraStage = startStage(), film = document.querySelector('.film-script').content.cloneNode(true).firstElementChild;
  film.onerror = () => lid.end();
  if (!lid.signal.aborted) document.body.append(film);
}
