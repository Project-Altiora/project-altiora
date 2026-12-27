const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const ramp = (x, a, b) => ease(clamp((x - a) / (b - a)));

function track(...keys) {
  const n = keys.length, h = [], d = [], m = [0];
  for (let i = 0; i < n - 1; i++) {
    h[i] = keys[i + 1][0] - keys[i][0];
    d[i] = (keys[i + 1][1] - keys[i][1]) / h[i];
  }
  for (let i = 1; i < n - 1; i++) {
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1];
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (a + b) / (a / d[i - 1] + b / d[i]);
  }
  m[n - 1] = 0;
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const s = (t - keys[i][0]) / h[i], r = 1 - s;
    return keys[i][1] * (1 + 2 * s) * r * r + m[i] * h[i] * s * r * r + keys[i + 1][1] * s * s * (3 - 2 * s) - m[i + 1] * h[i] * s * s * r;
  };
}

function undo(f, value) {
  let a = 0, b = 6;
  for (let i = 0; i < 26; i++) {
    const m = (a + b) / 2;
    if (f(m) < value) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

const DAWN = [1, .988, .745], GOLD = [1, .985, .62], DUSK = [1, .86, .62];
const LIMB = PLATES.map((p) => [Math.log(p.R), p.c[0], p.c[1] - p.R, p.theta, p.turn]);
const alongLimb = (k) => {
  const keys = LIMB.map((p) => [p[0], k(p)]);
  return track(...keys);
};
const limbX = alongLimb((p) => p[1]), limbTop = alongLimb((p) => p[2]), limbSun = alongLimb((p) => p[3]);
const limbTilt = alongLimb((p) => p[4][0]), limbTurn = alongLimb((p) => p[4][1]);

function rotation(x, y) {
  const a = Math.hypot(x, y);
  if (a < 1e-9) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const c = Math.cos(a), s = Math.sin(a), u = x / a, v = y / a, w = 1 - c;
  return [c + u * u * w, u * v * w, v * s, u * v * w, c + v * v * w, -u * s, -v * s, u * s, c];
}
const transpose = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const times = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]));
const PLATE_TURNS = PLATES.map((p) => rotation(...p.turn));

const growth = track([.42, 14.5], [.52, 10.6], [.6, 9.1], [.7, 8.45], [.8, 7.5], [1, LIMB[0][0]]);
const meets = (k) => 2 + undo((t) => -growth(t), -LIMB[k][0]) - 1e-5;
const SHOTS = [
  ['shore', 0, 1, ['sky', 'sea', 'person']],
  ['restage', 1, 2, ['sky', 'sea', 'person', 'mountain', 'ranges']],
  ['climb', 2, 2.2, ['sky', 'mountain', 'ranges', 'clouda', 'cloudb']],
  ['above', 2.2, 2.57, ['sky', 'mountain', 'clouda', 'cloudb', 'deck']],
  ['deck', 2.57, 2.76, ['deck', 'earth6', 'earth5']],
  ...[6, 5, 4, 3, 2, 1].map((k) => ['orbit', k === 6 ? 2.76 : meets(k), k === 1 ? 3 : meets(k - 1), ['earth' + k, 'earth' + (k - 1)]]),
  ['orbit', 3, 3, ['earth0']],
];
const [, RESTAGE, CLIMB, ABOVE, DECK, ORBIT] = SHOTS.map((shot) => shot[1]);
const NIGHTFALL = 2.205, DEEP = 2.72, ROCK = [1.28, 1.83], STAY = .1;

function berth(width, blocks, floor, wish, most, clear = 18) {
  let best = [0, wish, floor, 0];
  for (let y = 16; y < floor; y += 4) for (let x = 16; x < width; x += 6) {
    const r = Math.min(most, floor - y, x - 16, width - 16 - x, ...blocks.map(([left, top, right, bottom]) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom)) - clear));
    const worth = r - .12 * Math.abs(x - wish);
    if (r > 0 && y > blocks[blocks.length - 1][1] && worth > best[0]) best = [worth, x, y, r];
  }
  return best.slice(1);
}

