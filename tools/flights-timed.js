const { cfg, out, expect, visit, run } = require('/home/user/project-altiora/tests/browser_kit');
const { HOLD } = require('/home/user/project-altiora/tests/held_clock');

const PHONE = { hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, DESK = { deviceScaleFactor: 1 };
const COLUMN = [[390, 844], [390, 664], [430, 740], [600, 960], [750, 1000]], WIDE = [[1440, 900], [768, 1024], [1024, 768], [1280, 720], [1920, 1080], [2560, 1300]];

const WATCH = () => {
  const P = WebGL2RenderingContext.prototype, { getUniformLocation, uniform4f, drawArrays } = P, names = new WeakMap();
  P.getUniformLocation = function (program, name) {
    const at = getUniformLocation.call(this, program, name);
    if (at) names.set(at, name);
    return at;
  };
  P.uniform4f = function (at, ...v) {
    if (at && names.get(at) === 'uGlobe') window.globe = v;
    uniform4f.call(this, at, ...v);
  };
  P.drawArrays = function (...v) { if (!window.blind) drawArrays.apply(this, v); };
  const all = (q) => [...document.querySelectorAll(q)];
  const ball = (e, size) => {
    const b = e.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(e).transform);
    return { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2, r: size / 2 * Math.hypot(m.a, m.b) };
  };
  const strength = (e) => { let o = 1; for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o; };
  window.lines = () => {
    const found = [];
    for (const box of all('.scene .words,.letter,.brand')) {
      const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), range = document.createRange();
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.data.trim()) continue;
        range.selectNodeContents(n);
        for (const r of range.getClientRects()) found.push({ e: n.parentElement, text: n.data.trim().slice(0, 24), left: r.left, right: r.right, top: r.top + r.height * .16, bottom: r.bottom - r.height * .16, page: !!box.closest('.page'), home: document.querySelector('.page').getBoundingClientRect().top });
      }
    }
    return found;
  };
  window.read = (list) => {
    const planet = document.querySelector('.planet'), seal = document.querySelector('.stamp img'), S = document.querySelector('.scene').offsetHeight, top = document.querySelector('.page').getBoundingClientRect().top;
    const at = { top, planet: { ...ball(planet, planet.offsetWidth), on: +getComputedStyle(planet).opacity }, seal: { ...ball(seal, seal.offsetWidth), on: strength(seal) } };
    at.film = window.globe && { x: globe[0] * S / 1080, y: globe[1] * S / 1080, r: globe[2] * S / 1080 };
    at.crossed = [];
    for (const who of ['planet', 'seal']) {
      const { x, y, r, on } = at[who];
      if (on < .3) continue;
      for (const l of list) {
        const move = l.page ? top - l.home : 0;
        if (l.bottom + move < 0 || l.top + move > innerHeight) continue;
        const dx = Math.max(l.left - x, 0, x - l.right), dy = Math.max(l.top + move - y, 0, y - l.bottom - move);
        if (Math.hypot(dx, dy) < r - 1.5 && strength(l.e) > .3) at.crossed.push(who + ' over "' + l.text + '"');
      }
    }
    return at;
  };
  window.film = (ms) => {
    const list = lines(), seen = [];
    for (let t = 0; t < ms; t += 1000 / 60) { pass(1000 / 60); seen.push(read(list)); }
    return seen;
  };
  window.hop = (steps) => {
    const seal = document.querySelector('.stamp img'), list = lines(), move = seal.getAnimations()[0], seen = [];
    if (!move) return null;
    const long = move.effect.getComputedTiming().duration;
    move.pause();
    for (let i = 0; i < steps; i++) { move.currentTime = long * i / steps; seen.push(read(list)); }
    move.finish();
    seen.push(read(list));
    return { long, seen };
  };
};

