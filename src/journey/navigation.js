// The controller owns the displayed pose, destination and history commit.
// Units of distance are milliseconds of full-edge travel.
const trip = { at: -1, target: -1, run: null, frame: 0, ticket: 0 };
function route() {
  const [key, fragment] = location.hash.replace(/^#\/?/, '').split('#');
  const alias = { explore: 'programmes/', team: routes.team, scholars: routes.team, start: routes.start };
  if (Object.hasOwn(alias, key) && alias[key]) {
    location.replace(alias[key] + location.search + (fragment ? '#' + fragment : ''));
    return -1;
  }
  if (/^(health|knowledge|opportunity)\//.test(key)) {
    location.replace('programmes/' + location.search + location.hash);
    return -1;
  }
  return Math.max(
    0,
    data.findIndex((s) => s.id === key),
  );
}
function finish(i, push, focus) {
  trip.at = i;
  trip.run = null;
  trip.frame = 0;
  settle(i);
  const hash = '#' + data[i].id;
  if (push && location.hash !== hash) history.pushState(null, '', hash);
  document.title = data[i].title + ' · Project Altiora';
  if (focus) {
    $('.spoken').textContent = '';
    titles[i].focus({ preventScroll: true });
  } else $('.spoken').textContent = data[i].title;
  neighbours(i);
}
function snap(i, push = false, focus = false) {
  const path = pathFor(i === 0 ? 1 : i - 1, i);
  paint(path, i === path.high ? 1 : 0);
  finish(i, push, focus);
}
// A continuous speed envelope with a short launch and a longer braking arc.
// Integrate the two smoothstep ramps analytically, independent of frame rate.
function distanceAt(t, startSpeed) {
  const a = 0.29,
    b = 0.39,
    v = (1 - (a * startSpeed) / 2) / (1 - (a + b) / 2);
  const area = (x) => x * x * x * (1 - x / 2);
  if (t < a) return startSpeed * t + (v - startSpeed) * a * area(t / a);
  if (t > 1 - b) return 1 - b * v * area((1 - t) / b);
  return (a * (v + startSpeed)) / 2 + (t - a) * v;
}
function leg(path, from, i) {
  const to = path.high === i ? 1 : 0;
  return { path, from, to, length: Math.abs(to - from) * path.ms };
}
function ride(i, push, focus) {
  const old = trip.run;
  cancelAnimationFrame(trip.frame);
  if (motion.matches || (!old && i === trip.at)) {
    snap(i, push, focus);
    return;
  }
  let segments = [],
    speed = 0;
  if (old) {
    const { path, value, velocity } = old;
    const same = i === path.low || i === path.high;
    // When retargeting a third scene keep the current pose, pass through
    // the nearest shared endpoint and brake only at the new destination.
    const via = same ? i : value < 0.5 ? path.low : path.high;
    segments.push(leg(path, value, via));
    if (!same) segments.push(leg(pathFor(via, i), Number(via > i), i));
    speed = Math.abs(velocity) * (Math.sign(velocity) === Math.sign(segments[0].to - value) ? 1 : 0.55);
  } else segments.push(leg(pathFor(trip.at, i), Number(trip.at > i), i));
  const length = segments.reduce((sum, l) => sum + l.length, 0);
  if (length < 12) {
    snap(i, push, focus);
    return;
  }
  const duration = Math.min(1110, Math.max(125, length));
  const initial = clamp((speed * duration) / length, 0, 1.3);
  const start = performance.now();
  const run = (trip.run = { path: segments[0].path, value: segments[0].from, velocity: 0, push, focus });
  stagePath(run.path);
  paint(run.path, run.value);
  let last = start,
    prior = 0;
  function frameAt(now) {
    const u = clamp((now - start) / duration);
    const d = length * distanceAt(u, initial);
    let segment = segments[0],
      offset = d;
    if (segments.length === 2 && d >= segment.length) {
      offset -= segment.length;
      segment = segments[1];
    }
    if (segment.path !== run.path) {
      run.path = segment.path;
      stagePath(run.path);
    }
    const sign = Math.sign(segment.to - segment.from);
    run.value = u === 1 ? segment.to : clamp(segment.from + (sign * offset) / run.path.ms);
    run.velocity = (sign * (d - prior)) / Math.max(1, now - last);
    last = now;
    prior = d;
    paint(run.path, run.value);
    if (u === 1) finish(i, run.push, run.focus);
    else trip.frame = requestAnimationFrame(frameAt);
  }
  trip.frame = requestAnimationFrame(frameAt);
}
function jump(i, push = true, focus = false) {
  if (i < 0 || !data[i]) return;
  if (modal.open) modal.close();
  if (i === trip.target) {
    if (!push && trip.run) trip.run.push = false;
    return;
  }
  const ticket = ++trip.ticket;
  trip.target = i;
  const old = trip.run;
  if (old) cancelAnimationFrame(trip.frame);
  const needs = old ? [old.path.low, old.path.high] : [trip.at];
  prepare(...needs, i).then(() => {
    if (ticket !== trip.ticket) return;
    ride(i, push, focus);
  });
}
const blocked = () => modal.open;
function step(delta) {
  const run = trip.run;
  if (run?.path.name === 'dawn' && trip.target !== 1) {
    jump(delta === 1 ? 2 : 0);
    return;
  }
  jump(clamp(trip.target + delta, 0, 2));
}
function restore() {
  const i = route();
  if (i < 0) return;
  if (modal.open) modal.close();
  if (trip.at === i && !trip.run && trip.target === i) return;
  ++trip.ticket;
  trip.target = i;
  cancelAnimationFrame(trip.frame);
  prepare(i);
  snap(i);
}
addEventListener('popstate', restore);
addEventListener('hashchange', restore);
addEventListener('pageshow', (e) => {
  if (e.persisted) restore();
});
motion.addEventListener('change', () => {
  if (motion.matches && trip.run) restore();
});
portraitMode.addEventListener('change', () => {
  if (trip.run) paint(trip.run.path, trip.run.value);
  else if (trip.at >= 0) paint(pathFor(trip.at === 0 ? 1 : trip.at - 1, trip.at), Number(trip.at !== 0));
});
document.addEventListener('click', (e) => {
  const link = e.target.closest('a,button');
  if (!link || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (link.classList.contains('mobile-menu')) {
    showBox('Project Altiora', sections(true));
  } else if (link.dataset.list) {
    e.preventDefault();
    const s = data.find((item) => item.id === link.dataset.list);
    showBox(
      s.title,
      programmes[s.id].map((p) => pageLink(p.url, text(p.title) + ne)).join(''),
    );
  } else if (link.dataset.to != null) {
    e.preventDefault();
    jump(Number(link.dataset.to), true, e.detail === 0 || !!link.closest('.directions,dialog'));
  }
});
addEventListener('keydown', (e) => {
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.defaultPrevented ||
    blocked() ||
    e.target.closest('input,select,textarea,button,[contenteditable=true]')
  )
    return;
  const keys = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 };
  const delta = e.key === ' ' && !e.target.closest('a') ? (e.shiftKey ? -1 : 1) : keys[e.key];
  if (delta || e.key === 'Home' || e.key === 'End') {
    e.preventDefault();
    if (e.repeat) return;
    if (delta) step(delta);
    else jump(e.key === 'Home' ? 0 : 2);
  }
});

