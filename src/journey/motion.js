function createMotion({ last = 3, time = () => 1.6, kick = 0.42, from = 0 } = {}) {
  const m = { x: from, v: 0, a: 0, to: from, held: false };
  const pace = () => {
    const away = Math.abs(m.to - m.x), leg = clamp(Math.floor(Math.min(m.x, m.to) + (m.to > m.x ? 0.02 : 0)), 0, last - 1);
    return 8.4 / (time(leg, Math.sign(m.to - m.x)) * (1 + 0.3 * Math.max(0, away - 1)));
  };
  let w = pace();
  m.go = (to) => {
    to = clamp(to, 0, last);
    const way = Math.sign(to - m.x);
    m.held = false;
    m.to = to;
    w = pace();
    if (!way) return;
    if (m.v * way < 0) { m.v *= 0.3; m.a = 0; }
    if (m.v * way < kick) m.v = way * kick;
  };
  m.push = (way) => {
    const heading = Math.sign(m.to - m.x) || way, next = heading === way ? m.to + way : way > 0 ? Math.ceil(m.x) : Math.floor(m.x);
    if (next < 0 || next > last) return false;
    m.go(next);
    return true;
  };
  m.hold = (x, v) => { m.held = true; m.x = x; m.v = v; m.a = 0; };
  m.step = (dt) => {
    if (m.held) return true;
    const e = m.x - m.to;
    if (Math.abs(e) < 2e-4 && Math.abs(m.v) < 2e-3) { m.x = m.to; m.v = m.a = 0; return false; }
    const A = e, B = m.v + w * e, C = (m.a + 2 * w * m.v + w * w * e) / 2, f = Math.exp(-w * dt);
    const y = A + B * dt + C * dt * dt, y1 = B + 2 * C * dt, y2 = 2 * C;
    m.x = m.to + y * f;
    m.v = (y1 - w * y) * f;
    m.a = (y2 - 2 * w * y1 + w * w * y) * f;
    if (m.x < 0 || m.x > last) { m.x = clamp(m.x, 0, last); m.v = m.a = 0; }
    return true;
  };
  return m;
}

function createWheel(push) {
  const LAG = 36, w = { id: 0, t: -1e6, way: 0, flow: 0, floor: 0, peak: 0, gap: 16, last: 0, sum: 0, spent: false, up: 0, since: 0, start: 0, back: 0, raw: 0, drop: 0, first: 0, level: 0, broke: -1e6, n: 0, log: [] };
  const steadily = () => {
    const { log } = w, [now, all] = log[log.length - 1], far = all - Math.min(log.find((p) => now - p[0] <= 700)[1], log[Math.max(0, log.length - 7)][1]);
    const when = (sum) => { const i = log.findIndex((p) => p[1] >= sum), [a, x] = log[i - 1], [b, y] = log[i]; return mix(a, b, (sum - x) / (y - x)); };
    if (all - 2 * far <= log[0][1]) return false;
    const mid = when(all - far);
    return mid - when(all - 2 * far) > 0.92 * (now - mid);
  };
  return (e, state = {}) => {
    const by = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1);
    if (!by) return w.id;
    const t = e.timeStamp, gap = Math.max(0, t - w.t), way = Math.sign(by), size = Math.abs(by), turned = way !== w.way, lines = size / 4.000244140625;
    const legacy = Math.abs(e.wheelDeltaY || 0), notched = e.deltaMode === 1 || (legacy > 0 && legacy % 120 === 0 && Math.abs(legacy - 3 * size) > 1) || (size >= 100 && (size % 100 === 0 || size % 120 === 0)) || (size % 1 !== 0 && Math.abs(lines - Math.round(lines)) < 1e-6);
    if (turned && w.way && gap < 90 && w.back + size < 6) { w.back += size; return w.id; }
    w.back = 0;
    let fresh = turned || gap > Math.max(notched ? 170 : 110, 2.6 * (notched && w.t - w.start > 800 ? Math.max(w.gap, w.last) : w.gap));
    w.flow = (fresh ? 0 : w.flow * Math.exp(-gap / LAG)) + size;
    if (!fresh && !notched && gap >= 6) {
      const raw = size / clamp(gap, 8, 40);
      if (++w.n > 4 && gap > Math.max(26, 2.4 * w.gap)) Object.assign(w, { broke: t, first: size, level: w.raw * w.gap });
      const lift = w.spent && t > w.broke && t - w.broke < 60 && size > 1.4 * w.first + 1 && (w.first < 0.75 * w.level || size > 1.5 * w.level);
      w.drop = raw < 0.5 * w.raw ? w.drop + 1 : 0;
      if (w.drop > 1 && w.spent) { w.flow = w.floor = Math.min(w.floor, size / (1 - Math.exp(-gap / LAG))); w.up = 0; w.drop = 0; w.raw = raw; }
      else if (!w.drop) w.raw = mix(w.raw, raw, 0.5);
      w.up = w.spent && w.flow > 1.42 * w.floor + 5 ? w.up + 1 : 0;
      fresh = w.floor < 0.78 * w.peak && (w.up > 1 || w.flow > 2.1 * w.floor + 9 || (w.up > 0 && gap > Math.max(44, 2.2 * w.gap)));
      if (lift) fresh = true;
      if (!fresh) {
        if (w.flow > w.peak && w.t - w.since < 260) w.peak = w.floor = w.flow;
        w.floor = Math.min(w.floor, w.flow);
      }
    }
    if (fresh) Object.assign(w, { id: w.id + 1, sum: 0, spent: false, up: 0, peak: w.flow, floor: w.flow, since: t, start: t, gap: 16, last: 0, raw: size / 16, drop: 0, broke: -1e6, n: 0, log: [[t, size]] });
    else {
      w.log.push([t, w.log[w.log.length - 1][1] + size]);
      while (t - w.log[1][0] > 4000) w.log.shift();
      if (gap >= 6) { w.gap = mix(w.gap, Math.min(gap, notched ? 160 : 120), 0.3); w.last = gap; }
    }
    Object.assign(w, { t, way });
    w.sum += size;
    if (!w.spent && w.sum >= 3) { w.spent = true; push(way, w.id); return w.id; }
    if (w.spent && state.settled && w.sum > 380 && t - w.since > 700 && (notched ? steadily() : w.flow > 0.55 * w.peak)) { w.sum = 3; w.since = t; push(way, w.id); }
    return w.id;
  };
}