async function open(browser, path, [width, height], { name = '', ...context } = {}) {
  const v = await visit(browser, { width, name, allowed: [[503, '/api/']], options: { height, context: { ...(width < 700 ? PHONE : DESK), ...context } } });
  await v.ctx.addInitScript(HOLD);
  await v.ctx.addInitScript(WATCH);
  await v.page.goto(cfg.base + path, { waitUntil: 'load' });
  return v;
}
const ready = async (page) => {
  await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene && document.querySelector('.planet').offsetWidth && document.querySelector('.planet img').naturalWidth && document.querySelector('.stamp img').complete, null, { timeout: 30000 });
  await rest(page);
};
const rest = (page) => page.evaluate(() => new Promise((go) => { let n = 0, was = ''; const tick = () => { const now = JSON.stringify([scrollY, document.querySelector('.page').getBoundingClientRect().top, window.globe]); n = now === was ? n + 1 : 0; was = now; n > 5 ? go() : requestAnimationFrame(tick); }; tick(); }));
const apart = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.r - b.r));
const say = ({ x, y, r }) => [x, y, r].map((v) => Math.round(v * 10) / 10).join(', ');

function judge(seen, what, { out: leaving, far, height }) {
  const flying = seen.filter((f) => f.planet.on > 0);
  expect(flying.length > 8, `${what}: the planet does not fly`);
  expect(flying.some((f) => f.planet.on > .99), `${what}: it never comes out of the film`);
  for (const f of flying) {
    expect(apart(f.planet, f.film) < .8, `${what}: there are two planets, ${say(f.planet)} and ${say(f.film)}`);
    expect(!f.seal.on, `${what}: the stamp shows a second one during the flight`);
  }
  const crossed = [...new Set(seen.flatMap((f) => f.crossed))];
  expect(!crossed.length, `${what}: ${crossed.slice(0, 4).join(', ')}`);
  for (let i = 1; i < flying.length; i++) {
    const [a, b] = [flying[i - 1].planet, flying[i].planet], step = Math.hypot(a.x - b.x, a.y - b.y);
    expect(step < height * .2, `${what}: it jumps ${Math.round(step)} px`);
    expect(leaving ? b.r <= a.r + .01 : b.r >= a.r - .01, `${what}: it grows and shrinks on the way`);
  }
  const last = seen[seen.length - 1], from = flying[leaving ? flying.length - 1 : 0].planet;
  expect(!last.planet.on, `${what}: the flying planet stays on the page`);
  if (leaving) {
    expect(last.seal.on === 1 && apart(last.seal, from) < 3, `${what}: it does not land where it flew to: ${say(last.seal)} after ${say(from)}`);
    if (far) expect(last.seal.y < 140, `${what}: it does not wait in the sky`);
  }
}

async function flights(browser) {
  const jobs = [['/', COLUMN], ['/', WIDE], ['/ar/', [COLUMN[1], COLUMN[0], WIDE[0], WIDE[2]]], ['/ru/', [COLUMN[1], WIDE[0], WIDE[1], WIDE[3]]], ['/bn/', [COLUMN[1], WIDE[0], WIDE[2]]], ['/es/', [COLUMN[2], WIDE[1], WIDE[3]]]];
  await Promise.all([0, 1, 2].map(async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [path, sizes] = job, v = await open(browser, path + '#opportunity', sizes[0], { name: `flight${path}` }), { page } = v;
      for (const [width, height] of sizes) await v.step(`flies out and back at ${width} by ${height}`, async () => {
        const t0 = Date.now(), lap = (w) => console.error(path, width, height, w, Date.now() - t0);
        await page.setViewportSize({ width, height });
        await ready(page); lap('ready');
        await page.evaluate(() => { window.blind = true; return hold(); });
        const far = width <= 760;
        lap('held');
        for (const [key, leaving] of [['ArrowDown', true], ['ArrowUp', false]]) {
          await page.keyboard.press(key);
          judge(await page.evaluate(() => film(900)), leaving ? 'out' : 'back', { out: leaving, far, height });
        }
        lap('flown'); await page.evaluate(() => { window.blind = false; });
        await page.reload(); lap('reload');
      });
      await v.close();
    }
  }));
}

