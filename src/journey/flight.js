const SKY = { side: 22, top: 30, r: 34 }, TOP = 24, SPARE = 10, HOP = { stamp: 640, sky: 420 };

function createFlight() {
  const stamp = document.querySelector('.stamp'), seal = stamp.querySelector('img'), planet = document.createElement('div'), column = matchMedia('(max-width:760px)');
  const glow = document.createElement('i'), ball = document.createElement('b'), night = new Image(), day = seal.cloneNode(), title = document.createRange();
  const [{ c: middle, R, box: [left, top, wide, high] }] = PLATES;
  let home = 'stamp', room = null, goal = null, hop = null, size = 0, read = 0;
  planet.className = 'planet';
  planet.setAttribute('aria-hidden', 'true');
  ball.append(night, day);
  planet.append(glow, ball);
  document.body.append(planet);
  lent.set(MEDIA.earth0, '');
  for (const [side, v] of Object.entries({ left: left - middle[0] + R, top: top - middle[1] + R, width: wide, height: high })) night.style[side] = v / R * 50 + '%';
  title.selectNodeContents(document.querySelector('.letter h2'));

  const local = ({ x, y, r, turn }) => `translate(${(x - room.stamp.x).toFixed(2)}px,${(y - room.stamp.y).toFixed(2)}px) rotate(${turn.toFixed(4)}rad) scale(${(r / room.stamp.r).toFixed(4)})`;
  const rest = () => (home === 'sky' ? local(room.sky) : '');
  const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function whereabouts() {
    const m = new DOMMatrix(getComputedStyle(seal).transform), { x, y, r } = room.stamp;
    return { x: x + m.e, y: y + m.f, r: r * Math.hypot(m.a, m.b), turn: Math.atan2(m.b, m.a) };
  }

  function measure(top, width, height, head, floor, r) {
    size = 2 * r;
    planet.style.width = planet.style.height = size + 'px';
    const box = stamp.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(stamp, '::before').transform), rtl = root.dir === 'rtl';
    const below = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 - top, r: seal.offsetWidth / 2, turn: Math.atan2(m.b, m.a) };
    const sky = { x: rtl ? SKY.side + SKY.r : width - SKY.side - SKY.r, y: head + SKY.top + SKY.r, r: SKY.r, turn: 0 };
    const near = ({ left, right, bottom }) => {
      const x = mix(sky.x, below.x, clamp((bottom - top + below.r - sky.y) / (below.y - sky.y))), reach = Math.max(sky.r, below.r) + SPARE / 2;
      return rtl ? left < x + reach : right > x - reach;
    };
    room = {
      stamp: below, sky, far: column.matches, high: head, low: height - floor - SPARE,
      free: Math.max(0, ...[...title.getClientRects()].filter(near).map((line) => line.bottom - top)),
    };
    if (!room.far) home = 'stamp';
    if (!hop) seal.style.transform = rest();
  }

  function lodge(place, from = whereabouts()) {
    home = place;
    if (hop) hop.cancel();
    hop = null;
    seal.style.transform = rest();
    const to = room[home], leg = from && [local(from), local(to)];
    if (!from || apart(from, to) < 1) return;
    hop = place === 'sky' && room.free
      ? seal.animate({ transform: [leg[0], leg[0], leg[1], leg[1]], opacity: [1, 0, 0, 1], offset: [0, .4, .4, 1] }, HOP.sky)
      : seal.animate({ transform: leg }, { duration: HOP[place], easing: 'cubic-bezier(.45,.05,.2,1)' });
    hop.onfinish = () => (hop = null);
  }

  function look(y, ready, calmly) {
    if (!room || !room.far || goal || (y === read && !calmly)) return;
    read = y;
    const place = y <= TOP && ready ? 'sky' : y > room.free && room.stamp.y + room.stamp.r - y < room.low ? 'stamp' : home;
    if (place !== home) lodge(place, calmly ? null : undefined);
  }

  function begin(ready, out, y) {
    if (!room) return null;
    if (out && room.far) lodge(ready ? 'sky' : 'stamp', null);
    const to = out ? room[home] : whereabouts(), at = to.y - y;
    if (!ready || ![night, day].every((e) => e.naturalWidth) || at - to.r < room.high || at + to.r > room.low || (room.far && apart(to, room.sky) > SKY.r)) return null;
    goal = to;
    if (hop) hop.cancel();
    hop = null;
    stamp.classList.add('empty');
    return [to.x, at, to.r];
  }

  function fly({ x, y, r, share, light }) {
    planet.style.transform = `translate(${(x - size / 2).toFixed(2)}px,${(y - size / 2).toFixed(2)}px) rotate(${(goal.turn * share).toFixed(4)}rad) scale(${(r / (size / 2)).toFixed(4)})`;
    planet.style.opacity = light;
    day.style.opacity = ramp(share, .02, .62);
    glow.style.opacity = 1 - ramp(share, .1, .9);
  }

  function end(landed) {
    const from = goal;
    goal = null;
    planet.style.opacity = 0;
    stamp.classList.remove('empty');
    if (landed && from) lodge(home, from);
  }

  function prepare() {
    if (night.src) return;
    night.src = lent.get(MEDIA.earth0);
    seal.loading = day.loading = 'eager';
    for (const e of [night, day]) e.decode().catch(() => {});
  }

  function stop() {
    if (hop) hop.cancel();
    hop = goal = room = null;
    home = 'stamp';
    seal.style.transform = '';
    planet.style.opacity = 0;
    stamp.classList.remove('empty');
  }

  return { measure, look, prepare, begin, fly, end, stop };
}