// A wheel transaction owns a single step. Fresh intent is a reversal,
// a new burst after silence or renewed acceleration following a decaying tail.
// No timer blocks clicks, touch, keys or a second distinct wheel gesture.
const wheel = { time: -Infinity, dir: 0, sum: 0, spent: false, peak: 0, last: 0 };
frame.addEventListener(
  'wheel',
  (e) => {
    if (e.ctrlKey || e.metaKey || e.defaultPrevented || blocked()) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    const delta = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * unit;
    if (!delta) return;
    const dir = Math.sign(delta),
      value = Math.abs(delta),
      gap = e.timeStamp - wheel.time;
    const changed = dir !== wheel.dir;
    const renewed = wheel.last < wheel.peak * 0.45 && value > Math.max(12, wheel.last * 2.5);
    if (changed || gap > 145 || renewed || (gap > 75 && value >= 48 && value >= wheel.last)) {
      wheel.sum = 0;
      wheel.spent = false;
      wheel.peak = 0;
    }
    wheel.dir = dir;
    wheel.time = e.timeStamp;
    wheel.last = value;
    wheel.peak = Math.max(wheel.peak, value);
    if (wheel.spent) return;
    wheel.sum += value;
    if (wheel.sum >= (e.deltaMode ? 16 : 25)) {
      wheel.spent = true;
      step(dir);
    }
  },
  { passive: true },
);

let touch;
frame.addEventListener(
  'touchstart',
  (e) => {
    touch = !blocked() && e.touches.length === 1 ? e.touches[0] : null;
  },
  { passive: true },
);
frame.addEventListener(
  'touchcancel',
  () => {
    touch = null;
  },
  { passive: true },
);
frame.addEventListener(
  'touchmove',
  (e) => {
    if (!touch || e.touches.length !== 1 || blocked()) {
      touch = null;
      return;
    }
    const x = touch.clientX - e.touches[0].clientX,
      y = touch.clientY - e.touches[0].clientY;
    const d = Math.abs(x) > Math.abs(y) ? x : y;
    if (Math.abs(d) < 36) return;
    touch = null;
    step(Math.sign(d));
  },
  { passive: true },
);

restore();