const smooth = (seen, what, most) => {
  const on = seen.filter((f) => f.planet.on > 0);
  for (let i = 1; i < on.length; i++) expect(Math.hypot(on[i].planet.x - on[i - 1].planet.x, on[i].planet.y - on[i - 1].planet.y) < most, `${what}: it jumps`);
  for (const f of on) expect(apart(f.planet, f.film) < .8 && !f.seal.on, `${what}: there are two planets`);
};
const sits = async (page, what) => {
  const { at, seal, planet } = await page.evaluate(() => {
    const b = document.querySelector('.stamp').getBoundingClientRect();
    return { ...read([]), at: { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 } };
  });
  expect(seal.on === 1 && Math.hypot(at.x - seal.x, at.y - seal.y) < 1, `${what}: the stamp has no planet, ${say(seal)} (${seal.on}) for ${Math.round(at.x)}, ${Math.round(at.y)}`);
  expect(!planet || !planet.on, `${what}: another planet flies about`);
};

async function turns(browser) {
  await Promise.all([WIDE[0], COLUMN[1]].map(async (size) => {
    const v = await open(browser, '/#opportunity', size, { name: 'turns' }), { page } = v, most = size[1] * .2;
    await v.step('it can be turned round at any moment', async () => {
      await ready(page);
      const start = await page.evaluate(() => { window.blind = true; return hold().then(() => read([]).film); });
      for (const [first, back] of [[50, 1500], [100, 1500], [180, 1500], [300, 1500]]) {
        await page.keyboard.press('ArrowDown');
        const a = await page.evaluate((ms) => film(ms), first);
        await page.keyboard.press('ArrowUp');
        const b = await page.evaluate((ms) => film(ms), back), end = b[b.length - 1];
        smooth([...a, ...b], `turned after ${first} ms`, most);
        expect(!end.planet.on && apart(end.film, start) < .1, `turned after ${first} ms the film does not come to rest: ${say(end.film)} for ${say(start)}`);
      }
      await page.keyboard.press('ArrowDown');
      const seen = await page.evaluate(() => film(120));
      await page.keyboard.press('ArrowUp');
      seen.push(...await page.evaluate(() => film(90)));
      await page.keyboard.press('ArrowDown');
      seen.push(...await page.evaluate(() => film(1500)));
      smooth(seen, 'turned twice', most);
      expect(seen[seen.length - 1].seal.on === 1, 'turned twice it does not land');
    });
    await v.close();
  }));
  const v = await open(browser, '/#opportunity', COLUMN[0], { name: 'finger' }), { page } = v;
  await v.step('it hangs on the finger and flies on when the finger lets go', async () => {
    await ready(page);
    const cdp = await v.ctx.newCDPSession(page), touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 200, y }] });
    await touch('touchStart', 760);
    for (let y = 750; y >= 500; y -= 10) await touch('touchMove', y);
    await rest(page);
    const held = await page.evaluate(() => read(lines()));
    expect(held.planet.on > .9 && apart(held.planet, held.film) < .8, 'the planet does not follow the finger');
    expect(!held.crossed.length, held.crossed.join());
    await page.waitForTimeout(300);
    expect(apart((await page.evaluate(() => read([]))).planet, held.planet) < .1, 'it moves while the finger rests');
    await touch('touchEnd');
    await page.waitForFunction(() => document.documentElement.classList.contains('below'));
    await rest(page);
    const { planet, seal } = await page.evaluate(() => read([]));
    expect(!planet.on && seal.on === 1 && seal.y < 100, 'it does not arrive in the sky');
  });
  await v.close();
}

