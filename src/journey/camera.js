// A pair is an edge, never a waypoint on the other two edges.
// Every edge has the exact same resting pose at each shared endpoint.
const world = $('.world'),
  pan = $('.pan'),
  coast = $('.coast'),
  orbit = $('.orbit');
const head = $('.head'),
  tabs = all('.nav [data-to]'),
  bars = all('.nav .bar'),
  views = all('.view');
const prompts = all('.directions>div'),
  directions = $('.directions'),
  light = $('.reflection');
const titles = views.map((v) => v.querySelector('h1'));
const ray = $('.ray'),
  gleam = $('.gleam');
const portraitMode = matchMedia('(aspect-ratio < 1/1), (max-width:619px) and (min-height:561px)');
const move = (element, x, y = 0, z = 1) => {
  element.style.transform = 'translate3d(' + x + '%,' + y + '%,0)' + (z === 1 ? '' : ' scale(' + z + ')');
};
const pathFor = (a, b) => {
  const low = Math.min(a, b),
    high = Math.max(a, b);
  const name = high === 1 ? 'pan' : low === 1 ? 'ascent' : 'dawn';
  return { low, high, name, ms: timing[name] };
};
let visible = -1;
function indicate(i) {
  if (visible === i) return;
  visible = i;
  tabs.forEach((a, k) => {
    if (k === i) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  prompts.forEach((p, k) => {
    p.hidden = i !== k;
  });
}
function stagePath(path) {
  const { low, high, name } = path;
  world.className = 'world travelling ' + (name === 'pan' ? 'coastal' : name) + (high === 2 ? ' rising' : '');
  directions.hidden = name === 'dawn';
  views.forEach((el, i) => {
    el.classList.toggle('parked', i !== low && i !== high);
    el.inert = true;
  });
}
function paint(path, t) {
  const { low, high, name } = path,
    small = portraitMode.matches;
  const direct = name === 'dawn',
    night = high === 2 ? t : 0;
  const offset = direct ? 93 * t : name === 'pan' ? 124 * t : 124;
  const edge = 100 - (small ? 110 : 122) * night;
  // Keep the ocean level. In dawn the coast never reaches the aperture.
  move(pan, -offset);
  move(coast, 0, 0, name === 'ascent' ? 1 + 0.22 * t * t : 1);
  orbit.style.transform = 'translate3d(' + edge + 'vw,0,0)';
  const flare = direct ? Math.sin(Math.PI * clamp((t - 0.06) / 0.66)) ** 2 : 0;
  ray.style.opacity = flare;
  if (direct) move(ray, (offset + 72 - 58 * t) / 0.44);
  gleam.style.opacity = direct && t < 0.32 ? 0.44 * Math.sin((Math.PI * t) / 0.32) ** 2 : 0;
  // Type lags the artwork slightly, with an unscaled, separate mobile rail.
  const u = t - 0.033 * Math.sin(2 * Math.PI * t);
  const arch = Math.sin(Math.PI * u);
  let x, y;
  titles[high].style.transform = '';
  if (!small) titles[low].style.transform = '';
  if (small) {
    // Two full-width reading surfaces. Neither the text nor its targets shrink.
    const rail = u - 0.068 * Math.sin(2 * Math.PI * u);
    x = -100 * rail;
    y = 100 + x;
    // Use spare line width to lead with the incoming title. Never resize the type.
    const lead = 1 - (1 - rail) ** 4;
    titles[low].style.transform = 'translate3d(calc((90cqw - 100%) * ' + lead + '),0,0)';
  } else if (name === 'pan') {
    x = -124 * u + 18 * arch;
    y = 124 * (1 - u) - 12 * arch;
  } else if (direct) {
    x = -107 * u + 10 * arch;
    y = 62 * (1 - u) ** 2.1;
  } else {
    x = -62 * u ** 2.55;
    y = 62 * (1 - u) ** 2.55;
  }
  move(views[low], x);
  move(views[high], y);
  const emphasis = clamp((u - 0.2) / 0.6);
  bars[low].style.transform = 'scaleX(' + (1 - emphasis) + ')';
  bars[high].style.transform = 'scaleX(' + emphasis + ')';
  const primary = u < 0.5 ? low : high;
  if (head.dataset.page !== String(primary)) head.dataset.page = primary;
  world.classList.toggle('split', small && night > 0.22 && night < 0.78);
  indicate(primary);
}
function settle(i) {
  world.className = 'world';
  directions.hidden = false;
  indicate(i);
  head.dataset.page = i;
  views.forEach((v, k) => {
    v.classList.toggle('parked', k !== i);
    v.inert = k !== i;
    bars[k].style.transform = 'scaleX(' + (k === i ? 1 : 0) + ')';
  });
}
frame.addEventListener(
  'pointermove',
  (e) => {
    if (e.pointerType === 'mouse' && !motion.matches && trip.at === 0 && !trip.run)
      move(light, 12 * (e.clientX / innerWidth - 0.5), 8 * (e.clientY / innerHeight - 0.5));
  },
  { passive: true },
);
frame.addEventListener('pointerleave', () => move(light, 0), { passive: true });
