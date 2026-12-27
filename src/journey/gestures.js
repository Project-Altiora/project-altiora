function createGestures({ pace = 1000 } = {}) {
  const REAL = 3, SHORT = 160, LONG = 330, APART = 230, TICK = 4.000244140625, RHYTHM = 95, WINDOW = 90, HALF = 450;
  let last = -1e6, stepped = -1e6, way = 0, sum = 0, spent = false, back = 0, events = 0, peak = 0, low = 0, lowest = 0, gaps = [], trail = [], doubt = null, pause = null;
  const total = (list) => list.reduce((s, [, size]) => s + size, 0);
  const heard = (from, to) => total(trail.filter(([t]) => t > from && t <= to));
  const usual = () => (gaps.length ? [...gaps].sort((a, b) => a - b)[gaps.length >> 1] : RHYTHM);
  const speedAt = (time, span = 260) => {
    const long = Math.min(span, time - trail[0][0] + 16);
    return heard(time - long, time) / long;
  };

  function notched() {
    const least = Math.min(...trail.map((e) => e[1]));
    return least >= 30 && trail.every(([, size]) => Math.abs(size / least - Math.round(size / least)) < .02);
  }

  function leftover(before, gap, size) {
    if (events < 3) return false;
    const speed = speedAt(before), due = speed * gap, least = .35 * Math.min(due, speedAt(before, 110) * gap);
    if (notched()) return size > 2.2 * Math.max(...trail.slice(-4).map((e) => e[1])) && size > .6 * due;
    if (size > 2 * due + 3 || (due > 40 ? size < least : gap > LONG)) return false;
    if (due <= 40) doubt = { at: before, speed, sum: 0 };
    return true;
  }

  function begin(to, rhythm = []) {
    way = to;
    sum = events = 0;
    spent = false;
    gaps = rhythm;
    trail = [];
    doubt = pause = null;
  }

  function step(time, what) {
    stepped = time;
    spent = true;
    peak = low = 0;
    return what;
  }

  function again(time, size) {
    begin(way);
    trail = [[time, size]];
    events = 1;
    return step(time, 'push');
  }

  function pushedAgain(time, size) {
    if (doubt) {
      doubt.sum += size;
      if (time - doubt.at > 700) doubt = null;
      else if (doubt.sum > 2 * doubt.speed * (time - doubt.at) + 6) return true;
    }
    if (time - stepped < 180 || notched()) return false;
    if (pause) {
      const { at, speed, first, least } = pause, given = pause.sum += size;
      if (time - at > 190) pause = null;
      else if (given > 24 && (first < least && size >= 1.5 * first || time - stepped > 250 && size !== first && given > 1.35 * speed * (time - at))) return true;
    }
    const speed = heard(time - WINDOW, time) / WINDOW, rose = time - lowest < 170 && low < .45 * peak && speed > .35 && speed > 2.2 * low;
    if (speed > peak) peak = low = speed;
    if (speed <= low) low = speed, lowest = time;
    return rose;
  }

  function goesOn(time) {
    if (time - stepped < pace) return false;
    const half = Math.max(HALF, 3.5 * usual()), from = Math.max(trail[0][0] - 1, time - 3 * half), now = heard(time - half, time);
    return now >= 60 && now >= .75 * heard(from, from + half);
  }

  function hear(time, by) {
    const size = by % 1 && !(by % TICK) ? 100 : Math.abs(by), to = Math.sign(by), before = last, gap = time - before;
    if (!size) return '';
    last = time;
    if (to !== way && gap <= LONG) {
      back += size;
      if (back < REAL) return '';
      begin(to);
      sum = back - size;
    } else if (to !== way || (gap > clamp(2.2 * usual(), SHORT, notched() ? APART : LONG) && !leftover(before, gap, size))) {
      begin(to, events === 1 && to === way && gap <= LONG ? [gap] : []);
    } else if (events) {
      if (events > 3 && gap > Math.max(27, 2.2 * usual())) {
        const speed = speedAt(before, WINDOW);
        pause = { at: before, speed, first: size, least: Math.max(.55 * total(trail.slice(-3)) / 3, .3 * speed * gap), sum: 0 };
      }
      gaps = [...gaps, gap].slice(-5);
    }
    back = 0;
    events++;
    sum += size;
    trail = [...trail.filter(([t]) => t > time - 3600), [time, size]];
    if (!spent) return sum < REAL ? '' : step(time, 'push');
    if (pushedAgain(time, size)) return again(time, size);
    return goesOn(time) ? step(time, 'on') : '';
  }

  return {
    hear,
    rest: (time) => (stepped = time),
    get way() {
      return way;
    },
    get open() {
      return !spent;
    },
  };
}
