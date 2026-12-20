// Progress is always elapsed time in the directed shot. Reversing an interrupted
// shot retraces its current pose. A fresh departure gets its own choreography.
const world = $('.world'), pan = $('.pan'), type = $('.type'), head = $('.head');
const coastline = $('.shore'), photo = $('.photo'), evening = $('.evening'), sun = $('.sun');
const pass = $('.pass'), wash = $('.wash');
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
let travel, passWidth, passHeight, liftHeight;
const density = { portrait: 1, sphere: 1 };
function measure() {
  w = world.clientWidth;
  h = world.clientHeight;
  artHeight = pan.getBoundingClientRect().height;
  const topOfArt = pan.offsetTop;
  faceWidth = photo.getBoundingClientRect().width;
  side = planet.offsetWidth;
  eye = [photo.offsetLeft + faceWidth * .255, topOfArt + artHeight * .35];
  const [x, y] = portraitMode.matches ? [.69, .61] : [.61, .31];
  limb = [orbit.offsetLeft + planet.offsetLeft + side * x, side * y];
  lamp = [w - evening.offsetWidth * (1 - .7576), artHeight * .209];
  travel = pixel(1.24 * w);
  const overhead = pass.getBoundingClientRect();
  passWidth = overhead.width;
  passHeight = overhead.height;
  liftHeight = Math.min(.065 * artHeight, Math.max(0, head.offsetHeight - topOfArt - 1));
  for (const id of ['portrait', 'sphere']) {
    const img = images.get(id);
    density[id] = clamp(img.naturalWidth / coverPixels(id, img), 1, peaks[id]);
  }
  pan.style.setProperty('--travel', travel + 'px');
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

// A single pan. Accelerate, travel at constant speed, then brake into the
// eyeline. Integrating the velocity keeps both joins continuous and limits
// peak movement between frames. The return brakes earlier on the face.
function sweep(t, launch, brake) {
  const distance = (1 + brake - launch) / 2;
  if (t < launch) return t * t / (2 * launch * distance);
  if (t > brake) return 1 - (1 - t) ** 2 / (2 * (1 - brake) * distance);
  return (t - launch / 2) / distance;
}
function shore(t, returning) {
  const u = returning ? 1 - sweep(t, .24, .59) : sweep(t, .19, .65);
  move(coastline, -travel * u);
}

// Match both the position and the velocity of the lamp. This is one rise
// through three angles. The overhead view is a translation at its fitted
// size. The limb inherits the city's speed and brakes to zero.
function climb(path, t, falling) {
  const u = falling ? 1 - t : t;
  const burst = falling ? .69 : .605;
  // Decide once, before the first join. A delayed image must not suddenly
  // appear halfway over the city. Keep the beacon in view if it is missing.
  if (path.city == null && t >= .12) {
    const image = images.get('aerial');
    path.city = image.complete && image.naturalWidth > 0;
  }
  const cut = falling ? .315 : .26;
  const span = burst - cut;
  const lift = clamp(u / cut) ** 2;
  const city = clamp((u - cut) / span);
  const space = u >= burst;
  const overhead = u >= cut && !space && path.city;
  const startY = lamp[1] + liftHeight;
  const rise = artHeight * .62 - startY;
  const tangent = 2 * liftHeight * span / cut;
  const exitSpeed = (2 * rise - tangent) / span;
  const x = mix(lamp[0], w / 2 + passWidth * .004, ramp(city));
  const y = startY + tangent * city + (rise - tangent) * city ** 2;

  const drop = liftHeight * lift;
  move(coastline, -travel, drop);
  move(sun, 0, .105 * artHeight * ramp(u, 0, cut * .9));
  sun.style.opacity = 1 - ramp(u, cut * .22, cut * .86);
  aerial.style.visibility = overhead ? 'visible' : 'hidden';
  if (overhead) move(pass, x - passWidth * .504, y - passHeight * .43);

  // One moment of complete coverage per join. No hold on an empty sky.
  const duskIn = ramp(u, 0, cut);
  const duskOut = 1 - ramp(u, cut, cut + .105);
  dusk.style.opacity = path.city === false ? Math.min(.78, duskIn) : duskIn * duskOut;
  const glow = ramp(u, .025, cut * .86) * (1 - ramp(city, 0, .52));
  if (glow) move(beacon, overhead ? x : lamp[0], overhead ? y : lamp[1] + drop, 1 - .68 * ramp(city));
  beacon.style.opacity = glow;

  const remaining = (1 - u) / (1 - burst);
  const distance = exitSpeed * (1 - burst) / 3;
  const tilt = distance * remaining ** 3;
  const band = u < burst ? ramp(u, burst - .087, burst) : 1 - ramp(u, burst, burst + .09);
  air.style.opacity = band;
  // Both expressions reach zero at the cut, with the same first derivative.
  if (band) move(air, 0, space ? distance - tilt : y - artHeight * .62);
  orbit.style.opacity = Number(space);
  if (space) planet.style.translate = '0 ' + pixel(-tilt) + 'px';
  return ramp(u, cut * .62, burst);
}

// The match happens entirely inside the opaque warm core, never in a
// crossfade between two photographs. Both light positions track the crop.
function sunrise(t, fromSpace) {
  const u = fromSpace ? 1 - t : t;
  const cut = fromSpace ? .52 : .43;
  const push = ramp(u, fromSpace ? .025 : .17, cut - .05);
  const rise = 1 - ramp(u, cut, fromSpace ? .94 : .89);
  // Keep a light cue throughout the move. With no lens headroom, a
  // delayed glow leaves the camera still when the visitor turns back.
  const glow = ramp(u, 0, cut - .03) * (1 - ramp(u, cut + .03, 1));
  const cover = ramp(u, cut - .17, cut - .008) * (1 - ramp(u, cut + .008, cut + .21));
  const night = u >= cut;
  orbit.style.opacity = night ? 1 : 0;
  // Larger exports allow more zoom. With no spare pixels the growing
  // light carries the match without magnifying the eye or planet.
  lens('portrait', mix(1, density.portrait, push), 0, artHeight * .27);
  lens('sphere', mix(1, density.sphere, rise), side * .61, side * .31);
  const join = ramp(u, cut - .11, cut + .11);
  const x = mix(eye[0] + faceWidth * .255 * (density.portrait - 1) * push, limb[0], join);
  const y = mix(eye[1] + artHeight * .08 * (density.portrait - 1) * push, limb[1], join);
  // Keep the travelling light small. A fixed, opaque warm field covers
  // the change of angle without stretching a texture across four screens.
  const diameter = Math.max(w, h) * (.02 + .31 * glow + .45 * cover);
  wash.style.opacity = cover;
  move(bloom, x, y, diameter / 384);
  bloom.style.opacity = Math.min(1, 1.45 * glow);
  return Number(night);
}

function paint(path, t) {
  const { from, to, name } = path;
  const reverse = from > to;
  let night = 0;
  if (name === 'coastal') shore(t, reverse);
  if (name === 'ascent') night = climb(path, t, reverse);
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
  move(coastline, i === 0 ? 0 : -travel);
  sun.style.transform = '';
  sun.style.opacity = 1;
  aerial.style.visibility = 'hidden';
  dusk.style.opacity = beacon.style.opacity = bloom.style.opacity = wash.style.opacity = air.style.opacity = 0;
  planet.style.translate = 'none';
  lens('portrait', 1, 0, 0);
  lens('sphere', 1, 0, 0);
  orbit.style.opacity = Number(i === 2);
  type.style.setProperty('--night', Number(i === 2));
}

function settle(i) {
  world.className = 'world';
  pose(i);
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
  else stopLight();
}

// A finite sunrise and a damped shift in the broad wash on the cheek.
// The frame loop sleeps when both channels have reached their targets.
let lightFrame = 0, dawnAt = 0, startLight = 0, lastLight = 0, lx = 0, ly = 0, tx = 0, ty = 0;
function illuminate(now) {
  const gain = 1 - Math.exp(-Math.max(0, now - lastLight) / 115);
  lastLight = now;
  lx = mix(lx, tx, gain);
  ly = mix(ly, ty, gain);
  const warm = ramp(now - dawnAt, 0, 1600);
  light.style.opacity = mix(startLight, .17, warm);
  move(light, lx, ly);
  lightFrame = warm < 1 || Math.hypot(tx - lx, ty - ly) > .1 ? requestAnimationFrame(illuminate) : 0;
}
function stopLight() {
  cancelAnimationFrame(lightFrame);
  lightFrame = lx = ly = tx = ty = 0;
  light.style.opacity = 0;
}
function arrive() {
  // Turning back halfway through the pan must not restart a lit face at zero.
  cancelAnimationFrame(lightFrame);
  startLight = Number(light.style.opacity);
  if (startLight === .17 && Math.hypot(tx - lx, ty - ly) <= .1) return;
  dawnAt = lastLight = performance.now();
  lightFrame = requestAnimationFrame(illuminate);
}
function aim(x, y) {
  if (!w || motion.matches || trip.at !== 0 || trip.run) return;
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