async function hops(browser) {
  const jobs = ['', 'zh/', 'hi/', 'es/', 'ar/', 'fr/', 'bn/', 'pt/', 'id/', 'ru/', 'ur/'].map((lang, i) => [lang, [[390, 844], [360, 740], [430, 932]][i % 3]]);
  await Promise.all([0, 1, 2].map(async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [lang, size] = job, v = await open(browser, `/${lang}#opportunity`, size, { name: `hop/${lang}` }), { page } = v;
      await v.step('comes down onto the stamp by itself and goes back up', async () => {
        await ready(page);
        await page.keyboard.press('ArrowDown');
        await page.waitForFunction(() => document.documentElement.classList.contains('below'));
        await rest(page);
        const free = await page.evaluate(() => {
          const top = document.querySelector('.page').getBoundingClientRect().top, seal = document.querySelector('.stamp img').getBoundingClientRect(), stamp = document.querySelector('.stamp').getBoundingClientRect(), range = document.createRange();
          range.selectNodeContents(document.querySelector('.letter h2'));
          const left = Math.min(seal.left, stamp.left), right = Math.max(seal.right, stamp.right), bar = document.querySelector('.hold').getBoundingClientRect().top;
          return Math.max(40, stamp.bottom - top - bar + 12, ...[...range.getClientRects()].filter((r) => r.right > left - 6 && r.left < right + 6).map((r) => r.bottom - top + 12));
        });
        for (const [y, way] of [[free, 'down'], [0, 'up']]) {
          await page.evaluate((to) => { scrollTo(0, to); return new Promise((go) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(go)))); }, y);
          const move = await page.evaluate(() => hop(30));
          expect(move, `${way}: nothing moves at ${Math.round(y)}`);
          expect(move.long <= 700, `${way}: it takes ${move.long} ms`);
          const crossed = [...new Set(move.seen.flatMap((f) => f.crossed))];
          expect(!crossed.length, `${way}: ${crossed.join(', ')}`);
          if (way === 'down') await sits(page, way);
          else expect((await page.evaluate(() => read([]))).seal.y < 100, 'it does not go back into the sky');
        }
        await page.emulateMedia({ media: 'print' });
        await sits(page, 'on paper');
        await page.emulateMedia({ media: 'screen' });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(over <= 0, `the page is ${over} px too wide`);
      });
      await v.close();
    }
  }));
}

async function without(browser) {
  for (const [name, size, context] of [['reduce', COLUMN[0], { reducedMotion: 'reduce' }], ['reduce', WIDE[0], { reducedMotion: 'reduce' }], ['noscript', COLUMN[0], { javaScriptEnabled: false }]]) {
    const v = await open(browser, '/', size, { name, ...context }), { page } = v;
    await v.step('the planet is on the stamp', async () => {
      const got = await page.evaluate(() => {
        const img = document.querySelector('.stamp img');
        img.scrollIntoView({ block: 'center' });
        const a = img.getBoundingClientRect(), b = document.querySelector('.stamp').getBoundingClientRect(), fly = document.querySelector('.planet');
        return { off: Math.hypot(a.left + a.right - b.left - b.right, a.top + a.bottom - b.top - b.bottom) / 2, opacity: getComputedStyle(img).opacity, fly: fly ? getComputedStyle(fly).opacity : '0' };
      });
      expect(got.off < 1 && got.opacity === '1' && got.fly === '0', JSON.stringify(got));
    });
    await v.close();
  }
  const v = await open(browser, '/#opportunity', COLUMN[0], { name: 'late' }), { page } = v;
  await page.route(/\/earth0\./, () => {});
  await v.step('without its picture nothing flies and the stamp keeps its planet', async () => {
    await page.reload({ waitUntil: 'commit' });
    await page.waitForFunction(() => document.documentElement.classList.contains('playing') && document.querySelector('.planet').offsetWidth);
    await page.waitForTimeout(1500);
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(() => document.documentElement.classList.contains('below'));
    await rest(page);
    await sits(page, 'at the top');
    await page.evaluate(() => scrollTo(0, 60));
    await rest(page);
    await sits(page, 'further down');
  });
  await v.close();
  const deep = await open(browser, '/', COLUMN[1], { name: 'deep' });
  await deep.step('further down in the page the planet is on the stamp, and it stays there without the film', async () => {
    const { page } = deep;
    await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') || !document.querySelector('.dawn'));
    await page.keyboard.press('End');
    await page.waitForFunction(() => document.documentElement.classList.contains('below') && scrollY > 1000);
    await sits(page, 'after End');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => !document.documentElement.classList.contains('film'));
    await sits(page, 'after the film has given way to the stills');
  });
  await deep.close();
}

run(async (browser) => {
  const v = await open(browser, '/about/', [1440, 900], { name: 'about' });
  await v.step('the stamp on About carries the Earth too', async () => {
    await v.page.locator('.stamp img').scrollIntoViewIfNeeded();
    await v.page.waitForFunction(() => document.querySelector('.stamp img').naturalWidth);
  });
  await v.axe('about');
  await v.close();
  for (const part of cfg.parts) await ({ flights, turns, hops, without })[part](browser);
}, { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

