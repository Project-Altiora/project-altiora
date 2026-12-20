// Progress is always elapsed time in the directed shot. Reversing an interrupted
// shot retraces its current pose. A fresh departure gets its own choreography.
const world = $('.world'), pan = $('.pan'), type = $('.type'), head = $('.head');
const photo = $('.photo'), sea = $('.sea'), evening = $('.evening'), sun = $('.sun');
const aerial = $('.aerial'), dusk = $('.dusk'), beacon = $('.beacon');
const air = $('.air'), orbit = $('.orbit'), planet = $('.planet'), bloom = $('.bloom'), light = $('.sunlight');
const tabs = all('.nav [data-to]'), bars = all('.nav .bar'), views = all('.view');
const prompts = all('.directions>div'), directions = $('.directions');
const titles = views.map(v => v.querySelector('h1'));
const lines = views.map(v => Array.from(v.querySelector('.content').children));
const portraitMode = matchMedia('(aspect-ratio < 1/1), (max-width:619px) and (min-height:561px)');
const mix = (a, b, t) => a + (b - a) * t;
function ramp(t, a = 0, b = 1) {
  const u = clamp((t - a) / (b - a));
  return u * u * (3 - 2 * u);
}
const pixel = x => Math.round(x * devicePixelRatio) / devicePixelRatio;
function move(el, x, y = 0, z = 1) {
  el.style.transform = 'translate3d(' + pixel(x) + 'px,' + pixel(y) + 'px,0) scale(' + z + ')';
}
function pathFor(from, to) {
  const name = from + to === 1 ? 'coastal' : from + to === 3 ? 'ascent' : 'dawn';
  return { from, to, name, ms: timing[from][to] };
}

// Measure only on viewport changes. Keep optical centres in image coordinates,
// including the quarter-turn of the globe in portrait layout.
let w, h, artHeight, faceWidth, eye, limb, lamp, side;
const density = {};
function measure() {
  w = world.clientWidth;
  h = world.clientHeight;
  artHeight = pan.offsetHeight;
  const topOfArt = pan.offsetTop;
  faceWidth = photo.offsetWidth;
  side = planet.offsetWidth;
  eye = [photo.offsetLeft + faceWidth * .255, topOfArt + artHeight * .35];
  const [x, y] = portraitMode.matches ? [.69, .61] : [.61, .31];
  limb = [orbit.offsetLeft + planet.offsetLeft + side * x, side * y];
  lamp = [w - evening.offsetWidth * (1 - .7576), artHeight * .209];
  for (const id of ['portrait', 'aerial', 'sphere']) {
    const img = images.get(id);
    const need = Math.max(img.parentElement.offsetWidth, img.parentElement.offsetHeight * (id === 'sphere' ? 1 : 1672 / 941));
    // Allocate zoom detail only when there are actual source pixels for it.
    const nativeScale = img.naturalWidth / (need * devicePixelRatio);
    density[id] = clamp(nativeScale, 1, peaks[id]);
  }
  for (const [id, scale] of Object.entries(density)) {
    const img = images.get(id);
    img.style.width = img.style.height = 100 * scale + '%';
  }
}
function lens(id, z, x, y) {
  const img = images.get(id);
  if (z === 1 && density[id] === 1) img.style.transform = '';
  else move(img, x * (1 - z), y * (1 - z), z / density[id]);
}
let visible = -1;
function indicate(i) {
  if (visible === i) return;
  visible = i;
  head.dataset.page = i;
  tabs.forEach((a, k) => {
    if (k === i) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
    prompts[k].hidden = i !== k;
  });
}
function stagePath(path) {
  cancelAnimationFrame(lightFrame);
  lightFrame = 0;
  world.className = 'world travelling ' + path.name;
  directions.inert = true;
  views.forEach(el => {
    el.classList.remove('parked');
    el.inert = true;
  });
}