function createThumb(motion, { reach = () => innerHeight * 0.62, last = 3, wake = () => {} } = {}) {
  let f = null;
  const speed = () => {
    const now = f.log[f.log.length - 1], old = f.log.find((p) => now[0] - p[0] < 90) || f.log[0];
    return now[0] > old[0] ? (now[1] - old[1]) / (now[0] - old[0]) * 1000 : 0;
  };
  return {
    down(x, y, t) { f = { x, y, start: y, ours: undefined, log: [[t, y]], from: 0, to: motion.to }; },
    move(x, y, t) {
      if (!f || f.ours === false) return false;
      const dy = f.y - y, dx = Math.abs(f.x - x);
      if (f.ours === undefined) {
        if (Math.abs(dy) < 5 && dx < 5) return false;
        f.ours = Math.abs(dy) >= dx;
        if (!f.ours) return false;
        const x = motion.x, heading = Math.sign(f.to - x);
        Object.assign(f, { y, from: x, log: [[t, y]] });
        f.low = clamp(heading < 0 ? f.to - 1 : Math.ceil(x - 1e-3) - 1, 0, last);
        f.high = clamp(heading > 0 ? f.to + 1 : Math.floor(x + 1e-3) + 1, 0, last);
        return true;
      }
      f.log.push([t, y]);
      if (f.log.length > 12) f.log.shift();
      const want = f.from + dy / reach(), spot = clamp(want, f.low, f.high);
      motion.hold(spot, spot === want ? -speed() / reach() : 0);
      wake();
      return true;
    },
    up(t) {
      if (!f) return;
      const g = f;
      f = null;
      if (!g.ours) return;
      g.log.push([t, g.log[g.log.length - 1][1]]);
      f = g; const v = -speed(); f = null;
      const net = g.start - g.log[g.log.length - 1][1], way = Math.abs(v) > 60 ? Math.sign(v) : Math.sign(net);
      const heading = Math.sign(g.to - g.from);
      let to = way > 0 ? Math.floor(motion.x + 1e-6) + 1 : way < 0 ? Math.ceil(motion.x - 1e-6) - 1 : g.to;
      if (way && way === heading && way * (to - g.to) <= 0) to = g.to + way;
      const keep = clamp(v / reach(), -3.2, 3.2);
      motion.go(clamp(to, g.low, g.high));
      if (keep * Math.sign(motion.to - motion.x) > Math.abs(motion.v)) motion.v = keep;
      wake();
    },
    get on() { return !!f && f.ours === true; },
  };
}
