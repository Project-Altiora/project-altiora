// The controller owns the displayed pose, destination and history commit.
const trip = { at: -1, target: -1, run: null, frame: 0 };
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
// Capture the displayed line poses on interruption. There is only one
// departure and one arrival even when a route passes a third scene.
function lettering(run) {
  const { path, end, goal } = run;
  const dir = Math.sign((path.to - path.from) * (end - run.start));
  const vertical = path.name === 'ascent';
  const exitX = vertical ? 0 : -dir * 24, exitY = vertical ? dir * 22 : 0;
  const last = run.next || path;
  const sign = Math.sign(goal - (goal === last.to ? last.from : last.to));
  const enterX = last.name === 'ascent' ? 0 : sign * 22;
  const enterY = last.name === 'ascent' ? -sign * 19 : 0;
  const originals = lines.flatMap((group, i) => group.map((el, j) => ({
    el, i, j, alpha: Number(el.style.opacity), x: el._x || 0, y: el._y || 0,
  })));
  const promptsAtStart = Number(directions.style.opacity);
  return elapsed => {
    const leave = ramp(elapsed, 0, Math.min(175, run.duration * .16));
    const remaining = run.duration - elapsed;
    const arrival = Math.min(run.duration * .36, 510);
    const enter = ramp(remaining, arrival, 0);
    directions.style.opacity = mix(promptsAtStart, 0, leave) + enter;
    for (const {el, i, j, alpha, x, y} of originals) {
      if (i !== goal && !alpha) continue;
      const arriving = i === goal;
      const amount = arriving ? ramp(remaining, arrival * (1 - .127 * j), arrival * (.16 - .05 * j)) : leave;
      const opacity = mix(alpha, Number(arriving), amount);
      if (el.style.opacity === '0' && !opacity) continue;
      el.style.opacity = opacity;
      el._x = mix(arriving && !alpha ? enterX : x, arriving ? 0 : exitX, amount);
      el._y = mix(arriving && !alpha ? enterY : y, arriving ? 0 : exitY, amount);
      move(el, el._x, el._y);
    }
  };
}
function ride(i, push, focus) {
  if (!w) measure(); // Input can precede the first image decode.
  const old = trip.run;
  cancelAnimationFrame(trip.frame);
  if (motion.matches || (!old && i === trip.at)) {
    finish(i, push, focus);
    return;
  }
  const path = old ? old.path : pathFor(trip.at, i);
  const start = old ? old.value : 0;
  const same = i === path.from || i === path.to;
  const end = same ? Number(i === path.to) : Number(start >= .5);
  const next = same ? null : pathFor(end ? path.to : path.from, i);
  const first = Math.abs(end - start) * path.ms;
  const duration = first + (next ? next.ms : 0);
  if (duration < 1) {
    finish(i, push, focus);
    return;
  }
  const run = trip.run = { path, start, end, next, duration, value: start, goal: i, push, focus };
  const copy = lettering(run);
  if (!old) pose(Math.min(path.from, path.to));
  stagePath(path);
  paint(path, start);
  const begin = performance.now();
  function frameAt(now) {
    const elapsed = clamp(now - begin, 0, duration);
    if (next && elapsed >= first) {
      if (run.path !== next) {
        run.path = next;
        pose(Math.min(next.from, next.to));
        stagePath(next);
      }
      run.value = (elapsed - first) / next.ms;
    } else {
      run.value = mix(start, end, elapsed / first);
    }
    paint(run.path, run.value);
    copy(elapsed);
    if (elapsed >= duration) finish(i, run.push, run.focus);
    else trip.frame = requestAnimationFrame(frameAt);
  }
  trip.frame = requestAnimationFrame(frameAt);
}
function jump(i, push = true, focus = false) {
  if (i < 0 || !data[i]) return;
  if (modal.open) modal.close();
  if (i === trip.target) {
    if (trip.run) {
      trip.run.push = push;
      trip.run.focus ||= focus;
    }
    return;
  }
  trip.target = i;
  prepare(i);
  if (!motion.matches && (i === 1 || trip.at === 1 || trip.run)) ready('aerial');
  // Decode must never cancel a frame. Re-route from the last painted pose
  // synchronously, including history traversal during a running shot.
  ride(i, push, focus);
}
const blocked = () => modal.open;
function step(delta, focus = false) {
  jump(clamp(trip.target + delta, 0, 2), true, focus);
}
function restore() {
  const i = route();
  if (i < 0) return;
  if (trip.at !== -1) return jump(i, false);
  trip.target = i;
  prepare(i);
  // Health starts at the CSS origin. Let the browser lay it out once
  // before reading geometry. Deep links need their offset immediately.
  if (i !== 0) measure();
  finish(i, false, false);
}
addEventListener('popstate', restore);
addEventListener('hashchange', restore);
addEventListener('pageshow', e => {
  if (e.persisted) restore();
});
motion.addEventListener('change', () => {
  if (motion.matches) {
    stopLight();
    const run = trip.run;
    if (run) {
      cancelAnimationFrame(trip.frame);
      finish(run.goal, run.push, run.focus);
    }
  } else neighbours(trip.at);
});
function reframe() {
  if (trip.at < 0) return;
  measure();
  const run = trip.run;
  if (run) {
    pose(Math.min(run.path.from, run.path.to));
    paint(run.path, run.value);
  }
  else pose(trip.at);
}
addEventListener('resize', () => {
  if (w) reframe();
  for (const id of decoding.keys()) ready(id);
});
// Only these two images use the source dimensions to set their lens limits.
for (const id of ['portrait', 'sphere']) images.get(id).addEventListener('load', () => {
  if (w) reframe();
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
    if (delta) step(delta, true);
    else jump(e.key === 'Home' ? 0 : 2, true, true);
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