// Honour the original 124% alignment at the join, including its fractional
// pixel. Snap the moving water to device pixels everywhere else.
function water(progress, drop = 0) {
  if (progress === 1) sea.style.transform = 'translate3d(' + (-1.24 * w) + 'px,' + pixel(drop) + 'px,0)';
  else move(sea, -1.24 * w * progress, drop);
}
// The near silhouette pulls away first. The longer water plate covers the
// incoming edge of the tower until the two waterlines meet at the wide.
function shore(t, returning) {
  const u = returning ? 1 - t : t;
  const brake = returning ? 0 : .008 * Math.sin(Math.PI * clamp((u - .79) / .21)) ** 2;
  const truck = returning ? ramp(u, .14, 1) : ramp(u, .12, .84) + brake;
  const near = returning ? ramp(u, 0, .80) : ramp(u, .13, .65);
  const far = returning ? ramp(u, .2, .99) : ramp(u, .14, .86) + brake;
  const step = ramp(u, 0, returning ? .5 : .18);
  const distance = Math.max(w, faceWidth * .56);
  move(photo, -distance * near, 0, 1 - (returning ? .046 : .028) * step);
  water(truck);
  // Brake on the water, leaving the right edge of the far plate covered.
  move(evening, .78 * w * (1 - clamp(far)), 0, 1 - .05 * (1 - clamp(far)));
}

// Grade through blue hour. At the change of angle a single lamp is visible
// through the haze. The overhead plate recedes about that same light.
function climb(t, falling) {
  const u = falling ? 1 - t : t;
  const cut = falling ? .4 : .32;
  const lift = ramp(u, 0, cut);
  const over = ramp(u, cut, falling ? .75 : .65);
  const burst = falling ? .725 : .613;
  const punch = ramp(u, burst - .1, burst + .1);
  const float = ramp(u, burst, 1);
  const drop = .049 * artHeight * lift;
  const height = 1 - .046 * lift;
  move(evening, 0, drop * .45, height);
  water(1, drop * .62);
  move(sun, 0, .105 * artHeight * ramp(lift, 0, .86));
  sun.style.opacity = 1 - ramp(lift, .23, .8);
  const high = u >= cut;
  aerial.style.visibility = high ? 'visible' : 'hidden';
  const z = mix(peaks.aerial, 1, over);
  // Object-fit centres the photograph. The lamp in aerial.webp is just
  // right of centre and 43% down. Follow it into the turn over the city.
  const ax = w / 2 + .004 * Math.max(w, faceWidth);
  const ay = artHeight / 2 - .07 * Math.max(artHeight, w * 941 / 1672);
  const bx = w - (w - lamp[0]) * height;
  const by = artHeight - (artHeight - lamp[1]) * height + drop * .45;
  const dx = (bx - ax) * (1 - over);
  const dy = (by - ay) * (1 - over) + artHeight * .54 * punch;
  move(images.get('aerial'), ax * (1 - z) + dx, ay * (1 - z) + dy, z / density.aerial);
  const haze = high ? 1 - ramp(u, cut, cut + .14) : ramp(u, .035, cut);
  dusk.style.opacity = haze;
  move(beacon, high ? ax + dx : bx, high ? ay + dy : by, 1 - .68 * over);
  beacon.style.opacity = ramp(lift, .12, .84) * (1 - ramp(over, .04, .7));
  // At the speed peak the blue band covers the join. The horizon falls
  // with the city before the tilt brings the limb back up to its mark.
  const space = u >= burst;
  air.style.opacity = ramp(u, burst - .085, burst - .008) * (1 - ramp(u, burst + .008, burst + .09));
  orbit.style.opacity = Number(space);
  const tilt = falling ? (1 - float) ** 2 : (1 - float) * (.4 + .6 * (1 - punch));
  planet.style.translate = '0 ' + pixel((falling ? .21 : .26) * artHeight * tilt) + 'px';
  lens('sphere', mix(peaks.sphere, 1, float), side * .43, side * .19);
  return ramp(u, .23, burst);
}

// The match happens entirely inside the opaque warm core, never in a
// crossfade between two photographs. Both light positions track the crop.
function sunrise(t, fromSpace) {
  const u = fromSpace ? 1 - t : t;
  const cut = fromSpace ? .52 : .43;
  const push = ramp(u, fromSpace ? .025 : .17, cut - .05);
  const rise = 1 - ramp(u, cut, fromSpace ? .94 : .89);
  const glow = ramp(u, .13, cut - .03) * (1 - ramp(u, cut + .03, .93));
  const cover = ramp(u, cut - .17, cut - .008) * (1 - ramp(u, cut + .008, cut + .21));
  const night = u >= cut;
  orbit.style.opacity = night ? 1 : 0;
  lens('portrait', mix(1, peaks.portrait, push), 0, artHeight * .27);
  // Truck the sea behind the eye. A second scale on the water costs
  // detail in the sailboat even on a phone with pixels to spare.
  move(sea, -w * .017 * push);
  lens('sphere', mix(1, peaks.sphere, rise), side * .61, side * .31);
  const join = ramp(u, cut - .11, cut + .11);
  const x = mix(eye[0] + faceWidth * .255 * (peaks.portrait - 1) * push, limb[0], join);
  const y = mix(eye[1] + artHeight * .08 * (peaks.portrait - 1) * push, limb[1], join);
  const diameter = 1.3 * Math.max(w, h) * (.016 + .26 * glow + 3 * cover ** 2);
  move(bloom, x, y, diameter / 384);
  bloom.style.opacity = Math.min(1, 1.45 * glow);
  return Number(night);
}

