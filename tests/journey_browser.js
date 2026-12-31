const assert = require('node:assert/strict');
const fs = require('node:fs');
try { require.resolve('playwright'); } catch { process.exit(77); }
const { chromium } = require('playwright');
const { follow, loaded } = require('./film_ready.js');
const executablePath = [chromium.executablePath(), '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
if (!executablePath) process.exit(77);

const [, , url, only] = process.argv;
const copy = JSON.parse(fs.readFileSync(__dirname + '/../content/home.json', 'utf8'));
const NAMES = ['hero', 'health', 'knowledge', 'opportunity'], PLACES = ['the opening', 'Health', 'Knowledge', 'Opportunity', 'the letter'];
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, SIDEWAYS = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const LANGUAGES = ['', 'ar/', 'bn/', 'es/', 'fr/', 'hi/', 'id/', 'pt/', 'ru/', 'ur/', 'zh/'];
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const UNDRAWN = () => { window.drawn = 0; for (const name of ['drawArrays', 'drawElements']) WebGL2RenderingContext.prototype[name] = () => { drawn++; }; };

const hand = (page) => page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
const ready = async (page) => {
  await hand(page);
  await page.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 60000 });
};
async function open(browser, path = '', { drawn = false, film = true, without, init, before, waitUntil, referer, ...options } = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options })).newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('request', (r) => { if (!r.url().startsWith(url) && !/^(blob|data):/.test(r.url())) page.errors.push('outside request ' + r.url()); });
  page.on('response', (r) => { if (r.status() >= 400) page.errors.push(r.status() + ' ' + r.url()); });
  await follow(page);
  if (!drawn) await page.addInitScript(UNDRAWN);
  if (init) await page.addInitScript(init);
  if (without) await page.route(without, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
  if (before) await before(page);
  await page.goto(url + path, { referer, waitUntil });
  if (film) await ready(page);
  return page;
}
const now = (page) => page.evaluate(() => {
  const { motion } = altioraStage;
  return { x: +motion.x.toFixed(3), to: motion.to, y: Math.round(scrollY), words: [...document.querySelectorAll('.scene')].map((s) => +getComputedStyle(s).opacity), at: document.documentElement.dataset.at, address: location.pathname + location.hash };
});
const rests = async (page, stage, what, below = false) => {
  const there = page.waitForFunction(([stage, below]) => {
    const { motion } = altioraStage, words = [...document.querySelectorAll('.scene')].map((s) => +getComputedStyle(s).opacity);
    return motion.x === stage && motion.to === stage && !motion.held && scrollY > 2 === below && words.every((a, n) => a === (n === stage ? 1 : 0));
  }, [stage, below], { timeout: 20000 });
  await there.catch(async () => assert.fail(`${what} should end at ${PLACES[stage]}${below ? ' or below' : ''}, not at ${JSON.stringify(await now(page))}`));
  await page.waitForTimeout(450);
  const late = await now(page);
  assert.ok(late.to === stage && late.y > 2 === below, `${what} does not stay at ${PLACES[stage]}: ${JSON.stringify(late)}`);
};
const heading = async (page, stage, what) => assert.equal((await now(page)).to, stage, what + ': ' + JSON.stringify(await now(page)));
const until = (page, test, value, what) => page.waitForFunction(test, value, { timeout: 15000, polling: 'raf' }).catch(async () => assert.fail(what + ': ' + JSON.stringify(await now(page))));

const turn = async (page, turns) => {
  const cdp = page.cdp = page.cdp || await page.context().newCDPSession(page), start = Date.now(), sent = [];
  for (const [deltaY, when] of turns) {
    const early = start + when - Date.now();
    if (early > 0) await page.waitForTimeout(early);
    sent.push(cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 400, y: 300, deltaX: 0, deltaY, ...page.hand, timestamp: (start + when) / 1000 }));
  }
  await Promise.all(sent);
};
const wheel = (page, by, n = 1, gap = 50) => turn(page, Array.from({ length: n }, (_, i) => [by, i * gap]));
const spin = (page, by, n) => wheel(page, by, n, 16);
const glide = (peak, fade, until = 1e9, start = 0) => {
  const way = Math.sign(peak), sizes = [.02, .1, .3, .6, .9, 1].map((v) => v * Math.abs(peak));
  while (sizes[sizes.length - 1] > 1) sizes.push(sizes[sizes.length - 1] * fade);
  return sizes.map((v, i) => [way * Math.max(1, Math.round(v)), start + i * 16]).filter(([, t]) => t < start + until);
};
const pad = (page, turns) => page.evaluate(async (turns) => {
  const start = performance.now();
  for (const [deltaY, when] of turns) {
    while (performance.now() - start < when) await new Promise((go) => setTimeout(go, 4));
    const e = new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true, clientX: 400, clientY: 300 });
    Object.defineProperties(e, { timeStamp: { value: start + when }, wheelDeltaY: { value: -3 * deltaY } });
    document.elementFromPoint(400, 300).dispatchEvent(e);
  }
}, turns);
const flick = (page, peak, fade) => pad(page, glide(peak, fade));
const fingers = async (page) => {
  const finger = await page.context().newCDPSession(page);
  let clock = Date.now() / 1000;
  return async (from, to = from, { pause = 0, x = 195, steps = 8, held } = {}) => {
    clock = Math.max(clock + .02, Date.now() / 1000);
    const touch = (type, y) => finger.send('Input.dispatchTouchEvent', { type, timestamp: clock, touchPoints: y === undefined ? [] : [{ x, y }] });
    await touch('touchStart', from);
    for (let i = 1; i <= steps && to !== from; i++) {
      clock += .016;
      await touch('touchMove', from + (to - from) * i / steps);
    }
    if (held) await held();
    if (pause) await page.waitForTimeout(pause);
    clock = Math.max(clock + .008 + pause / 1000, held ? Date.now() / 1000 : 0);
    await touch('touchEnd');
  };
};
const press = (page, name) => page.locator(`.nav a[data-scene="${name}"]`).click();
const boxes = (page) => page.evaluate(() => JSON.stringify([...document.querySelectorAll('.scene .words *')].map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10); })));
const clear = (page) => page.evaluate(() => {
  const e = document.activeElement, b = e.getBoundingClientRect(), over = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
  return { what: e.textContent.trim(), clear: !!over && (e.contains(over) || over.contains(e)) };
});

const sized = async (page, width, height) => {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => new Promise((ok) => { let n = 0; const tick = () => (++n > 3 ? ok() : requestAnimationFrame(tick)); requestAnimationFrame(tick); }));
};
const FRAMES = /assets\/film\.[0-9a-f]+\.js/;
const PLATES = { wave: 'wave-lines wave-tone wave-clear wave-warm wave-white', person: 'person-lines person-tone person-skin person-ink face-lines', mountain: 'mountain-lines mountain-tone mountain-clear mountain-warm climber', earth: 'earth-land earth-light' };
const plates = (...names) => names.flatMap((n) => PLATES[n].split(' ')).sort(), ALL = plates('wave', 'person', 'mountain', 'earth');
const watched = (browser, path, { before = () => {}, ...options } = {}) => open(browser, path, { film: false, ...options, before: (page) => {
  Object.assign(page, { plates: [], prints: [], stills: [], scripts: [] });
  page.on('request', (r) => {
    const [, name, kind] = r.url().match(/assets\/([\w-]+)\.[0-9a-f]{10}\.(\w+)$/) || [];
    if (/^(wave|person|face|mountain|climber|earth)(-|$)/.test(name)) page.plates.push(name);
    if (/^(print-|sea$)/.test(name)) page.prints.push(name);
    if (/^still-/.test(name)) page.stills.push(name);
    if (kind === 'js') page.scripts.push(name);
  });
  return before(page);
} });
const settled = async (page) => { await loaded(page); await page.waitForTimeout(500); };