function direct(width, clear, low) {
  const tall = width < 1296, dx = width - 1920;
  const at = (x, anchor) => (tall ? x : x + anchor * dx);
  const head = low && berth(width, low.blocks.health, low.floor - clamp((low.floor - clear.health - 150) * .5, 0, 130), width * .56, width * .34);
  const bust = low ? head[2] / 315 : tall ? Math.min((1080 - clear.health - 14) / 930, width * 1.03 / 760, 1) : Math.min(1, (.518 * width - 40) / 790);
  const personX = low ? head[0] - 405 * bust : tall ? (width - 744 * bust) / 2 - 12 * bust : width - 790 * bust, stand = low ? head[1] + 620 * bust : 1080;
  const baseX = personX + 400 * bust;
  const neck = [personX + 188 * bust, stand - 328 * bust];
  const shore = neck[1] + 25 * bust;
  const heroSun = [1234 + .643 * dx, 839];
  const rock = tall ? clamp((1080 - clear.knowledge - 24) / 728, width / 1340, 1) : 1;
  const lower = tall ? Math.max(0, clear.knowledge + 24 - 1080 + 728 * rock) : 0;
  const peak = tall ? [width * .36, 1080 - 728 * rock + lower] : [309 + .4 * Math.min(dx, 0), 352];
  const hillsX = tall ? width - 560 : 940 + .4 * Math.min(dx, 0);
  const hills = tall ? 1 : Math.max(1, (width - hillsX) / 740);
  const morning = [peak[0] + 331 * rock, peak[1] + 163 * rock];
  const reaching = (y) => Math.max(rock, (1088 - y) / 728), tower = reaching(tall ? 560 : 540), crest = Math.min(peak[1], 1088 - 728 * tower);
  const summit = tall ? [width * .5, Math.max(560, peak[1] - 24)] : [at(740, .3), 540];
  const ball = low && berth(width, low.blocks.opportunity, low.floor - 14, width * .62, width * .46, 34);
  const world = low ? ball[2] / 396 : tall ? Math.min((1080 - clear.opportunity - 60) / 830, width * .46 / 396, 1) : Math.min(1, (.542 * width - 100) / 792);
  const worldAt = low ? ball.slice(0, 2) : tall ? [width * .56, 1080 - 396 * world - 26] : [width - 40 - 395.661 * world, 670.8725];

  const enter = track([0, tall ? width * 1.12 : 1920 + Math.max(dx, 0) + 60 - personX], [1, 0]);
  const near = track([0, tall ? 1.1 : 1.16], [1, 1]);
  const heroX = track([0, heroSun[0]], [1, neck[0]]), heroY = track([0, heroSun[1] - 6], [1, neck[1]]), sink = track([0, 839], [1, shore]);

  const shrink = track([0, 0], [.08, .03], [.3, 1.05], [.62, 3.55], [.74, 4.9]);
  const base = track([0, stand], [.1, stand + 4], [.32, 985], [.69, summit[1]], [1, peak[1] + 285 * bust * Math.exp(-4.9)]);
  const ridge = track([0, baseX + 30 * bust], [.7, summit[0]], [1, peak[0]]);
  const stone = track([.69, reaching(summit[1])], [1, rock]);
  const depth = track([0, 195], [.13, 290], [.3, 410], [.6, 430], [1, 285]);
  const follow = track([0, 0], [.34, 1]), leave = track([.66, 0], [1, 1]);
  const water = track([0, shore], [.4, shore + 24], [1, 1030]);
  const eclipse = track([.12, 0], [.4, 1], [.72, 1], [.95, 0]);
  const dawnOn = track([.56, 0], [.97, 1]);
  const spread = track([0, 320], [.4, 210], [1, 140]);

  const high = track([.1, 0], [.36, 1]);
  const px = track([0, peak[0]], [.16, peak[0] + 8], [.42, at(tall ? width * .5 : 820, .45)], [.57, at(tall ? width * .56 : 985, .55)]);
  const py = track([0, crest], [.24, tall ? crest + 14 : 492], [.42, tall ? crest + 24 : 604], [.57, 676]);
  const sunk = track([.19, peak[1] - crest], [.26, 0]);
  const scale = track([0, Math.log(rock)], [.12, Math.log(rock)], [.3, Math.log(tower * .52)], [.44, Math.log(.17)], [.57, Math.log(.035)]);
  const foot = track([.12, 1500], [.22, 990], [.3, 850], [.44, 706], [.57, 636]);
  const sunX = track([0, morning[0]], [.4, at(tall ? width * .76 : 965, .55)], [.62, at(tall ? width * .66 : 1181, .6)]);
  const sunY = track([0, morning[1]], [.24, tall ? 590 : 575], [.46, 646], [.6, 650]);
  const bankTop = track([.05, -1500], [.2, -300], [.42, 1130]), bankEnd = track([.012, -60], [.075, 560], [.15, 1080], [.2, 1500], [.4, 2600]);
  const rise = track([.2, .7], [.46, 1], [.78, 1.25]);
  const spreadDeck = track([.2, 1.34], [.5, 1.08], [.6, 1], [.8, .84]);
  const part = track([.56, -.34], [.64, .26], [.757, 1.32]);
  const thin = track([.38, 1], [.6, .42], [.78, .075], [.92, .02]);
  const dark = track([.42, 0], [.74, 1]);
  const flare = track([.46, 0], [.74, 1]);
  const fit = track([.6, 0], [1, 1]);

  const empty = { uPerson: [0, 0, 1, 0], uRanges: [0, 0, 1, 0], uPeak: [0, 0, 1, 0], uLight: [0, 0, 0, 9999], uBank: [0, 0, 0, 0], uDeck: [1, 1, 960, 0], uGlobe: [0, 0, 0, 0], uFlare: [0, 0], stars: 0, drift: [0, 0], globe: null };

  function shoreShot(t) {
    const k = bust * near(t), x = personX + enter(t);
    const sun = [heroX(t), heroY(t)];
    return {
      ...empty, scene: 'shore',
      uSun: sun, uHalo: [1, 320, 1, 1], uSunTint: DAWN,
      uSky: [1234 - sun[0], 0, 1, 0],
      uSea: [sun[0] - 1234, sink(t), 1, 0],
      uPerson: [x, stand - 950 * k, k, t > .001 ? 1 : 0],
    };
  }

  function restage(t) {
    const k = bust * Math.exp(-shrink(t));
    const floor = base(t), c = depth(t) * k;
    const top = [ridge(t), floor - c];
    const foot = top[0] - 30 * k;
    const head = [foot - 22 * k, floor - 610 * k];
    const f = follow(t), l = leave(t), size = Math.exp(-shrink(t)), rocks = stone(t);
    const locked = [mix(neck[0], head[0], f), mix(neck[1], Math.min(head[1] + 10 * f, floor - 12 * Math.min(1, rocks)), f)];
    const sun = [mix(locked[0], top[0] + 331 * rocks, l), mix(locked[1], top[1] + 163 * rocks, l)];
    return {
      ...empty, scene: 'restage',
      uSun: sun, uHalo: [1, spread(t), 1, 1], uSunTint: DAWN,
      uSky: [1234 - sun[0], 0, 1, 0],
      uSea: [sun[0] - 1234, water(t), 1 - ramp(t, .55, .85), 0],
      uRanges: [hillsX, 800 + lower + 150 * (1 - ramp(t, .4, .98)), hills, ramp(t, .45, .9)],
      uPeak: [...top, rocks, 1 - ramp(t, .66, 1)],
      uLight: [dawnOn(t), eclipse(t), eclipse(t), 9999],
      uPerson: [foot - 400 * k, floor - 950 * k, k, clamp((size - .012) / .02)],
    };
  }

  function climb(t, p) {
    const h = high(t), e = flare(t), below = 669, rocks = Math.exp(scale(t)), top = py(t) + sunk(t);
    const warm = {
      ...empty,
      uSun: [sunX(t), sunY(t)],
      uHalo: [1, mix(mix(140, 85, h), 24, e), mix(1, .85, e), 1], uSunTint: DAWN.map((v, i) => mix(mix(v, GOLD[i], h), DUSK[i], e)),
      uSky: [1234 - sunX(t), h, thin(t), dark(t)],
      uSea: [0, below, 0, 0],
      uPeak: [px(t), top, rocks, 0],
      uLight: [1 + t, 0, 0, Math.min(foot(t), top + 690 * rocks)],
      uBank: [bankTop(t), bankEnd(t), t > .012 && t < .42 ? 1 : 0, part(t)],
      uDeck: [spreadDeck(t), rise(t), 960 - 90 * t, 1],
    };
    if (p < ABOVE) return { ...warm, scene: 'climb', uPeak: [px(t), Math.max(top, 1080 - 728 * rocks), rocks, 0], uRanges: [hillsX, 800 + lower + 420 * ramp(t, 0, .3), hills, 1], uLight: [1, 0, 0, 9999] };
    const size = growth(t), R = Math.exp(size), v = fit(t);
    const zoom = mix(1, world, v);
    const middle = [limbX(size), limbTop(size) + R];
    const settled = [worldAt[0] - 1484.339 * world, worldAt[1] - 670.8725 * world];
    const loose = [at(tall ? width * .66 - 1181 : 0, .6), below - limbTop(Infinity)];
    const move = [mix(loose[0], settled[0], v), mix(loose[1], settled[1], v)];
    const globe = [middle[0] * zoom + move[0], middle[1] * zoom + move[1], R * zoom];
    if (p < DECK) return { ...warm, scene: 'above', uGlobe: [...globe, 0] };
    const angle = limbSun(size), sx = R > 5001 ? -Math.PI / 2 + Math.asin((1181 - middle[0]) / R) : angle;
    const low = ramp(t, .57, .74), lift = globe[2] + 19 * (1 - low);
    const sun = [globe[0] + lift * Math.cos(sx), globe[1] + lift * Math.sin(sx)];
    const seen = [mix(sunX(t), sun[0], low), mix(sunY(t), sun[1], low)];
    let i = 0;
    while (i < PLATES.length - 2 && R < PLATES[PLATES.length - 2 - i].R) i++;
    const nearPlate = PLATES.length - 1 - i, farPlate = nearPlate - 1;
    const turn = rotation(limbTilt(size), limbTurn(size) + .035 * (t - 1));
    const back = transpose(turn);
    return {
      ...warm, scene: p < ORBIT ? 'deck' : 'orbit',
      uSun: seen,
      uSea: [0, limbTop(size) * zoom + move[1], 0, 0],
      uGlobe: [...globe, ramp(8.9 - size, 0, .5) * (1 - ramp(8.6 - size, 0, 1.2))],
      uFlare: [low * low, ramp(t, .6, .8)],
      globe: {
        near: nearPlate, far: farPlate,
        blend: 1 - ramp(Math.log(PLATES[nearPlate].R) - size, 0, Math.log(PLATES[nearPlate].R / PLATES[farPlate].R)),
        matrices: [times(PLATE_TURNS[nearPlate], back), times(PLATE_TURNS[farPlate], back)],
      },
      stars: ramp(t, .72, .92), drift: [60 * (1 - v), -40 * (1 - v)],
    };
  }
  const shot = (p) => (p < RESTAGE ? shoreShot(clamp(p)) : p < CLIMB ? restage(p - 1) : climb(clamp(p - 2), p));

  function parting(p, away, [landX, landY, landR]) {
    const s = shot(p), [x, y, r, haze] = s.uGlobe;
    if (s.scene !== 'orbit') return s;
    const on = clamp((away - STAY) / (1 - STAY)), share = on * on * (1 + STAY) / (on + STAY), less = landR / r, size = r * less ** share, left = Math.abs(1 - less) < .001 ? 1 - share : (less ** share - less) / (1 - less), gone = ramp(away, 0, .3);
    const at = [mix(landX, x, left), mix(landY, y, left)], angle = Math.atan2(s.uSun[1] - y, s.uSun[0] - x);
    return {
      ...s,
      uGlobe: [...at, size, haze],
      uSun: [at[0] + size * Math.cos(angle), at[1] + size * Math.sin(angle)],
      uHalo: [size / r, s.uHalo[1], s.uHalo[2] * (1 - gone), 1 - gone],
      uFlare: [s.uFlare[0] * (1 - gone), s.uFlare[1]],
      share, light: ramp(away, 0, .12) * (1 - ramp(r / (395.661 * world), 1.1, 1.6)),
    };
  }
  return (p, away = 0, land) => (away && land ? parting(p, away, land) : shot(p));
}
