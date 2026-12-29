const assert = require('node:assert/strict');
const fs = require('node:fs');
try { require.resolve('playwright'); } catch { process.exit(77); }
const { chromium } = require('playwright');
const { follow, loaded } = require('./film_ready.js');
const executablePath = [chromium.executablePath(), '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
if (!executablePath) process.exit(77);

const [, , url, only] = process.argv;
const copy = JSON.parse(fs.readFileSync(__dirname + '/../content/home.json', 'utf8'));
const NAMES = ['hero', 'health', 'knowledge', 'opportunity'];
const REST = [0, 1.35, 3.35, 6, 7.25];
const plain = (s) => s.replace(/\*/g, '').replace(/\s+/g, ' ').trim();

const fresh = async (browser, options, drawn = true) => {
  const page = await (await browser.newContext(options)).newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  if (!drawn) await page.addInitScript(() => { WebGL2RenderingContext.prototype.drawArrays = () => {}; });
  await follow(page);
  return page;
};

async function open(browser, options = {}, path = '', film = true) {
  const page = await fresh(browser, { viewport: { width: 1280, height: 720 }, ...options });
  page.on('request', (r) => { if (!r.url().startsWith(url) && !/^(blob|data):/.test(r.url())) page.errors.push('outside request ' + r.url()); });
  page.on('response', (r) => { if (r.status() >= 400) page.errors.push(r.status() + ' ' + r.url()); });
  await page.goto(url + path);
  if (film) await page.evaluate(() => dispatchEvent(new Event('pointermove')));
  if (film) await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
  return page;
}
const quick = async (browser, path = '', options = {}) => {
  const page = await fresh(browser, { viewport: { width: 1100, height: 640 }, ...options }, false);
  await page.goto(url + path);
  if (!options.hasTouch) await page.mouse.move(400, 300);
  await page.evaluate(() => dispatchEvent(new Event('pointermove')));
  await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
  await page.keyboard.press('Shift');
  await loaded(page);
  return page;
};
const sized = async (page, width, height) => {
  await page.evaluate(() => { window.taken = new Promise((ok) => addEventListener('resize', () => requestAnimationFrame(() => requestAnimationFrame(ok)), { once: true })); });
  await page.setViewportSize({ width, height });
  await page.evaluate(() => window.taken);
};
const place = (page) => page.evaluate(() => scrollY / document.querySelector('.stage').offsetHeight);
const passes = (page, y, wrong) => page.waitForFunction((y) => scrollY / document.querySelector('.stage').offsetHeight > y, y, { timeout: 8000 }).catch(() => assert.fail(wrong));
const LAYER = /assets\/((?:sky|sea|deck)(?:-narrow)?|person|ranges|mountain|cloud[ab]|earth\d)\.[0-9a-f]+\.webp$/;
const SCREENS = [['', { viewport: { width: 1440, height: 900 } }], ['-narrow', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]];
const cut = (list, narrow) => list.split(' ').filter(Boolean).map((n) => (/^(sky|sea|deck)$/.test(n) ? n + narrow : n)).sort();
const watched = async (browser, options) => {
  const page = await fresh(browser, options, false);
  page.layers = [];
  page.on('request', (r) => { const m = r.url().match(LAYER); if (m) page.layers.push(m[1]); });
  page.brought = async (wanted, what, after = 1500) => {
    for (let i = 0; i < 300 && page.layers.length < wanted.length; i++) await page.waitForTimeout(100);
    await page.waitForTimeout(after);
    assert.deepEqual([...page.layers].sort(), wanted, what);
    page.layers.length = 0;
  };
  return page;
};
const shown = (page) => page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
const at = async (page, i, timeout = 20000) => {
  try {
    await page.waitForFunction(([y, i]) => {
      const words = [...document.querySelectorAll('.scene .words')].map((w) => +(w.style.opacity || 1));
      return Math.abs(scrollY / document.querySelector('.stage').offsetHeight - y) < .002 && words.every((o, j) => o === (i === j ? 1 : 0));
    }, [REST[i], i], { timeout });
  } catch (e) {
    const now = await page.evaluate(() => ({ at: scrollY / document.querySelector('.stage').offsetHeight, words: [...document.querySelectorAll('.scene .words')].map((w) => w.style.opacity), root: document.documentElement.className, ...document.documentElement.dataset }));
    throw new Error('stage ' + i + ' is not reached: ' + JSON.stringify([now, page.errors]) + ' ' + e.stack);
  }
};
const boxes = (page) => page.evaluate(() => JSON.stringify([...document.querySelectorAll('.scene .words *')].map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10); })));
const turn = async (page, turns) => {
  const cdp = page.cdp = page.cdp || await page.context().newCDPSession(page), start = Date.now(), sent = [];
  for (const [deltaY, when] of turns) {
    const early = start + when - Date.now();
    if (early > 0) await page.waitForTimeout(early);
    sent.push(cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 400, y: 300, deltaX: 0, deltaY, ...page.hand, timestamp: (start + when) / 1000 }));
  }
  await Promise.all(sent);
};
const wheel = (page, by, n = 4, gap = 50) => turn(page, Array.from({ length: n }, (_, i) => [by, i * gap]));
const spin = (page, by, n) => wheel(page, by, n, 16);
const flick = (page, peak, fade) => {
  const way = Math.sign(peak), sizes = [.02, .1, .3, .6, .9, 1].map((v) => v * Math.abs(peak));
  while (sizes[sizes.length - 1] > 1) sizes.push(sizes[sizes.length - 1] * fade);
  return turn(page, sizes.map((v, i) => [way * Math.max(1, Math.round(v)), i * 16]));
};
const stays = async (page, i, what) => {
  const words = i < 4 ? i : 3;
  await page.waitForFunction(([y, i]) => Math.abs(scrollY / document.querySelector('.stage').offsetHeight - y) < .003 && +document.querySelectorAll('.scene .words')[i].style.opacity === 1, [REST[i], words], { timeout: 6000 })
    .catch(async () => assert.fail(`${what} should end at stage ${i}, not ${(await place(page)).toFixed(2)} screens down`));
  for (let n = 0; n < 6; n++) {
    await page.waitForTimeout(150);
    assert.ok(Math.abs(await place(page) - REST[i]) < .003, `${what} went on past stage ${i} to ${(await place(page)).toFixed(2)} screens`);
  }
};
const look = async (page) => {
  const shot = (await page.locator('.stage').screenshot()).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image(), small = document.createElement('canvas');
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    small.width = small.height = 6;
    const pen = small.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(image, 0, 0, 6, 6);
    return [...pen.getImageData(0, 0, 6, 6).data];
  }, shot);
};
const fingers = async (page) => {
  const finger = await page.context().newCDPSession(page);
  return async (from, to = from, pause = 0, x = 195) => {
    const touch = (type, y) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y }] });
    await touch('touchStart', from);
    for (let i = 1; i <= 8 && to !== from; i++) {
      await touch('touchMove', from + (to - from) * i / 8);
      await page.waitForTimeout(14);
    }
    if (pause) await page.waitForTimeout(pause);
    await touch('touchEnd');
  };
};
const record = (page) => page.evaluate(() => {
  window.path = [];
  const tick = (now) => { path.push([scrollY, ...[...document.querySelectorAll('.scene .words')].map((w) => +w.style.opacity), now]); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});

const checks = {
  async scrolling(browser) {
    const page = await open(browser);
    const still = await boxes(page);
    await page.mouse.move(640, 400);
    await at(page, 0);
    for (const i of [1, 2, 3]) {
      await page.waitForTimeout(650);
      await wheel(page, 100);
      await page.waitForTimeout(500);
      assert.equal(await boxes(page), still, 'text moved while the picture did');
      await at(page, i);
      assert.equal(await page.locator('.nav a[aria-current]').innerText(), copy.scenes ? copy.scenes[NAMES[i]].label : NAMES[i][0].toUpperCase() + NAMES[i].slice(1));
    }
    await loaded(page);
    for (let n = 0, was = null, still = false; !still; n++) {
      assert.ok(n < 12, 'the settled frame is not still');
      const now = await page.locator('.stage').screenshot();
      still = !!was && was.equals(now);
      was = now;
      await page.waitForTimeout(400);
    }
    for (const i of [2, 1, 0]) {
      await page.waitForTimeout(650);
      await wheel(page, -100);
      await at(page, i);
      assert.equal(await boxes(page), still);
    }
    assert.equal(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), 0);
    assert.deepEqual(page.errors, []);
  },

  async locked(browser) {
    const page = await quick(browser);
    await spin(page, 600, 60);
    await stays(page, 1, 'a hard spin');
    await flick(page, 90, .97);
    await stays(page, 2, 'a flick with a long tail');
    await wheel(page, 4, 1);
    await stays(page, 3, 'one small notch');
    await flick(page, -120, .97);
    await stays(page, 2, 'a hard flick back');
    await wheel(page, -100, 9, 120);
    await stays(page, 1, 'a wheel turned steadily back');
    await wheel(page, 100, 5, 450);
    await stays(page, 2, 'a wheel turned one slow notch after another');
    await wheel(page, -100, 1);
    await stays(page, 1, 'a notch back');
    await page.evaluate(() => {
      window.zoomed = null;
      addEventListener('wheel', (e) => { zoomed = e.defaultPrevented; }, { passive: true });
      dispatchEvent(new WheelEvent('wheel', { deltaY: 100, ctrlKey: true, cancelable: true, bubbles: true }));
    });
    assert.equal(await page.evaluate(() => zoomed), false, 'zooming with the wheel is blocked');
    await stays(page, 1, 'zooming');
    assert.deepEqual(page.errors, []);
  },

  async through(browser) {
    const page = await quick(browser, '#opportunity');
    await spin(page, 600, 50);
    await stays(page, 4, 'a hard spin at Opportunity');
    await wheel(page, 100, 3);
    await passes(page, REST[4] + .1, 'the letter does not scroll by itself');
    const inside = await place(page);
    await wheel(page, 100, 6);
    await passes(page, inside + .3, 'the page under the film is not free');
    await spin(page, -600, 40);
    await stays(page, 3, 'a hard spin up from inside the page');
    await flick(page, 60, .95);
    await stays(page, 4, 'a flick down from Opportunity');
    await wheel(page, -100, 1);
    await stays(page, 3, 'one notch up from the letter');
    await page.evaluate(async () => {
      const stage = document.querySelector('.stage'), to = (v) => scrollTo(0, stage.parentNode.offsetTop + v * stage.offsetHeight), wait = (ms) => new Promise((go) => setTimeout(go, ms));
      const turn = (cancelable, timeStamp) => stage.dispatchEvent(Object.defineProperty(new WheelEvent('wheel', { deltaY: -600, bubbles: true, cancelable }), 'timeStamp', { value: timeStamp }));
      to(8.5);
      await wait(1500);
      const start = performance.now();
      turn(false, start);
      to(5.85);
      await wait(120);
      turn(true, start + 16);
    });
    await stays(page, 3, 'one long spin that began far down the page');
    assert.deepEqual(page.errors, []);
  },

  async outside(browser) {
    const own = await chromium.launch({ executablePath, ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
      const page = await quick(own, '#knowledge');
      const by = (screens) => page.evaluate((n) => scrollBy(0, n * innerHeight), screens);
      await by(1);
      await stays(page, 3, 'a helper that scrolls one page on');
      await by(-1);
      await stays(page, 2, 'a helper that scrolls one page back');
      await by(.05);
      await stays(page, 2, 'a slip');
      const { edge, thumb } = await page.evaluate(() => ({ edge: (innerWidth + document.documentElement.clientWidth) / 2, thumb: (scrollY + innerHeight / 2) / document.documentElement.scrollHeight * innerHeight }));
      assert.ok(edge < 1100, 'no scrollbar to drag');
      await page.mouse.move(edge, thumb);
      await page.mouse.down();
      await page.mouse.move(edge, thumb - 28, { steps: 6 });
      await page.waitForTimeout(700);
      const dragged = await place(page);
      assert.ok(dragged < REST[2] - .3, 'the scrollbar does not move the film');
      await page.waitForTimeout(300);
      assert.ok(Math.abs(await place(page) - dragged) < .003, 'the film pulls the scrollbar away from the hand');
      await page.mouse.up();
      await page.mouse.move(400, 300);
      await stays(page, 1, 'letting go of the scrollbar');
      await page.keyboard.press('End');
      await page.waitForTimeout(400);
      assert.ok(await place(page) > REST[4] + .5, 'End does not reach the end of the page');
      await page.keyboard.press('Home');
      await stays(page, 0, 'Home');
      assert.deepEqual(page.errors, []);
    } finally {
      await own.close();
    }
  },

  async pace(browser) {
    const page = await quick(browser, '#health');
    await record(page);
    const trip = async (start, i) => {
      await page.evaluate(() => { path = []; });
      await start();
      await at(page, i);
      await page.waitForTimeout(200);
      const path = await page.evaluate(() => path);
      const first = path.findIndex((p) => p[0] !== path[0][0]), last = path.findIndex((p) => p[0] === path[path.length - 1][0]);
      const waits = path.slice(first + 3, last - 3).filter((p, k, all) => k && all[k - 1][0] === p[0]).length;
      return { time: path.slice(first + 1, last + 1).reduce((s, p, k) => s + Math.min(100, p[5] - path[first + k][5]), 0), waits };
    };
    const tab = await trip(() => page.locator('.nav a[data-scene="knowledge"]').click(), 2);
    await loaded(page);
    await page.locator('.nav a[data-scene="health"]').click();
    await at(page, 1);
    await page.waitForTimeout(700);
    const hand = await trip(() => wheel(page, 100, 5, 310), 2);
    assert.ok(Math.abs(hand.time - tab.time) < 220, `the wheel takes ${hand.time | 0} ms and a tab ${tab.time | 0} ms`);
    assert.ok(hand.waits < 4, 'the picture stands still on the way: ' + hand.waits);
    await page.locator('.nav a[data-scene="opportunity"]').click();
    await at(page, 3);
    await loaded(page);
    const back = await trip(() => page.locator('.nav a[data-scene="health"]').click(), 1);
    assert.ok(back.time < 1650, `Opportunity to Health takes ${back.time | 0} ms`);
    await page.locator('.nav a[data-scene="opportunity"]').click();
    await at(page, 3);
    await loaded(page);
    const one = await trip(() => wheel(page, -100, 1), 2);
    assert.ok(one.time < back.time, `one stage back takes ${one.time | 0} ms, two take ${back.time | 0} ms`);
    assert.deepEqual(page.errors, []);
  },

  async swiping(browser) {
    const page = await quick(browser, '', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const swipe = await fingers(page);
    await swipe(760, 120);
    await stays(page, 1, 'a long swipe');
    await swipe(500, 430, 2400);
    await stays(page, 2, 'a short swipe with the finger left down');
    await swipe(200, 700);
    await stays(page, 1, 'a swipe back');
    await page.locator('.scene.health .ways a').first().evaluate((a) => a.addEventListener('click', (e) => { e.preventDefault(); window.tapped = true; }));
    await page.locator('.scene.health .ways a').first().tap();
    assert.ok(await page.evaluate(() => window.tapped), 'a tap on a button is lost');
    for (const i of [2, 3, 4]) {
      await swipe(700, 300);
      await stays(page, i, 'swiping on');
    }
    await swipe(300, 700);
    await stays(page, 3, 'a swipe down on the letter');
    await swipe(700, 300);
    await stays(page, 4, 'back to the letter');
    await swipe(700, 200);
    await page.waitForTimeout(900);
    assert.ok(await place(page) > REST[4] + .1, 'the letter does not scroll under a finger');
    assert.deepEqual(page.errors, []);
  },

  async waiting(browser) {
    const slow = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await slow.newPage();
    let open = () => {};
    const gate = new Promise((go) => { open = go; });
    await page.route(/\/(person|mountain|deck|earth\d|clouda|cloudb|aerial|sky[^/]*)\.[0-9a-f]+\.webp/, async (r) => { await gate; await r.continue(); });
    await page.route(/\/still-(?!hero)[a-z]+-wide\.[0-9a-f]+\.webp/, async (r) => { await new Promise((go) => setTimeout(go, 500)); await r.continue(); });
    await page.goto(url);
    await page.evaluate(() => {
      window.blank = [];
      const tick = () => {
        const scene = document.documentElement.dataset.scene, image = scene && document.querySelector('.scene.' + scene + ' .still img');
        if (image && !document.querySelector('.picture').classList.contains('shown') && !(image.complete && image.naturalWidth)) blank.push(scene);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await page.mouse.move(640, 400);
    for (const i of [1, 2, 3]) {
      await wheel(page, 100, 3);
      await page.waitForFunction((n) => {
        const scene = document.querySelector('.scene.' + n), image = scene.querySelector('.still img');
        return +scene.querySelector('.words').style.opacity === 1 && image.checkVisibility() && image.naturalWidth > 0;
      }, NAMES[i], { timeout: 4000 });
      await page.waitForTimeout(800);
    }
    open();
    await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
    assert.ok(Math.abs(await place(page) - REST[3]) < .002, 'the film took over somewhere else');
    assert.deepEqual(await page.evaluate(() => [...new Set(blank)]), [], 'a stage was shown before its picture was there');
    await slow.close();

    const cut = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const poor = await cut.newPage();
    await poor.route('**/earth*', (r) => r.abort());
    await poor.goto(url + '#knowledge');
    await wheel(poor, 100);
    await poor.waitForFunction(() => !document.documentElement.classList.contains('film'), null, { timeout: 45000 });
    const last = poor.locator('.scene.opportunity .words');
    await last.scrollIntoViewIfNeeded();
    assert.ok(await last.isVisible() && await last.evaluate((e) => +getComputedStyle(e).opacity) === 1, 'words missing after a failed download');
  },

  async lighter(browser) {
    const FIRST = { '': 'person sea sky', '#health': 'person sea sky', '#knowledge': 'clouda cloudb mountain ranges sky', '#opportunity': 'earth0' };
    await Promise.all(SCREENS.flatMap(([narrow, options]) => Object.entries(FIRST).map(async ([hash, list]) => {
      const page = await watched(browser, options), where = `${options.viewport.width} ${hash || 'the hero'}`;
      await page.goto(url + hash);
      await page.brought(cut(list, narrow), where + ' brings other pictures before anyone has touched the page', 2500);
      await page.evaluate(() => dispatchEvent(new Event('pointermove')));
      await shown(page);
      await page.brought([], where + ' brings more pictures when a pointer only moves');
      if (hash) return page.context().close();
      for (const [i, more] of [[1, 'mountain ranges'], [2, 'clouda cloudb deck earth0 earth1 earth2 earth3 earth4 earth5 earth6'], [3, '']]) {
        await loaded(page);
        await page.keyboard.press('PageDown');
        await at(page, i);
        assert.equal(await page.evaluate(() => document.documentElement.dataset.scene), undefined, where + ' shows a still picture at stage ' + i);
        await page.brought(cut(more, narrow), where + ' brings other pictures on the way to stage ' + i);
      }
      assert.deepEqual(page.errors, []);
      await page.context().close();
    })));
    for (const options of [{ reducedMotion: 'reduce' }, { saving: true }]) {
      const page = await watched(browser, options.saving ? {} : options);
      if (options.saving) await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }) }));
      await page.goto(url);
      await page.mouse.move(200, 200);
      await wheel(page, 300, 8);
      await page.waitForLoadState('networkidle');
      await page.brought([], 'the film loads for someone who asked for less');
      await page.context().close();
    }
  },

  async again(browser) {
    const page = await watched(browser, SCREENS[0][1]);
    let failed = 0;
    await page.route(/\/mountain\.[0-9a-f]+\.webp/, (r) => (failed++ < 2 ? (failed === 1 ? r.abort() : r.fulfill({ status: 503, body: '' })) : r.continue()));
    await page.goto(url);
    await page.brought(cut('person sea sky', ''), 'the hero needs other pictures');
    await page.mouse.move(400, 300);
    await shown(page);
    await page.keyboard.press('PageDown');
    await at(page, 1);
    await page.brought(cut('mountain mountain mountain ranges', ''), 'a picture that did not arrive is asked for twice more');
    await page.keyboard.press('PageDown');
    await at(page, 2);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('film') && !document.documentElement.dataset.scene), true, 'one lost picture ends the film');
    assert.deepEqual(page.errors, []);
    await page.context().close();

    const phone = await watched(browser, SCREENS[1][1]);
    await phone.goto(url);
    await phone.brought(cut('person sea sky', '-narrow'), 'a phone gets other pictures');
    await phone.evaluate(() => dispatchEvent(new Event('pointermove')));
    await shown(phone);
    await phone.setViewportSize({ width: 844, height: 390 });
    await phone.brought([], 'a phone on its side brings pictures of a film it does not show');
    await phone.setViewportSize({ width: 390, height: 844 });
    await phone.brought([], 'a phone turned back brings its pictures again');
    await sized(phone, 844, 390);
    await phone.setViewportSize({ width: 1100, height: 640 });
    await phone.brought(['sea', 'sky'], 'a wider window gets the whole pictures');
    await phone.keyboard.press('PageDown');
    await at(phone, 1);
    await phone.brought(['mountain', 'ranges'], 'the whole pictures come again');
    await phone.setViewportSize({ width: 390, height: 844 });
    await phone.brought([], 'a window made narrow again gets the cut pictures again');
    assert.deepEqual(phone.errors, []);
    await phone.context().close();
  },

  async below(browser) {
    const come = (page, y) => page.evaluate((v) => { const s = document.querySelector('.stage'); scrollTo(0, s.parentNode.offsetTop + v * s.offsetHeight); }, y);
    for (const [narrow, options] of SCREENS) {
      const page = await watched(browser, options), where = ' at ' + options.viewport.width;
      let open;
      const gate = new Promise((go) => (open = go));
      await page.route(LAYER, async (r) => { if (!/\/(person|sea|sky)[.-]/.test(r.request().url())) await gate; await r.continue(); });
      await page.goto(url);
      await page.evaluate(() => dispatchEvent(new Event('pointermove')));
      await shown(page);
      await page.keyboard.press('End');
      await page.waitForTimeout(400);
      assert.ok(await place(page) > REST[4] + .5, 'End does not reach the end of the page' + where);
      await come(page, REST[4]);
      await page.waitForTimeout(300);
      await page.keyboard.press('ArrowUp');
      await at(page, 3, 6000);
      const still = await page.evaluate(() => { const i = document.querySelector('.scene.opportunity .still img'); return i.checkVisibility() && i.naturalWidth > 0 && !document.querySelector('.picture').checkVisibility(); });
      assert.ok(still, 'coming back from below shows no picture of Opportunity' + where);
      open();
      await shown(page);
      await at(page, 3);
      assert.deepEqual(page.errors, []);
      await page.context().close();

      const other = await watched(browser, options);
      await other.route(LAYER, (r) => (/\/(person|sea|sky|earth0)[.-]/.test(r.request().url()) ? r.continue() : undefined));
      await other.goto(url);
      await other.evaluate(() => dispatchEvent(new Event('pointermove')));
      await shown(other);
      await other.keyboard.press('Shift');
      await come(other, REST[3]);
      await at(other, 3, 8000);
      await shown(other);
      assert.deepEqual(other.errors, []);
      await other.context().close();
    }
  },

  async blinking(browser) {
    await Promise.all(SCREENS.flatMap(([, options]) => ['', '#health', '#knowledge', '#opportunity'].map(async (hash) => {
      const page = await (await browser.newContext(options)).newPage();
      await page.addInitScript(() => {
        const gl = WebGL2RenderingContext.prototype, { viewport, bindFramebuffer, fenceSync, getSyncParameter } = gl, asked = new WeakMap();
        const next = window.requestAnimationFrame;
        let wide = 0, own = true, turn = 0, drew = -1;
        window.blinks = window.draws = window.twice = 0;
        window.requestAnimationFrame = (f) => next((t) => { turn++; f(t); });
        gl.viewport = function (...v) { wide = v[2]; viewport.apply(this, v); };
        gl.bindFramebuffer = function (kind, frame) { own = !frame; bindFramebuffer.call(this, kind, frame); };
        gl.fenceSync = function (...v) { const mark = fenceSync.apply(this, v); asked.set(mark, performance.now()); return mark; };
        gl.getSyncParameter = function (mark, name) { return performance.now() - asked.get(mark) < 90 ? this.UNSIGNALED : getSyncParameter.call(this, mark, name); };
        gl.drawArrays = function (kind) {
          if (!own) return;
          if (kind === this.TRIANGLES && wide === this.canvas.width) { if (drew === turn) twice++; drew = turn; }
          const last = wide;
          queueMicrotask(() => { if (last !== wide || !this.canvas.classList.contains('shown')) return; draws++; if (wide < this.canvas.width) blinks++; });
        };
      });
      await page.goto(url + hash);
      await page.evaluate(() => dispatchEvent(new Event('pointermove')));
      await shown(page);
      await page.waitForTimeout(3000);
      const { blinks, draws } = await page.evaluate(() => ({ blinks, draws })), where = `${hash || 'the hero'} opens at ${options.viewport.width}`, on = hash !== '#opportunity';
      assert.ok(draws > 0, 'the film does not draw');
      assert.equal(blinks, 0, `${blinks} empty pictures while ${where}`);
      await page.keyboard.press(on ? 'ArrowDown' : 'ArrowUp');
      await at(page, on ? ['', '#health', '#knowledge'].indexOf(hash) + 1 : 2, 12000);
      await shown(page);
      await page.waitForTimeout(1500);
      assert.equal(await page.evaluate(() => twice), 0, 'one frame draws the picture twice after ' + where);
      await page.context().close();
    })));
  },

  async travelling(browser) {
    for (const [i, name] of [[1, 'health'], [2, 'knowledge'], [3, 'opportunity']]) {
      const link = await open(browser, {}, '#' + name, false);
      await at(link, i, 5000);
      await link.evaluate(() => dispatchEvent(new Event('pointermove')));
      await link.waitForFunction(() => document.querySelector('.picture').classList.contains('shown'), null, { timeout: 45000 });
      const [first, later] = [await look(link), await link.waitForTimeout(2500).then(() => look(link))];
      assert.ok(first.every((v, j) => Math.abs(v - later[j]) < 9), name + ' opened before its pictures were ready');
      await link.context().close();
    }
    const page = await quick(browser, '#opportunity');
    await at(page, 3);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.tone), 'dark');
    await record(page);
    await page.locator('.nav a[data-scene="health"]').click();
    await at(page, 1);
    const path = await page.evaluate(() => path), height = await page.evaluate(() => innerHeight);
    const steps = path.slice(1).map((p, i) => p[0] - path[i][0]);
    assert.ok(Math.max(...steps) <= 0, 'the way back turned round');
    const gaps = steps.map((d, i) => path[i + 1][5] - path[i][5]);
    const speeds = steps.map((d, i) => Math.abs(d) / height / Math.max(16, gaps[i], gaps[i - 1] || 0) * 1000);
    assert.ok(Math.max(...speeds) < 16, 'the way back jumped: ' + Math.max(...speeds).toFixed(1) + ' screens a second');
    assert.ok(path.every((p) => p[3] === 0), 'text of a passed scene showed');
    assert.equal(await page.evaluate(() => location.hash), '#health');
    await page.goBack();
    await at(page, 3);
    await page.goForward();
    await at(page, 1);
    await page.locator('.nav a[data-scene="opportunity"]').click();
    await page.waitForTimeout(700);
    await wheel(page, -40, 3);
    await at(page, 3);
    await page.locator('.brand').click();
    await at(page, 0);
    assert.equal(await page.evaluate(() => location.hash), '');
    assert.deepEqual(page.errors, []);
  },

  async keyboard(browser) {
    const page = await open(browser);
    for (const [name, i] of [['health', 1], ['knowledge', 2], ['opportunity', 3]]) {
      await page.locator('.scene.' + name + ' .words a').first().focus();
      await at(page, i);
    }
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('Home');
    await at(page, 0);
    for (const [key, i] of [['PageDown', 1], ['Space', 2], ['ArrowDown', 3], ['Shift+Space', 2], ['PageUp', 1], ['ArrowUp', 0], ['ArrowDown', 1]]) {
      await page.keyboard.press(key);
      await at(page, i);
    }
    await page.keyboard.down('ArrowDown');
    for (let i = 0; i < 12; i++) {
      await page.keyboard.down('ArrowDown');
      await page.waitForTimeout(40);
    }
    await page.keyboard.up('ArrowDown');
    await at(page, 2);
    await page.waitForTimeout(600);
    await at(page, 2);
    assert.equal(await page.locator('h1').count(), 1);
    const small = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await small.locator('.menu > summary').tap();
    await small.keyboard.press('Escape');
    assert.equal(await small.locator('.menu').evaluate((m) => m.open), false);
    await small.locator('.menu > summary').tap();
    await small.locator('.menu-box a[data-scene="knowledge"]').tap();
    await at(small, 2);
    assert.equal(await small.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual([...page.errors, ...small.errors], []);
  },

  async fits(browser) {
    const page = await quick(browser, '#health', { viewport: { width: 1024, height: 768 }, hasTouch: true });
    const wrong = [];
    if (await page.evaluate(() => document.querySelector('.stage').scrollTop)) wrong.push('a link to a stage scrolls the picture under the header');
    for (const [width, height, still] of [[667, 331, 1], [390, 664], [844, 340, 1], [820, 1180], [320, 568, 1], [1024, 768], [844, 390, 1], [1100, 640], [1366, 650], [390, 844], [1280, 720], [1440, 790], [1440, 900], [1920, 950]]) {
      await sized(page, width, height);
      const { film, bar, found } = await page.evaluate(() => ({
        film: document.documentElement.classList.contains('film'),
        bar: document.querySelector('.bar').getBoundingClientRect().bottom,
        found: [...document.querySelectorAll('.scene')].map((scene) => {
          const top = scene.getBoundingClientRect().top, next = scene.querySelector('.onward');
          const parts = [...scene.querySelectorAll('.words > *,.ways > *')].map((e) => e.getBoundingClientRect());
          return [parts[0].top - top, Math.max(...parts.map((b) => b.bottom)) - top, scene.offsetHeight, next ? next.getBoundingClientRect().top - top : 0];
        }),
      }));
      if (film !== !still) wrong.push(`${width} by ${height} shows the ${film ? 'film' : 'stills'}`);
      found.forEach(([start, end, room, arrow], i) => {
        const where = `${NAMES[i]} at ${width} by ${height}`;
        if (start < bar + 8) wrong.push(`${where} starts ${Math.round(start - bar)} px below the header`);
        if (end > (arrow || room) - 4) wrong.push(`${where} ends ${Math.round(end - (arrow || room))} px below ${arrow ? 'the arrow' : 'the stage'}`);
        if (!film && !arrow && room - end < .36 * width) wrong.push(`${where} leaves ${Math.round(room - end)} px for the picture`);
        if (film && i && width / height < 1.2 && end > .92 * height) wrong.push(`${where} leaves ${Math.round(height - end)} px for the picture`);
        if (i === 1 && width / height > 1.7 && film && end > .73 * height) wrong.push(`${where} crosses the horizon`);
      });
    }
    for (const lang of ['', 'ar/', 'bn/', 'es/', 'fr/', 'hi/', 'id/', 'pt/', 'ru/', 'ur/']) {
      const phone = await fresh(browser, { viewport: { width: 390, height: 844 } });
      await phone.goto(url + lang);
      await phone.evaluate(() => document.fonts.ready);
      for (const height of [664, 844]) {
        await sized(phone, 390, height);
        const alone = await phone.evaluate(() => {
          const node = document.querySelector('.hero .words p:not(.by)').firstChild, text = node.data.trimEnd(), range = document.createRange();
          const last = text.lastIndexOf(' '), before = text.lastIndexOf(' ', last - 1);
          const top = (from, to) => { range.setStart(node, from); range.setEnd(node, to); return range.getBoundingClientRect().top; };
          return top(last + 1, text.length) > top(before + 1, last) + 2 && text.slice(last + 1);
        });
        if (alone) wrong.push(`${lang || 'en/'} at 390 by ${height}: "${alone}" stands alone on the last line of the first sentence`);
      }
      await phone.context().close();
    }
    assert.deepEqual(wrong, []);
    assert.deepEqual(page.errors, []);
  },

  async turning(browser) {
    const upright = { width: 390, height: 844 }, sideways = { width: 844, height: 390 }, hand = { hasTouch: true, isMobile: true };
    const film = (page, on) => page.waitForFunction((on) => document.documentElement.classList.contains('film') === on, on, { timeout: 5000 });
    const middle = (page) => page.evaluate(() => [...document.querySelectorAll('.scene')].findIndex((s) => { const b = s.getBoundingClientRect(); return b.top <= innerHeight / 2 && b.bottom > innerHeight / 2; }));
    const page = await quick(browser, '', { viewport: upright, ...hand }), swipe = await fingers(page);
    for (const i of [1, 2]) {
      await swipe(700, 300);
      await stays(page, i, 'a swipe');
    }
    await page.setViewportSize(sideways);
    await film(page, false);
    assert.equal(await middle(page), 2, 'a phone turned on its side shows another stage');
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.scene')].every((s) => +getComputedStyle(s.querySelector('.words')).opacity === 1 && s.querySelector('.still img').checkVisibility())), 'the still version is not complete');
    await swipe(330, 130);
    await page.waitForTimeout(900);
    const y = await page.evaluate(() => scrollY);
    await swipe(200, 200, 60, 836);
    await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => [scrollY, location.pathname]), [y, new URL(url).pathname], 'a touch throws the still page back');
    await page.evaluate(() => document.querySelector('.scene.opportunity').scrollIntoView());
    await page.waitForTimeout(300);
    await page.setViewportSize(upright);
    await film(page, true);
    await at(page, 3);
    await shown(page);
    await swipe(300, 700);
    await stays(page, 2, 'a swipe after the film came back');

    const below = async (what) => {
      await page.waitForTimeout(300);
      const y = await page.evaluate(() => document.querySelector('.reach h2').getBoundingClientRect().top / innerHeight);
      assert.ok(y > -.2 && y < 1, `${what}, the place on the page is lost: ${y.toFixed(2)}`);
    };
    await page.evaluate(() => document.querySelector('.reach h2').scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(500);
    await below('at first');
    await page.setViewportSize(sideways);
    await film(page, false);
    await below('on its side');
    await page.setViewportSize(upright);
    await film(page, true);
    await below('upright again');
    assert.deepEqual(page.errors, []);
    await page.context().close();

    const side = await watched(browser, { viewport: sideways, ...hand });
    await side.goto(url);
    await (await fingers(side))(330, 130);
    await side.brought([], 'a phone on its side brings pictures of a film it does not show');
    assert.equal(await side.evaluate(() => document.documentElement.classList.contains('film')), false);
    await side.evaluate(() => scrollTo(0, 0));
    await side.waitForTimeout(300);
    await side.setViewportSize(upright);
    await film(side, true);
    await shown(side);
    await at(side, 0);
    assert.deepEqual(side.errors, []);
    await side.context().close();
  },

  async legible(browser) {
    const low = [], jobs = [['', 1440, 900], ['', 390, 664], ['', 1024, 768], ['', 844, 390], ['ar/', 1440, 900], ['ar/', 390, 664], ['fr/', 1366, 650], ['fr/', 1100, 640]].flatMap((job) => NAMES.map((_, i) => [...job, i]));
    const run = async () => {
      for (let job; (job = jobs.shift());) {
        const [lang, width, height, i] = job, page = await fresh(browser, { viewport: { width, height } });
        await page.goto(url + lang + (i ? '#' + NAMES[i] : ''));
        await page.mouse.move(20, 20);
        await page.evaluate(() => dispatchEvent(new Event('pointerdown')));
        const film = await page.evaluate(() => document.documentElement.classList.contains('film'));
        if (film) await shown(page);
        const lines = await page.evaluate((i) => {
          const scene = document.querySelectorAll('.scene')[i];
          if (!document.documentElement.classList.contains('film')) scene.scrollIntoView();
          const style = document.createElement('style');
          style.textContent = '.words,.bar,.skip,.onward{visibility:hidden!important}';
          document.head.append(style);
          return [...scene.querySelectorAll('h1 span,h2,.ask span,.words > p:not(.ask),h3,li,.link')].map((e) => {
            const range = document.createRange();
            range.selectNodeContents(e);
            return { text: e.textContent.trim().slice(0, 40), color: getComputedStyle(e.querySelector('em') || e).color, boxes: [...range.getClientRects()].map((b) => [b.x, b.y, b.width, b.height]) };
          });
        }, i);
        let was = '', now = '';
        for (let n = 0; n < 25 && (now !== was || n < 2); n++) {
          await page.waitForTimeout(film ? 350 : 120);
          was = now;
          now = (await page.screenshot()).toString('base64');
        }
        const found = await page.evaluate(async ([data, lines]) => {
          const image = new Image(), sheet = document.createElement('canvas');
          image.src = 'data:image/png;base64,' + data;
          await image.decode();
          [sheet.width, sheet.height] = [image.width, image.height];
          const pen = sheet.getContext('2d', { willReadFrequently: true });
          pen.drawImage(image, 0, 0);
          const light = (r, g, b) => [r, g, b].map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((sum, v, k) => sum + v * [.2126, .7152, .0722][k], 0);
          return lines.map(({ text, color, boxes }) => {
            const ink = light(...color.match(/[\d.]+/g).map(Number)), seen = [];
            for (const [x, y, w, h] of boxes) {
              if (w < 2 || y + h > image.height) continue;
              const d = pen.getImageData(x, y, w, h).data;
              for (let k = 0; k < d.length; k += 4) {
                const back = light(d[k], d[k + 1], d[k + 2]);
                seen.push((Math.max(back, ink) + .05) / (Math.min(back, ink) + .05));
              }
            }
            return [text, seen.sort((a, b) => a - b)[Math.floor(seen.length / 100)]];
          });
        }, [now, lines]);
        assert.ok(found.length > 2 && found[0][1], 'nothing was measured');
        for (const [text, ratio] of found) if (ratio < 4.5) low.push(`${lang} ${NAMES[i]} at ${width} by ${height}: "${text}" has ${ratio.toFixed(2)}:1`);
        await page.context().close();
      }
    };
    await Promise.all([run(), run(), run(), run()]);
    assert.deepEqual(low, []);
  },

  async people(browser) {
    const page = await quick(browser);
    await page.evaluate(() => document.querySelector('.roster').scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    const list = page.locator('.roster'), rows = list.locator('a'), box = await list.boundingBox();
    const state = () => page.evaluate(() => { const r = document.querySelector('.roster'); return { list: r.scrollTop, room: r.scrollHeight - r.clientHeight, page: scrollY }; });
    const start = await state();
    assert.ok(start.room > 200 && box.height < 640, 'the team is not a scroll: ' + JSON.stringify([start, box]));
    page.hand = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const until = async (reached, what) => {
      const now = await page.waitForFunction(reached, start, { timeout: 5000 }).then(state, state);
      assert.ok(await page.evaluate(reached, start), what + ': ' + JSON.stringify([start, now]));
    };
    await wheel(page, 60, 2);
    await until(() => document.querySelector('.roster').scrollTop > 60, 'the wheel does not scroll the list');
    assert.equal((await state()).page, start.page, 'the page moves together with the list');
    await wheel(page, 400, 8);
    await until(() => { const r = document.querySelector('.roster'); return r.scrollTop > r.scrollHeight - r.clientHeight - 2; }, 'the list does not reach its end');
    await wheel(page, 400, 8);
    await until((s) => scrollY > s.page + 100, 'the page does not go on after the end of the list');
    const names = await rows.allInnerTexts();
    assert.equal(names[0], 'Synthetic Founder');
    assert.equal(new Set(names).size, names.length);
    await rows.nth(0).focus();
    await page.waitForFunction(() => document.querySelector('.roster').scrollTop < 2);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog.profile[open]');
    assert.equal(await page.locator('#profile-title').innerText(), names[1]);
    assert.deepEqual(page.errors, []);
  },

  async tabbing(browser) {
    const page = await quick(browser);
    const seen = () => page.evaluate(() => { const e = document.activeElement, b = e.getBoundingClientRect(), over = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return { what: e.textContent.trim(), inside: !!over && (e.contains(over) || over.contains(e)) }; });
    await page.locator('.scene.opportunity .words a').last().focus();
    await page.waitForTimeout(300);
    await page.keyboard.press('Tab');
    await page.waitForTimeout(1500);
    assert.deepEqual(await seen(), { what: copy.work.title, inside: true }, 'the film pulls the page away from a link below it');
    await page.keyboard.press('Shift+Tab');
    await at(page, 3);
    assert.deepEqual(await seen(), { what: copy.opportunity.link, inside: true });
    assert.deepEqual(page.errors, []);
  },

  async spaced(browser) {
    const css = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
    for (const [width, height, still] of [[1440, 900], [390, 844], [844, 390, true]]) {
      const page = still ? await open(browser, { viewport: { width, height } }, '', false) : await quick(browser, '', { viewport: { width, height } });
      await page.addStyleTag({ content: css });
      await page.waitForTimeout(400);
      const wrong = await page.evaluate(() => {
        const film = document.documentElement.classList.contains('film'), wide = document.documentElement.clientWidth;
        const right = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right; };
        return [...document.querySelectorAll('.scene')].filter((s) => {
          const w = s.querySelector('.words'), next = s.querySelector('.onward');
          return w.offsetTop + w.offsetHeight > (next ? next.offsetTop : film ? innerHeight : s.offsetHeight) || [...w.querySelectorAll('h1,h2,p,a')].some((e) => right(e) > wide);
        }).map((s) => s.className.replace(/ on$/, ''));
      });
      assert.deepEqual(wrong, [], `text with more space is cut off at ${width} by ${height}`);
      await page.locator('.scene.opportunity .button').focus();
      if (await page.evaluate(() => document.documentElement.classList.contains('film'))) await at(page, 3);
      else await page.waitForTimeout(300);
      assert.ok(await page.evaluate(() => { const e = document.activeElement, b = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); }), `the button is out of reach at ${width} by ${height}`);
      await page.keyboard.press('Enter');
      await page.waitForURL('**/opportunities/');
      assert.deepEqual(page.errors, []);
    }
  },

  async letter(browser) {
    for (const path of ['', 'about/', 'ar/', 'ru/about/']) for (const [width, height] of [[1440, 900], [1366, 650], [820, 1180], [390, 844]]) {
      const where = '/' + path + ' at ' + width + ' by ' + height + ': ';
      const page = await open(browser, { viewport: { width, height }, reducedMotion: 'reduce' }, path, false);
      await page.evaluate(() => document.fonts.ready);
      const seen = await page.evaluate(() => {
        const all = (q) => [...document.querySelectorAll('.letter ' + q)], box = (e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; };
        const lines = (e) => { const range = document.createRange(); range.selectNodeContents(e); return [...range.getClientRects()].filter((b) => b.width && b.height).map((b) => ({ left: b.left, right: b.right, top: b.top, bottom: b.bottom })); };
        const css = (q, k) => getComputedStyle(all(q)[0])[k];
        return { rtl: document.dir === 'rtl', wide: document.documentElement.scrollWidth - innerWidth, stamp: box(all('.stamp')[0]), photo: box(all('.photo')[0]),
          sheets: all('.leaf').map((l) => ({ ...box(l), lines: [...l.querySelectorAll('.opening,.ruled p,.farewell,.sign b,.sign>span')].flatMap(lines) })),
          large: parseFloat(css('.opening', 'fontSize')), body: parseFloat(css('.ruled', 'fontSize')), name: lines(all('.sign b')[0]), role: lines(all('.sign>span')[0]),
          ink: [css('.ruled', 'color'), css('.sign b', 'color'), getComputedStyle(all('.sign b')[0].querySelector('span') || all('.sign b')[0]).color] };
      });
      assert.ok(seen.wide <= 0, where + 'the page scrolls sideways');
      assert.equal(seen.sheets.length, 2);
      const [one, two] = seen.sheets;
      assert.ok(two.top < one.bottom - 8 && two.lines[0].top > one.bottom + 8, where + 'the second sheet does not come out from under the first');
      for (const s of seen.sheets) for (const l of s.lines) assert.ok(l.left > s.left + 12 && l.right < s.right - 12 && l.bottom < s.bottom - 16, where + 'words run off the paper ' + JSON.stringify([l, s.left, s.right]));
      for (const l of one.lines) assert.ok(l.right < seen.stamp.left || l.left > seen.stamp.right || l.bottom < seen.stamp.top || l.top > seen.stamp.bottom - 4, where + 'words under the stamp');
      assert.ok(seen.body >= 18.5 && seen.large >= seen.body * 1.3, where + 'type ' + seen.body + ' and ' + seen.large);
      const start = (list) => seen.rtl ? Math.max(...list.map((l) => l.right)) : Math.min(...list.map((l) => l.left));
      assert.ok(Math.abs(start(seen.name) - start(seen.role)) < 3, where + 'the name and the line under it do not line up');
      assert.equal(new Set(seen.ink).size, 1, where + 'the name is not in the colour of the letter: ' + seen.ink.join(' / '));
      if (width < 761) assert.ok(seen.photo.bottom < one.top, where + 'the picture is not above the letter');
      else {
        assert.ok(seen.rtl ? seen.photo.left > Math.max(one.right, two.right) + 12 : seen.photo.right < Math.min(one.left, two.left) - 12, where + 'the picture is not beside the letter');
        const photo = await page.evaluate(() => { const y = document.querySelectorAll('.opening')[1].getBoundingClientRect().top; scrollBy(0, y - innerHeight * .4); const p = document.querySelector('.photo').getBoundingClientRect(); return [p.top - document.querySelector('.bar,.top').getBoundingClientRect().bottom, innerHeight - p.bottom]; });
        assert.ok(photo[0] > 0 && photo[1] > 0, where + 'the picture does not stay beside the second sheet: ' + photo.map(Math.round));
      }
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  },
  async quiet(browser) {
    const page = await open(browser, { reducedMotion: 'reduce' }, '', false);
    const none = await open(browser, { javaScriptEnabled: false }, '', false);
    const plainContext = await browser.newContext();
    await plainContext.addInitScript(() => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) ? null : real.call(this, kind, ...a); }; });
    const flat = await plainContext.newPage();
    await flat.goto(url + '#knowledge');
    for (const p of [page, none, flat]) {
      for (const name of NAMES) {
        const scene = p.locator('.scene.' + name);
        await scene.scrollIntoViewIfNeeded();
        assert.ok(await scene.locator('.words').isVisible(), name);
        const picture = scene.locator('img').first();
        if (p !== none) await p.waitForFunction((n) => document.querySelector('.scene.' + n + ' img').naturalWidth > 0, name);
        assert.ok(await picture.isVisible(), name + ' picture');
      }
    }
    const text = (await page.locator('.reel').innerText()).replace(/\s+/g, ' ');
    const said = (o) => typeof o === 'string' ? [o] : Object.entries(o).filter(([k]) => !/^_|href|link$/.test(k)).flatMap(([, v]) => said(v));
    for (const name of NAMES) for (const line of said((copy.scenes || copy)[name])) if (/ /.test(line)) assert.ok(text.includes(plain(line)), line);
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('film')), false);
    const faces = await page.evaluate(() => ['.brand', '.farewell', '.sign b', '.sign>span'].map((q) => getComputedStyle(document.querySelector(q)).fontFamily));
    await flat.goto(url + 'about/');
    faces.push(...await flat.evaluate(() => ['.farewell', '.sign b', '.sign>span'].map((q) => getComputedStyle(document.querySelector(q)).fontFamily)));
    assert.equal(new Set(faces.map((f) => f.split(',')[0])).size, 1, 'the letter is not signed in the typeface of the name: ' + faces.join(' / '));
    assert.deepEqual([...page.errors, ...none.errors], []);
  },
};

(async () => {
  const browser = await chromium.launch({ executablePath, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    for (const [name, check] of Object.entries(checks)) {
      if (only && only !== name) continue;
      const t = Date.now();
      await check(browser);
      console.log(name, 'ok', ((Date.now() - t) / 1000).toFixed(1) + ' s');
      for (const c of browser.contexts()) await c.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