function paint(path, t) {
  const { from, to, name } = path;
  const reverse = from > to;
  if (from === 0) light.style.opacity = trip.run.warmth * (1 - ramp(t, 0, .12));
  let night = 0;
  if (name === 'coastal') shore(t, reverse);
  if (name === 'ascent') night = climb(t, reverse);
  if (name === 'dawn') night = sunrise(t, reverse);
  if (portraitMode.matches) type.style.setProperty('--night', night);
  const progress = ramp(t, .2, .8);
  bars.forEach((bar, i) => {
    bar.style.transform = 'scaleX(' + (i === from ? 1 - progress : i === to ? progress : 0) + ')';
  });
  indicate(t < .5 ? from : to);
}

// Initialise every channel a previous shot could have left displaced.
// The canonical pose at a junction is identical from either approach.
function pose(i) {
  move(photo, i === 0 ? 0 : -Math.max(w, faceWidth * .56));
  water(i === 0 ? 0 : 1);
  move(evening, i === 0 ? .78 * w : 0);
  sun.style.transform = '';
  sun.style.opacity = 1;
  aerial.style.visibility = 'hidden';
  dusk.style.opacity = beacon.style.opacity = bloom.style.opacity = air.style.opacity = 0;
  planet.style.translate = 'none';
  lens('portrait', 1, 0, 0);
  lens('sphere', 1, 0, 0);
  orbit.style.opacity = Number(i === 2);
  type.style.setProperty('--night', Number(i === 2));
}

function settle(i) {
  world.className = 'world';
  pose(i);
  stopLight();
  directions.inert = false;
  directions.style.opacity = 1;
  indicate(i);
  views.forEach((v, k) => {
    v.classList.toggle('parked', k !== i);
    v.inert = k !== i;
    bars[k].style.transform = 'scaleX(' + Number(k === i) + ')';
    lines[k].forEach(el => {
      el._x = el._y = 0;
      el.style.transform = '';
      el.style.opacity = Number(i === k);
    });
  });
  if (i === 0 && !motion.matches) arrive();
}

// A finite sunrise and a damped shift in the broad wash on the cheek.
// The frame loop sleeps when both channels have reached their targets.
let lightFrame = 0, dawnAt = 0, lastLight = 0, lx = 0, ly = 0, tx = 0, ty = 0;
function illuminate(now) {
  const gain = 1 - Math.exp(-Math.max(0, now - lastLight) / 115);
  lastLight = now;
  lx = mix(lx, tx, gain);
  ly = mix(ly, ty, gain);
  const warm = ramp(now - dawnAt, 0, 1600);
  light.style.opacity = .17 * warm;
  move(light, lx, ly);
  lightFrame = warm < 1 || Math.hypot(tx - lx, ty - ly) > .1 ? requestAnimationFrame(illuminate) : 0;
}
function stopLight() {
  cancelAnimationFrame(lightFrame);
  lightFrame = lx = ly = tx = ty = 0;
  light.style.opacity = 0;
}
function arrive() {
  stopLight();
  dawnAt = lastLight = performance.now();
  lightFrame = requestAnimationFrame(illuminate);
}
function aim(x, y) {
  if (motion.matches || trip.at !== 0 || trip.run) return;
  tx = x * faceWidth * .018;
  ty = y * artHeight * .033;
  if (!lightFrame) {
    lastLight = performance.now();
    lightFrame = requestAnimationFrame(illuminate);
  }
}
frame.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') aim(e.clientX / w - .5, e.clientY / h - .5);
}, { passive: true });
frame.addEventListener('pointerleave', e => {
  if (e.pointerType === 'mouse') aim(0, 0);
}, { passive: true });