const lettering = (page, stage) => page.evaluate((stage) => {
  const scene = document.querySelectorAll('.scene')[stage], from = scene.getBoundingClientRect();
  return [...scene.querySelectorAll('.words[data-stage]:not(.pale) :is(h1 span,h2 small,h2 span,.plain,.answer,.sectors a,.way)')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().width > 2).map((e) => {
    const range = document.createRange();
    range.selectNodeContents(e);
    return { text: e.textContent.trim().slice(0, 40), color: getComputedStyle(e).color, boxes: [...range.getClientRects()].map((b) => [b.x - from.x, b.y - from.y, b.width, b.height]) };
  });
}, stage);
const strength = (page, shot, lines) => page.evaluate(async ([data, lines]) => {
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
      if (w < 2) continue;
      const d = pen.getImageData(x, y, w, h).data;
      for (let k = 0; k < d.length; k += 4) {
        const back = light(d[k], d[k + 1], d[k + 2]);
        seen.push((Math.max(back, ink) + .05) / (Math.min(back, ink) + .05));
      }
    }
    return [text, seen.sort((a, b) => a - b)[Math.floor(seen.length / 100)]];
  });
}, [shot.toString('base64'), lines]);
const weak = async (page, stage, shoot, where) => {
  const lines = await lettering(page, stage);
  const hidden = await page.addStyleTag({ content: '.words,.bar,.dock,.skip{visibility:hidden!important}' }), found = await strength(page, await shoot(), lines);
  await hidden.evaluate((e) => e.remove());
  assert.ok(found.length > 1 && found[0][1], 'nothing was measured');
  return found.filter(([, ratio]) => ratio < 4.5).map(([text, ratio]) => `${where} ${NAMES[stage]}: "${text}" has ${ratio.toFixed(2)}:1`);
};
const darkFrom = async (page, columns) => page.evaluate(async ([data, columns]) => {
  const image = new Image(), sheet = document.createElement('canvas');
  image.src = 'data:image/png;base64,' + data;
  await image.decode();
  [sheet.width, sheet.height] = [image.width, image.height];
  const pen = sheet.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  return columns.map(([x, thick]) => {
    const d = pen.getImageData(x, 0, 1, image.height).data;
    for (let y = 0, run = 0; y < image.height; y++) {
      run = d[y * 4] + d[y * 4 + 1] + d[y * 4 + 2] < 260 ? run + 1 : 0;
      if (run === thick) return y - thick + 1;
    }
    return image.height;
  });
}, [(await page.screenshot()).toString('base64'), columns]);
const checks = {
  async gestures(browser) {
    const page = await open(browser);
    await spin(page, 600, 60);
    await rests(page, 1, 'a hard spin');
    await flick(page, 90, .97);
    await rests(page, 2, 'a flick with a long tail');
    await wheel(page, 4);
    await rests(page, 3, 'one push of 4 pixels');
    await flick(page, -120, .97);
    await rests(page, 2, 'a hard flick back');
    await wheel(page, -100, 2, 450);
    await rests(page, 0, 'two slow notches back');
    await pad(page, [0, 300, 600].flatMap((start, i) => glide(110, .95, i < 2 ? 260 : 1e9, start)));
    await rests(page, 3, 'three quick flicks 0.3 seconds apart');
    await page.keyboard.press('Home');
    await rests(page, 0, 'Home');
    await wheel(page, 100, 40, 100);
    const far = (await now(page)).to;
    assert.ok(far > 1, 'a wheel turned on and on stops after ' + far + ' stage');
    await page.evaluate(() => {
      window.zooming = null;
      addEventListener('wheel', (e) => { zooming = e.defaultPrevented; }, { passive: true, once: true });
      dispatchEvent(new WheelEvent('wheel', { deltaY: 100, ctrlKey: true, cancelable: true, bubbles: true }));
    });
    assert.equal(await page.evaluate(() => zooming), false, 'zooming with the wheel is blocked');
    await heading(page, far, 'zooming moves the film');
    assert.deepEqual(page.errors, []);
  },

  async answers(browser) {
    const page = await open(browser);
    await page.evaluate(() => {
      window.path = [];
      window.heard = [];
      for (const type of ['wheel', 'keydown', 'click']) addEventListener(type, () => heard.push(path.length), { capture: true, passive: true });
      const tick = () => { path.push(altioraStage.motion.x); requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    const first = async (what, start, stage) => {
      await page.evaluate(() => { path.length = heard.length = 0; });
      await start();
      await page.waitForFunction(() => path.length > heard[0] + 4);
      const { path, heard } = await page.evaluate(() => ({ path, heard: heard[0] })), was = path[Math.max(0, heard - 1)], moved = path.findIndex((x, i) => i >= heard && x !== was) - heard;
      assert.ok(moved >= 0 && moved <= 1, `${what} is answered ${moved} frames late`);
      assert.ok(path.slice(heard).every((x, i, all) => !i || Math.abs(x - all[i - 1]) < .06), what + ' makes the picture leap');
      await rests(page, stage, what);
    };
    await first('a notch', () => wheel(page, 100), 1);
    await first('a key', () => page.keyboard.press('ArrowDown'), 2);
    await first('a press in the header', () => press(page, 'opportunity'), 3);
    await first('a notch back', () => wheel(page, -100), 2);

    const part = (x) => until(page, ([x, way]) => (altioraStage.motion.x - x) * way > 0, x, 'the move never gets that far');
    await wheel(page, -100);
    await part([1.5, -1]);
    await wheel(page, 100);
    await heading(page, 2, 'turning back half way');
    await rests(page, 2, 'turning back half way');
    await wheel(page, -100);
    await part([1.7, -1]);
    await wheel(page, -100);
    await heading(page, 0, 'a second push during a move');
    await rests(page, 0, 'a second push during a move');
    assert.deepEqual(page.errors, []);
  },

  async scrolling(browser) {
    const page = await open(browser, '', { drawn: true, viewport: { width: 900, height: 560 } });
    const still = await boxes(page);
    await rests(page, 0, 'the opening');
    for (const [i, way] of [[1, 1], [2, 1], [3, 1], [2, -1], [1, -1], [0, -1]]) {
      await wheel(page, 100 * way);
      await until(page, ([to, way]) => (altioraStage.motion.x - to) * way > -.5, [i, way], 'the move never gets half way');
      assert.equal(await boxes(page), still, 'words move together with the picture');
      await rests(page, i, 'one notch');
      assert.equal(await boxes(page), still, 'words stand in another place at ' + PLACES[i]);
      assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.at, ...[...document.querySelectorAll('.menu-box .here')].map((a) => a.dataset.scene)]), i ? [NAMES[i], NAMES[i]] : ['hero']);
    }
    await wheel(page, 100);
    await rests(page, 1, 'one notch');
    await page.evaluate(() => {
      window.draws = 0;
      for (const name of ['drawArrays', 'drawElements']) { const real = WebGL2RenderingContext.prototype[name]; WebGL2RenderingContext.prototype[name] = function (...v) { draws++; return real.apply(this, v); }; }
    });
    await until(page, () => { const was = window.last; window.last = draws; window.calm = was === draws ? (window.calm || 0) + 1 : 0; return calm > 60; }, null, 'the picture never comes to rest');
    const one = await page.locator('.stage').screenshot();
    await page.waitForTimeout(700);
    assert.ok(one.equals(await page.locator('.stage').screenshot()), 'the picture at rest still changes');
    assert.equal(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), 0, 'something is still running');
    assert.deepEqual(page.errors, []);
  },

  async through(browser) {
    const page = await open(browser, '#opportunity');
    await spin(page, 600, 50);
    await rests(page, 4, 'a hard spin at Opportunity');
    await wheel(page, 100, 3);
    await until(page, () => scrollY > 100, null, 'the letter does not scroll by itself');
    const inside = (await now(page)).y;
    await wheel(page, 100, 6);
    await until(page, (y) => scrollY > y + 300, inside, 'the page under the film is not free');
    await spin(page, -600, 40);
    await rests(page, 4, 'a hard spin up from inside the page');
    await wheel(page, -100);
    await rests(page, 3, 'one notch up from the letter');
    await flick(page, 60, .95);
    await rests(page, 4, 'a flick down from Opportunity');
    await pad(page, [...glide(-110, .95, 260), ...glide(-110, .95, 1e9, 300)]);
    await rests(page, 2, 'two quick flicks up from the letter');
    assert.deepEqual(page.errors, []);
  },

  async outside() {
    const own = await chromium.launch({ executablePath, ignoreDefaultArgs: ['--hide-scrollbars'], args: GL });
    try {
      const page = await open(own, '#knowledge', { viewport: { width: 1100, height: 640 } });
      const rested = async (what) => { const y = (await now(page)).y; await page.waitForTimeout(400); assert.equal((await now(page)).y, y, what); return y; };
      await page.evaluate(() => scrollBy({ top: innerHeight, behavior: 'instant' }));
      await rests(page, 4, 'a helper that scrolls one page on', true);
      assert.ok(Math.abs(await rested('the film pulls the page back') - 640) < 3, 'the page is not where the helper put it');
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
      await rests(page, 4, 'a helper that scrolls to the top');
      await wheel(page, -100);
      await rests(page, 3, 'a notch up from the top');
      const { edge, thumb } = await page.evaluate(() => ({ edge: (innerWidth + document.documentElement.clientWidth) / 2, thumb: innerHeight / 2 / document.documentElement.scrollHeight * innerHeight }));
      assert.ok(edge < 1100, 'no scrollbar to drag');
      await page.mouse.move(edge, thumb);
      await page.mouse.down();
      await page.mouse.move(edge, thumb + 60, { steps: 6 });
      await until(page, () => altioraStage.motion.x === 4 && scrollY > 200, null, 'the scrollbar does not open the page');
      await rested('the page is pulled away from the hand on the scrollbar');
      await page.mouse.up();
      await rested('the page moves when the scrollbar is let go');
      await page.mouse.move(400, 300);
      await page.keyboard.press('Home');
      await rests(page, 0, 'Home');
      await page.keyboard.press('End');
      await until(page, () => altioraStage.motion.x === 4 && scrollY > innerHeight, null, 'End does not reach the end of the page');
      assert.deepEqual(page.errors, []);
    } finally {
      await own.close();
    }
  },

  async swiping(browser) {
    const page = await open(browser, '', PHONE), swipe = await fingers(page);
    await swipe(760, 120);
    await rests(page, 1, 'a long swipe');
    await swipe(500, 470, { steps: 3 });
    await rests(page, 2, 'a swipe of 30 pixels');
    await swipe(500, 420, { pause: 1200 });
    await rests(page, 3, 'a short swipe with the finger left down');
    await swipe(200, 700);
    await rests(page, 2, 'a swipe back');
    await swipe(600, 420, { held: async () => {
      await page.waitForTimeout(300);
      const { x } = await now(page);
      assert.ok(x > 2.1 && x < 2.6, 'the film does not follow the finger: ' + x);
      await page.waitForTimeout(400);
      assert.equal((await now(page)).x, x, 'the film goes on while the finger rests');
    } });
    await rests(page, 3, 'letting go');
    await swipe(300, 700);
    await rests(page, 2, 'a swipe back');
    await page.evaluate(() => document.querySelector('.scene.knowledge .ways a').addEventListener('click', (e) => { e.preventDefault(); window.tapped = true; }));
    await page.locator('.scene.knowledge .ways a').tap();
    assert.ok(await page.evaluate(() => window.tapped), 'a tap on a button is lost');
    await rests(page, 2, 'a tap');
    await swipe(700, 400);
    await page.waitForTimeout(120);
    await swipe(700, 400);
    await rests(page, 4, 'two quick swipes');
    await swipe(700, 200);
    await until(page, () => scrollY > 150, null, 'the letter does not scroll under a finger');
    await page.waitForTimeout(1500);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await rests(page, 4, 'the top of the letter');
    await swipe(300, 700);
    await rests(page, 3, 'a swipe down at the top of the letter');
    assert.deepEqual(page.errors, []);
  },

  async travelling(browser) {
    for (const [i, name] of [[1, 'health'], [2, 'knowledge'], [3, 'opportunity']]) {
      const link = await open(browser, '#' + name);
      await rests(link, i, 'a link to #' + name);
      assert.equal(await link.evaluate(() => document.querySelector('.stage').scrollTop + scrollY), 0, 'a link to a stage scrolls the picture under the header');
      await link.context().close();
    }
    const page = await open(browser);
    await press(page, 'opportunity');
    await rests(page, 3, 'a press in the header');
    await page.evaluate(() => {
      window.path = [];
      const words = document.querySelectorAll('.scene')[2], tick = () => { path.push([altioraStage.motion.x, +words.style.opacity]); requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    await press(page, 'health');
    await rests(page, 1, 'two stages back');
    const path = await page.evaluate(() => path);
    assert.ok(path.every(([x], i) => !i || x <= path[i - 1][0]), 'the way back turns round');
    assert.ok(Math.max(...path.map(([, a]) => a)) < .25, 'the words of a stage flash by on the way: ' + Math.max(...path.map(([, a]) => a)));
    assert.equal((await now(page)).address, new URL(url).pathname + '#health');
    await page.goBack();
    await rests(page, 3, 'Back');
    await page.goBack();
    await rests(page, 0, 'Back again');
    await page.goForward();
    await rests(page, 3, 'Forward');
    await page.goForward();
    await rests(page, 1, 'Forward again');
    await press(page, 'opportunity');
    await until(page, () => altioraStage.motion.x > 1.8, null, 'the move never gets that far');
    await wheel(page, -40);
    await rests(page, 1, 'a push back during a long way');
    await page.locator('.brand').click();
    await rests(page, 0, 'the logo');
    assert.equal((await now(page)).address, new URL(url).pathname);
    await page.locator('.hero .sectors a').nth(1).click();
    await rests(page, 2, 'a sector on the opening');
    assert.deepEqual(page.errors, []);
  },

  async keyboard(browser) {
    const page = await open(browser);
    assert.equal(await page.locator('h1').count(), 1);
    for (const [name, i] of [['health', 1], ['opportunity', 3], ['knowledge', 2], ['hero', 0]]) {
      await page.locator('.scene.' + name + ' .words a').first().focus();
      await rests(page, i, 'the focus on a link of ' + PLACES[i]);
    }
    await page.evaluate(() => document.activeElement.blur());
    for (const [key, i] of [['PageDown', 1], ['Space', 2], ['ArrowDown', 3], ['ArrowDown', 4], ['ArrowUp', 3], ['Shift+Space', 2], ['PageUp', 1], ['ArrowUp', 0], ['ArrowUp', 0]]) {
      await page.keyboard.press(key);
      await rests(page, i, key);
    }
    for (let i = 0; i < 12; i++) {
      await page.keyboard.down('ArrowDown');
      await page.waitForTimeout(40);
    }
    await heading(page, 1, 'a key held for half a second');
    for (let i = 0; i < 150 && (await now(page)).to < 2; i++) {
      await page.keyboard.down('ArrowDown');
      await page.waitForTimeout(40);
    }
    await page.keyboard.up('ArrowDown');
    await rests(page, 2, 'a key held down');
    const phone = await open(browser, '', PHONE);
    await phone.locator('.menu > summary').tap();
    await phone.keyboard.press('Escape');
    await phone.waitForFunction(() => !document.querySelector('.menu').open);
    await phone.locator('.menu > summary').tap();
    await phone.locator('.menu-box a[data-scene="knowledge"]').tap();
    await rests(phone, 2, 'Knowledge in the menu');
    await phone.waitForFunction(() => !document.querySelector('.menu').open);
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual([...page.errors, ...phone.errors], []);
  },

  async tabbing(browser) {
    const page = await open(browser, '', { viewport: { width: 1100, height: 640 } });
    await page.locator('.scene.opportunity .words a').last().focus();
    await rests(page, 3, 'the focus on the last button');
    await page.keyboard.press('Tab');
    await until(page, () => altioraStage.motion.x === 4 && document.querySelector('.stage').style.opacity === '', null, 'the film stays over a link of the page');
    await page.waitForTimeout(700);
    assert.deepEqual(await clear(page), { what: copy.letter.home.link, clear: true }, 'the film pulls the page away from a link below it');
    await page.keyboard.press('Shift+Tab');
    await rests(page, 3, 'Shift+Tab');
    assert.deepEqual(await clear(page), { what: copy.opportunity.button, clear: true });
    assert.deepEqual(page.errors, []);
  },

  async fits(browser) {
    const wrong = [], jobs = [...LANGUAGES];
    const SIZES = [[1920, 950], [1440, 900], [1440, 790], [1366, 650], [1280, 720], [1100, 640], [1024, 768], [844, 390], [844, 340], [667, 331], [820, 1180], [390, 844], [390, 664], [360, 560], [320, 568]];
    const run = async () => {
      for (let lang; (lang = jobs.shift()) !== undefined;) {
        const page = await open(browser, lang, { film: false, without: FRAMES, hasTouch: true, viewport: { width: 1920, height: 950 } });
        await page.evaluate(() => document.fonts.ready);
        for (const [width, height] of SIZES) {
          await sized(page, width, height);
          const found = await page.evaluate(() => {
            const say = [], box = (e) => e.getBoundingClientRect(), dock = box(document.querySelector('.dock')), narrow = dock.height > 0;
            const head = narrow ? Math.max(...['.brand', '.byline'].map((q) => box(document.querySelector(q)).bottom)) : box(document.querySelector('.bar')).bottom, tall = innerWidth < innerHeight * .95;
            if (!document.documentElement.classList.contains('film')) return ['shows the still version'];
            if (document.documentElement.scrollWidth > innerWidth) say.push('can be pushed sideways');
            for (const words of document.querySelectorAll('.words')) {
              const name = words.parentNode.className.split(' ')[1], parts = [...words.children, ...words.querySelectorAll('a')].map(box), bottom = Math.max(...parts.map((b) => b.bottom));
              if (parts[0].top < head + 2) say.push(`${name} starts ${Math.round(head - parts[0].top)} px under the header`);
              if (bottom > innerHeight - 6) say.push(`${name} ends ${Math.round(bottom - innerHeight)} px below the window`);
              if (parts.some((b) => b.left < 8 || b.right > innerWidth - 8)) say.push(name + ' touches the side of the window');
              if (narrow && parts.some((b) => b.bottom > dock.top - 4 && b.right > dock.left - 4 && b.left < dock.right + 4)) say.push(name + ' lies under the menu');
              if (tall && bottom > .66 * innerHeight) say.push(`${name} leaves ${Math.round(innerHeight - bottom)} px for the picture`);
            }
            return say;
          });
          for (const what of found) wrong.push(`${lang || 'en/'} at ${width} by ${height}: ${what}`);
        }
        wrong.push(...page.errors);
        await page.context().close();
      }
    };
    await Promise.all([run(), run(), run()]);
    assert.deepEqual(wrong, []);
  },

  async turning(browser) {
    const page = await open(browser, '', PHONE), swipe = await fingers(page), sideways = [844, 390], upright = [390, 844];
    const whole = async (stage, what) => {
      await rests(page, stage, what);
      assert.ok(await page.evaluate((stage) => [...document.querySelectorAll('.words')[stage].children].every((e) => { const b = e.getBoundingClientRect(); return b.top > 0 && b.bottom < innerHeight && b.left > 0 && b.right < innerWidth; }), stage), what + ' cuts the words');
    };
    for (const i of [1, 2]) {
      await swipe(700, 300);
      await rests(page, i, 'a swipe');
    }
    await sized(page, ...sideways);
    await whole(2, 'a phone turned on its side');
    await swipe(300, 120);
    await whole(3, 'a swipe on a phone on its side');
    await sized(page, ...upright);
    await whole(3, 'a phone turned back');
    await swipe(300, 700);
    await sized(page, ...sideways);
    await whole(2, 'a phone turned in the middle of a move');
    await sized(page, ...upright);
    const kept = async (what) => {
      await page.waitForTimeout(400);
      const top = await page.evaluate(() => document.querySelector('.work h2').getBoundingClientRect().top / innerHeight);
      assert.ok(top > -.2 && top < 1, `${what}, the place on the page is lost: ${top.toFixed(2)}`);
      assert.equal((await now(page)).to, 4, what + ', the film comes back');
    };
    await page.evaluate(() => document.querySelector('.work h2').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await kept('at first');
    await sized(page, ...sideways);
    await kept('on its side');
    await sized(page, ...upright);
    await kept('upright again');
    assert.deepEqual(page.errors, []);
  },

  async summit(browser) {
    const page = await open(browser, '', { drawn: true, contrast: 'more', viewport: { width: 1440, height: 900 } });
    await page.addStyleTag({ content: '.words,.skip{visibility:hidden!important}.bar{opacity:0!important}' });
    const look = async (x, width, height) => {
      await sized(page, width, height);
      await settled(page);
      for (let k = 0; k < 2; k++) {
        await page.evaluate((x) => altioraStage.seek(x), x);
        await page.waitForTimeout(300);
      }
    };
    for (const [width, height] of [[1021, 700], [1366, 641], [1440, 900], [1920, 1080], [2560, 1440]]) {
      await look(2, width, height);
      const at = Math.round(width * 0.715), tops = await darkFrom(page, [...[-3, -2, -1, 0, 1, 2, 3].map((x) => [at + x, 8]), [Math.round(at + width * 0.025), 3]]);
      const seen = { bar: await page.evaluate(() => document.querySelector('.bar').getBoundingClientRect().bottom), head: Math.min(...tops.slice(0, 7)), rock: tops[7] }, what = `${width} by ${height}: ${JSON.stringify(seen)}`;
      assert.ok(seen.head > seen.bar + 3 && seen.head < height * 0.25, what + ', the climber stands clear of the header');
      assert.ok(seen.rock > seen.head && seen.rock - seen.head < width * 0.08, what + ', the rock reaches the summit');
    }
    for (const [width, height] of [[844, 390], [1440, 789], [1920, 900], [2560, 1080]]) {
      await look(0.5, width, height);
      const back = await darkFrom(page, [0.8, 0.84, 0.88, 0.92, 0.96].map((part) => [Math.round(width * part), 3])), falls = back.slice(2).map((y, i) => (y - back[i]) / width);
      assert.ok(falls.every((fall) => fall > 0.012), `${width} by ${height}: the back of the wave runs out without a corner, ${back}`);
    }
    assert.deepEqual(page.errors, []);
    await page.context().close();
  },

  async legible(browser) {
    const low = [], jobs = [['', 1440, 900], ['', 390, 664], ['', 1024, 768], ['', 844, 390], ['ar/', 1440, 900], ['ar/', 390, 664], ['fr/', 1366, 650], ['fr/', 1100, 640], ['ru/', 360, 560], ['ur/', 667, 331]];
    const run = async () => {
      for (let job; (job = jobs.shift());) {
        const [lang, width, height] = job, page = await open(browser, lang, { drawn: true, viewport: { width, height }, hasTouch: width < 900 });
        for (let stage = 0; stage < 4; stage++) {
          await page.evaluate((x) => altioraStage.seek(x), stage);
          await page.waitForTimeout(300);
          await page.evaluate((x) => altioraStage.seek(x), stage);
          low.push(...await weak(page, stage, () => page.screenshot(), `${lang}${width} by ${height}`));
        }
        await page.context().close();
      }
    };
    await Promise.all([run(), run(), run()]);
    assert.deepEqual(low, []);
  },

  async printed(browser) {
    const low = [], jobs = [...LANGUAGES.map((lang) => [lang, 1040, 700]), ['', 1440, 900], ['ar/', 1440, 900], ['ru/', 1920, 1080], ['fr/', 768, 1024], ['id/', 844, 390], ['ur/', 844, 390], ['', 390, 844]];
    const run = async () => {
      for (let job; (job = jobs.shift());) {
        const [lang, width, height] = job, page = await open(browser, lang, { film: false, reducedMotion: 'reduce', viewport: { width, height } });
        await page.evaluate(() => Promise.all([...document.querySelectorAll('.still img')].map((image) => { image.loading = 'eager'; return image.decode(); })));
        for (let stage = 0; stage < 4; stage++) low.push(...await weak(page, stage, () => page.locator('.scene').nth(stage).screenshot(), `${lang}${width} by ${height}, the still picture,`));
        await page.context().close();
      }
    };
    await Promise.all([run(), run(), run()]);
    assert.deepEqual(low, []);
  },

  async lighter(browser) {
    const FIRST = { '': plates('wave', 'person'), '#health': plates('person', 'mountain'), '#knowledge': plates('mountain', 'earth'), '#opportunity': plates('earth') };
    for (const options of [{}, PHONE]) await Promise.all(Object.entries(FIRST).map(async ([hash, first]) => {
      const page = await watched(browser, hash, options), where = `${options.isMobile ? 'a phone' : 'a wide window'} at ${hash || 'the opening'}`;
      await page.waitForFunction(() => document.querySelector('.picture').classList.contains('drawn'), null, { timeout: 60000 });
      await settled(page);
      assert.deepEqual([...page.plates].sort(), first, where + ' fetches other pictures before anyone has touched the page');
      assert.deepEqual(page.prints, [], where + ' fetches pictures of the page below before anyone has touched it');
      await ready(page);
      await settled(page);
      assert.deepEqual([...page.plates].sort(), ALL, where + ' does not fetch every picture once');
      assert.deepEqual([...page.prints].sort(), ['print-earth', 'print-mountain', 'print-person', 'print-stamp', 'print-wave', 'sea'], where + ' does not fetch the pictures of the page');
      assert.deepEqual(page.stills, [], where + ' fetches still pictures as well');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }));
    for (const saving of [false, true]) {
      const page = await watched(browser, '', saving ? { init: () => Object.defineProperty(Navigator.prototype, 'connection', { get: () => ({ saveData: true }) }) } : { reducedMotion: 'reduce' }), who = saving ? 'someone who saves data' : 'someone who asked for less motion';
      await page.mouse.move(200, 200);
      await wheel(page, 300, 12);
      await settled(page);
      assert.deepEqual([page.plates, page.scripts.filter((n) => n === 'film')], [[], []], 'the film loads for ' + who);
      assert.ok(page.stills.length > 1 && new Set(page.stills).size === page.stills.length, 'the still pictures do not load for ' + who);
      await page.context().close();
    }
  },

  async again(browser) {
    let failed = 0;
    const page = await watched(browser, '', { before: (page) => page.route(/\/mountain-lines\.[0-9a-f]+\.bin/, (r) => (failed++ < 2 ? (failed === 1 ? r.abort() : r.fulfill({ status: 503, body: '' })) : r.continue())) });
    await ready(page);
    assert.equal(page.plates.filter((n) => n === 'mountain-lines').length, 3, 'a picture that did not arrive is not asked for again');
    await wheel(page, 100);
    await rests(page, 1, 'a notch after a lost picture');
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('film')), true, 'one lost picture ends the film');
    await page.context().close();

    const poor = await watched(browser, '#knowledge', { ...PHONE, before: (page) => page.route(/\/wave-tone\.[0-9a-f]+\.webp/, (r) => r.abort()) });
    await rests(poor, 2, 'a link to Knowledge');
    await hand(poor);
    await poor.waitForFunction(() => !document.documentElement.classList.contains('film'), null, { timeout: 60000 });
    const seen = await poor.evaluate(() => [...document.querySelectorAll('.scene')].map((s) => { const b = s.getBoundingClientRect(); return [Math.abs(b.top) < innerHeight / 3, getComputedStyle(s).opacity, getComputedStyle(s.querySelector('.words')).visibility, s.querySelector('.still img').checkVisibility()]; }));
    assert.deepEqual(seen, [0, 1, 2, 3].map((i) => [i === 2, '1', 'visible', true]), 'the still version is not complete where the reader was');
    assert.equal(await poor.evaluate(() => document.querySelector('.menu-box .here').dataset.scene), 'knowledge');
    await poor.context().close();
  },

  async waiting(browser) {
    let open = () => {};
    const gate = new Promise((go) => { open = go; });
    const page = await watched(browser, '', { drawn: true, waitUntil: 'domcontentloaded', before: (page) => page.route(/\/(wave|person|face|mountain|climber|earth)[\w-]*\.[0-9a-f]+\.(bin|webp)/, async (r) => { await gate; await r.continue(); }) });
    const ground = () => page.evaluate(() => getComputedStyle(document.querySelector('.stage')).backgroundColor), seen = new Set();
    for (const i of [1, 2, 3]) {
      await wheel(page, 100);
      await rests(page, i, 'a notch before the pictures are there');
      seen.add(await ground());
    }
    assert.equal(seen.size, 3, 'the paper has no colour of its own while the pictures are on their way');
    assert.equal(await page.evaluate(() => altioraStage.ready || document.documentElement.classList.contains('stocked')), false, 'the pictures are said to be there before they are');
    open();
    await page.waitForFunction(() => document.querySelector('.picture').classList.contains('drawn') && altioraStage.ready, null, { timeout: 60000 });
    await rests(page, 3, 'the film whose pictures come late');
    assert.deepEqual(page.errors, []);
  },

  async whole(browser) {
    for (const hash of ['', '#knowledge']) {
      const page = await open(browser, hash, { drawn: true, film: false, viewport: { width: 640, height: 420 }, init: () => {
        const gl = WebGL2RenderingContext.prototype, small = document.createElement('canvas'), pen = small.getContext('2d', { willReadFrequently: true }), size = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
        const film = (canvas) => !!canvas.closest && !!canvas.closest('.stage') && canvas.classList.contains('drawn');
        let asked = false, empty = false;
        [small.width, small.height] = [16, 10];
        window.seen = { frames: 0, blank: [], wiped: 0 };
        const look = (canvas) => {
          asked = false;
          if (!film(canvas)) return;
          empty = false;
          if (document.documentElement.matches('.night,.dawn')) return;
          pen.clearRect(0, 0, 16, 10);
          pen.drawImage(canvas, 0, 0, 16, 10);
          const d = pen.getImageData(0, 0, 16, 10).data, sums = Array.from({ length: 160 }, (_, i) => d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]);
          seen.frames++;
          if (Math.max(...sums) - Math.min(...sums) < 40) seen.blank.push(`${altioraStage.motion.x.toFixed(3)} at ${canvas.width} x ${canvas.height}: ${d.slice(0, 4)}`);
        };
        for (const name of ['drawArrays', 'drawElements']) {
          const real = gl[name];
          gl[name] = function (...v) { real.apply(this, v); if (!asked && this.canvas instanceof HTMLCanvasElement && film(this.canvas)) { asked = true; queueMicrotask(() => look(this.canvas)); } };
        }
        Object.defineProperty(HTMLCanvasElement.prototype, 'width', { ...size, set(v) { size.set.call(this, v); if (film(this)) { empty = true; requestAnimationFrame(() => setTimeout(() => { if (empty) seen.wiped++; })); } } });
      } });
      await page.waitForFunction(() => window.seen.frames > 5, null, { timeout: 60000 });
      await ready(page);
      await wheel(page, 100, 1);
      await rests(page, hash ? 3 : 1, 'a notch');
      await sized(page, 700, 460);
      await sized(page, 420, 700);
      await page.waitForTimeout(400);
      const seen = await page.evaluate(() => window.seen);
      assert.ok(seen.frames > 20 && !seen.blank.length && !seen.wiped, `${seen.blank.length} of ${seen.frames} frames are empty (${seen.blank.join('; ')}), ${seen.wiped} times the picture was wiped and not drawn again`);
      await page.context().close();
    }
  },

  async people(browser) {
    const page = await open(browser);
    await page.evaluate(() => document.querySelector('.faces').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await rests(page, 4, 'the team on the home page', true);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.page *')].filter((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.className)), [], 'part of the page scrolls by itself');
    const { x, y, width, height } = await page.locator('.faces').boundingBox(), was = (await now(page)).y;
    page.hand = { x: Math.round(x + width / 2), y: Math.round(Math.min(700, y + height / 2)) };
    await wheel(page, 100, 2);
    await until(page, (y) => scrollY > y + 120, was, 'the team holds the wheel');
    const links = page.locator('.faces a'), names = (await page.locator('.faces a>span').allInnerTexts()).map((n) => n.trim());
    assert.equal(names[0], 'Synthetic Founder');
    assert.equal(new Set(names).size, names.length);
    await links.nth(1).focus();
    await page.waitForFunction(() => window.altioraPerson, null, { timeout: 20000 });
    const place = (await now(page)).y;
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog.profile[open]');
    assert.equal((await page.locator('dialog.profile h2').innerText()).trim(), names[1]);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('dialog[open]'));
    await page.waitForTimeout(400);
    assert.equal((await now(page)).y, place, 'closing a person moves the page');
    assert.ok((await clear(page)).what.endsWith(names[1]), 'the focus is not back on the person');
    assert.deepEqual(page.errors, []);
  },

  async spaced(browser) {
    const css = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
    for (const options of [{ viewport: { width: 1440, height: 900 } }, PHONE, SIDEWAYS]) {
      const { width, height } = options.viewport, page = await open(browser, '', options);
      await page.addStyleTag({ content: css });
      await page.waitForTimeout(500);
      const wrong = await page.evaluate(() => {
        const film = document.documentElement.classList.contains('film'), wide = document.documentElement.clientWidth, right = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().right; };
        return [...document.querySelectorAll('.scene')].filter((s) => {
          const w = s.querySelector('.words'), last = w.lastElementChild.getBoundingClientRect().bottom - s.getBoundingClientRect().top;
          return last > (film ? innerHeight : s.offsetHeight) || [...w.querySelectorAll('h1,h2,p,a')].some((e) => right(e) > wide);
        }).map((s) => s.className);
      });
      assert.deepEqual(wrong, [], `text with more space is cut off at ${width} by ${height}`);
      await page.locator('.scene.opportunity .solid').focus();
      if (await page.evaluate(() => document.documentElement.classList.contains('film'))) await rests(page, 3, 'the focus on the button');
      else await page.waitForTimeout(500);
      assert.ok((await clear(page)).clear, `the button is out of reach at ${width} by ${height}`);
      await page.keyboard.press('Enter');
      await page.waitForURL('**/opportunities/');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  },

  async letter(browser) {
    for (const path of ['', 'about/', 'ar/', 'ru/about/', 'bn/', 'fr/about/']) for (const [width, height] of [[1440, 900], [1366, 650], [820, 1180], [390, 844], [320, 568]]) {
      const where = '/' + path + ' at ' + width + ' by ' + height + ': ', page = await open(browser, path, { film: false, viewport: { width, height }, reducedMotion: 'reduce' });
      await page.evaluate(() => document.fonts.ready);
      const seen = await page.evaluate(() => {
        const all = (q) => [...document.querySelectorAll('.letter ' + q)], box = (e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; }, css = (e, k) => getComputedStyle(e)[k];
        const lines = (e) => { const range = document.createRange(); range.selectNodeContents(e); return [...range.getClientRects()].filter((b) => b.width > 1 && b.height > 1).map((b) => ({ left: b.left, right: b.right, top: b.top, bottom: b.bottom })); };
        const body = all('.hand p,.first p:not(.opening)')[0];
        return { rtl: document.dir === 'rtl', wide: document.documentElement.scrollWidth - innerWidth, stamp: box(all('.stamp')[0]), sheet: box(all('.sheet')[0]), leaves: all('.leaf').length, lines: all('.sheet p').flatMap(lines), large: Math.max(...all('.opening,.large').map((e) => parseFloat(css(e, 'fontSize')))), body: parseFloat(css(body, 'fontSize')), name: lines(all('.sign b')[0]), role: lines(all('.sign>span')[0]) };
      });
      assert.ok(seen.wide <= 0, where + 'the page scrolls sideways');
      assert.equal(seen.leaves, path.endsWith('about/') ? 2 : 0);
      for (const l of seen.lines) {
        assert.ok(l.left > seen.sheet.left + 12 && l.right < seen.sheet.right - 12 && l.bottom < seen.sheet.bottom - 12, where + 'words run off the paper ' + JSON.stringify([l, seen.sheet]));
        assert.ok(l.right < seen.stamp.left || l.left > seen.stamp.right || l.bottom < seen.stamp.top || l.top > seen.stamp.bottom - 6, where + 'words under the stamp ' + JSON.stringify([l, seen.stamp]));
      }
      assert.ok(seen.body >= 16 && seen.large >= seen.body * 1.3, where + 'type ' + seen.body + ' and ' + seen.large);
      const start = (list) => seen.rtl ? Math.max(...list.map((l) => l.right)) : Math.min(...list.map((l) => l.left));
      assert.ok(Math.abs(start(seen.name) - start(seen.role)) < 4, where + 'the name and the line under it do not line up');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  },

  async quiet(browser) {
    const calm = await open(browser, '', { film: false, reducedMotion: 'reduce' }), none = await open(browser, '', { film: false, javaScriptEnabled: false });
    const flat = await open(browser, '#knowledge', { film: false, init: () => { const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return /webgl/.test(kind) ? null : real.call(this, kind, ...a); }; } });
    await flat.waitForFunction(() => !document.documentElement.classList.contains('film'), null, { timeout: 20000 });
    const said = (o) => typeof o === 'string' ? [o] : Object.values(o).flatMap(said), plain = (s) => s.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
    for (const page of [calm, none, flat]) for (const name of NAMES) {
      const scene = page.locator('.scene.' + name), picture = scene.locator('.still img');
      await scene.scrollIntoViewIfNeeded();
      assert.ok(await scene.locator('.words').isVisible() && await picture.isVisible(), name);
      if (page !== none) await page.waitForFunction((n) => document.querySelector(`.scene.${n} .still img`).naturalWidth > 0, name);
      const text = plain(await scene.innerText());
      for (const line of said(copy[name])) assert.ok(text.includes(plain(line)), line);
    }
    assert.deepEqual(await calm.evaluate(() => [document.getAnimations().map((a) => (a.effect.target.className || a.effect.target.tagName) + ' ' + (a.transitionProperty || a.animationName || a.id)), document.documentElement.classList.contains('film')]), [[], false]);
    for (const [i, name] of [[1, 'health'], [3, 'opportunity'], [2, 'knowledge']]) {
      await press(calm, name);
      await calm.waitForFunction((i) => { const s = document.querySelectorAll('.scene')[i].getBoundingClientRect(); return Math.abs(s.top) < 2 && document.querySelector('.nav .here').dataset.scene === location.hash.slice(1); }, i, { timeout: 5000 }).catch(async () => assert.fail(name + ' stops ' + await calm.evaluate((i) => document.querySelectorAll('.scene')[i].getBoundingClientRect().top, i) + ' pixels off'));
    }
    const late = await open(browser, '#opportunity', { film: false, reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
    await late.waitForTimeout(800);
    assert.deepEqual(await late.evaluate(() => [Math.round(document.querySelector('.scene.opportunity').getBoundingClientRect().top), document.querySelector('.nav .here').dataset.scene]), [0, 'opportunity'], 'a link to Opportunity ends somewhere else');
    const faces = await calm.evaluate(() => ['.farewell', '.sign b'].map((q) => getComputedStyle(document.querySelector(q)).fontFamily));
    assert.equal(new Set(faces.map((f) => f.split(',')[0])).size, 1, 'the letter is signed in another typeface: ' + faces.join(' / '));
    assert.deepEqual([...calm.errors, ...none.errors, ...flat.errors, ...late.errors], []);
  },

  async night(browser) {
    const record = () => {
      window.lights = [];
      const tick = () => {
        const root = document.documentElement, words = document.querySelector('.hero .words'), lid = window.altioraStage;
        if (words) lights.push({ dark: root.classList.contains('night') || root.classList.contains('dawn'), shown: getComputedStyle(words).opacity === '1' && getComputedStyle(words.parentNode).opacity === '1', cut: words.style.clipPath, pale: !!document.querySelector('.pale'), light: lid ? lid.state.light : 1, t: lid ? lid.state.t : 0, x: lid ? lid.motion.x : 0 });
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const options = { drawn: true, film: false, viewport: { width: 700, height: 460 }, init: record };
    const page = await open(browser, '', options);
    await page.waitForFunction(() => lights.length && lights[lights.length - 1].light === 1 && lights.some((l) => l.light < 1), null, { timeout: 60000 });
    const seen = await page.evaluate(() => lights), dawn = seen.filter((l) => l.light < 1);
    assert.ok(seen[0].dark && seen.every((l) => l.shown || l.x), 'the words are not there from the start');
    assert.ok(seen.every((l) => !l.cut || l.pale), 'words are cut away with nothing in their place');
    assert.ok(dawn.every((l, i) => !i || l.light >= dawn[i - 1].light), 'the light goes back');
    const took = dawn[dawn.length - 1].t - dawn[0].t;
    assert.ok(took > .8 && took < 1.5, `the light takes ${took.toFixed(2)} s`);
    assert.deepEqual(await page.evaluate(() => [document.querySelectorAll('.pale').length, document.querySelector('.hero .words').style.clipPath]), [0, '']);
    await page.reload();
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => lights.some((l) => l.dark)), false, 'it is night again after a reload');
    await page.context().close();
    for (const [what, path, more] of [['a link to Health', '#health', {}], ['a page of our own', '', { referer: url + 'about/' }], ['someone who asked for less motion', '', { reducedMotion: 'reduce' }]]) {
      const other = await open(browser, path, { ...options, ...more });
      await other.waitForTimeout(300);
      assert.equal(await other.evaluate(() => lights.some((l) => l.dark)), false, 'it is night for ' + what);
      await other.context().close();
    }
    const quick = await open(browser, '', options);
    await quick.waitForFunction(() => document.documentElement.classList.contains('dawn'), null, { timeout: 60000, polling: 'raf' });
    await wheel(quick, 100);
    await rests(quick, 1, 'a notch during the first light');
    assert.ok(await quick.evaluate(() => lights.every((l) => l.x < .6 || !l.dark)), 'the night goes on in Health');
    assert.deepEqual([...page.errors, ...quick.errors], []);
  },

  async stamp(browser) {
    const apart = (page, shots, wide, high) => page.evaluate(async ([shots, wide, high]) => {
      const [a, b] = await Promise.all(shots.map(async (data) => {
        const image = new Image(), sheet = document.createElement('canvas');
        image.src = 'data:image/png;base64,' + data;
        await image.decode();
        [sheet.width, sheet.height] = [wide || image.width, high || image.height];
        const pen = sheet.getContext('2d');
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(image, 0, 0, sheet.width, sheet.height);
        return pen.getImageData(0, 0, sheet.width, sheet.height).data;
      }));
      return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
    }, [shots, wide, high]);
    for (const [options, path] of [[{ viewport: { width: 1440, height: 900 } }, ''], [{ ...PHONE, deviceScaleFactor: 2 }, ''], [{ ...PHONE, deviceScaleFactor: 2 }, 'ar/']]) {
      const page = await open(browser, path + '#opportunity', { drawn: true, ...options }), where = ` at ${options.viewport.width}, ${path || 'en/'}`;
      const take = async (x, image) => {
        await page.evaluate((x) => altioraStage.seek(x), x);
        await page.waitForTimeout(500);
        await page.evaluate((x) => altioraStage.seek(x), x);
        await page.waitForTimeout(200);
        if (image) await page.evaluate(async () => { const image = document.querySelector('.stamp img'); image.loading = 'eager'; await image.decode(); document.querySelector('.stamp canvas').remove(); image.style.setProperty('visibility', 'visible', 'important'); });
        const box = await page.evaluate(() => { const b = document.querySelector('.stamp').getBoundingClientRect(); return { x: Math.floor(b.left), y: Math.floor(b.top), width: Math.ceil(b.width), height: Math.ceil(b.height) }; });
        return (await page.screenshot({ clip: box })).toString('base64');
      };
      await page.addStyleTag({ content: '.stamp{animation:none!important}.stamp svg{display:none!important}' });
      const flying = await take(3.99995), landed = await take(4);
      const jump = await apart(page, [flying, landed]);
      assert.ok(jump < 1.5, `the Earth jumps when it lands: ${jump.toFixed(2)}` + where);
      if (!path) {
        const other = await apart(page, [landed, await take(4, true)], 22, 26);
        assert.ok(other < 8, `the Earth that lands is not the printed stamp: ${other.toFixed(2)}` + where);
      }
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  },

  async line(browser) {
    const wrong = [], jobs = [...LANGUAGES], said = JSON.parse(fs.readFileSync(__dirname + '/../content/site.json', 'utf8')).byline;
    const run = async () => {
      for (let lang; (lang = jobs.shift()) !== undefined;) {
        const page = await open(browser, lang, { film: false, without: FRAMES, hasTouch: true, viewport: { width: 1440, height: 900 } });
        await page.evaluate(() => document.fonts.ready);
        for (const [width, height] of [[1440, 900], [1100, 640], [1024, 768], [390, 844], [360, 640], [844, 390]]) {
          await sized(page, width, height);
          for (const stage of [0, 1, 2, 3, 4]) {
            await page.evaluate((n) => { altioraStage.seek(n); }, stage);
            await page.waitForFunction((on) => { const e = document.querySelector('.byline'), c = getComputedStyle(e); return on ? c.visibility === 'visible' && c.opacity === '1' : c.visibility === 'hidden' || c.opacity === '0'; }, stage > 0 && stage < 4, { timeout: 5000 }).catch(() => wrong.push(`${lang} at ${width}: the line is ${stage > 0 && stage < 4 ? 'missing' : 'shown'} at ${PLACES[stage]}`));
            if (stage !== 2) continue;
            const bad = await page.evaluate(() => {
              const box = (q) => { const e = document.querySelector(q), b = e.getBoundingClientRect(); return b.width ? b : null; }, line = box('.byline'), crosses = (b) => b && b.left < line.right && b.right > line.left && b.top < line.bottom - 1 && b.bottom > line.top + 1;
              return [line.left < 4 || line.right > innerWidth - 4 ? 'leaves the window' : '', ...['.nav', '.langs-bar', '.dock', '.knowledge .words h2'].map((q) => (crosses(box(q)) ? 'runs into ' + q : ''))].filter(Boolean);
            });
            for (const what of bad) wrong.push(`${lang || 'en/'} at ${width} by ${height}: the line ${what}`);
          }
          await page.evaluate(() => altioraStage.free());
        }
        if (!lang) assert.equal((await page.locator('.byline').textContent()).trim(), said);
        await page.context().close();
      }
    };
    await Promise.all([run(), run(), run()]);
    const inner = await open(browser, 'start/', { film: false });
    assert.equal(await inner.locator('.byline').isVisible(), false, 'the line shows on inner pages');
    assert.deepEqual(wrong, []);
  },

  async ring(browser) {
    for (const options of [PHONE, SIDEWAYS, { ...PHONE, viewport: { width: 320, height: 568 } }, { viewport: { width: 1440, height: 900 } }]) {
      const page = await open(browser, '#opportunity', options), { width, height } = options.viewport;
      await rests(page, 3, 'a link to Opportunity');
      const found = await page.evaluate(() => {
        const dock = document.querySelector('.dock').getBoundingClientRect(), under = [];
        let letters = 0;
        for (const text of document.querySelector('.inscription').querySelectorAll('text')) for (let i = 0; i < text.getNumberOfChars(); i++) {
          const p = text.getStartPositionOfChar(i), at = new DOMPoint(p.x, p.y).matrixTransform(text.getScreenCTM());
          letters++;
          if (dock.height && at.x > dock.left && at.x < dock.right && at.y > dock.top && at.y < dock.bottom) under.push(text.textContent[i]);
        }
        return { letters, under: under.join('') };
      });
      assert.ok(found.letters > 40, `there are ${found.letters} letters round the Earth at ${width} by ${height}`);
      assert.equal(found.under, '', `letters round the Earth lie in the menu at ${width} by ${height}`);
      await page.context().close();
    }
  },

  async sun(browser) {
    const sun = (page) => page.evaluate(() => { const s = altioraHeader.state, bar = (document.querySelector('.dock').offsetHeight ? document.querySelector('.dock') : document.querySelector('.bar')).getBoundingClientRect(); return { x: bar.left + s.at, y: bar.top + bar.height / 2, stops: s.stops.map((v) => v + bar.left), goal: s.goal }; });
    const resting = (page, goal) => page.waitForFunction((goal) => { const s = altioraHeader.state; return s.goal === goal && Math.abs(s.at - s.stops[goal]) < .5 && !s.drag; }, goal, { timeout: 10000 }).catch(async () => assert.fail('the sun does not rest at ' + PLACES[goal + 1] + ': ' + JSON.stringify(await sun(page))));
    for (const lang of ['', 'ar/']) {
      const page = await open(browser, lang + '#health');
      await resting(page, 0);
      const from = await sun(page);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move((from.stops[0] + from.stops[1]) / 2, from.y, { steps: 5 });
      await until(page, () => Math.abs(altioraStage.motion.x - 1.5) < .1 && altioraStage.motion.held, null, lang + ' the film does not follow the sun');
      await page.mouse.move(from.stops[1] + (from.stops[2] - from.stops[1]) * .7, from.y, { steps: 6 });
      await page.mouse.up();
      await rests(page, 3, lang + ' the sun let go near Opportunity');
      await resting(page, 2);
      assert.equal((await now(page)).address, new URL(url).pathname + lang + '#opportunity');
      const last = await sun(page);
      await page.mouse.move(last.x, last.y);
      await page.mouse.down();
      await page.mouse.move(last.stops[2] + (last.stops[1] - last.stops[2]) * .3, last.y, { steps: 4 });
      await page.mouse.up();
      await rests(page, 2, lang + ' the sun moved a little and let go');
      await resting(page, 1);
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  },
};

(async () => {
  const browser = await chromium.launch({ executablePath, args: GL });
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
