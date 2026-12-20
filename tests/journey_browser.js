// Run via python3 -m unittest tests.test_journey. No test hooks in the site.
const assert = require('node:assert/strict');
const fs = require('node:fs');
try { require.resolve('playwright'); } catch { process.exit(77); }
const { chromium } = require('playwright');
const executablePath = [chromium.executablePath(), '/usr/bin/chromium'].find(p => fs.existsSync(p));
if (!executablePath) process.exit(77);

const url = process.argv[2];
const names = ['Health', 'Knowledge', 'Opportunity'];
async function settled(page, i, focus = false) {
  await page.waitForFunction(i => !document.querySelectorAll('.view')[i].inert, i, {timeout: 6500});
  assert.equal(await page.locator('.view:not([inert]) h1').innerText(), names[i]);
  assert.equal(await page.locator('nav a[aria-current]').innerText(), names[i]);
  assert.equal(await page.locator('.directions').evaluate(el => el.inert), false);
  assert.equal(await page.locator('.travelling').count(), 0);
  if (focus) {
    assert.equal(await page.locator('h1:focus').innerText(), names[i]);
    assert.equal(await page.locator('.spoken').textContent(), '');
  } else {
    assert.equal(await page.locator('.spoken').textContent(), names[i]);
  }
}

async function exercise(browser) {
  const errors = [];
  const page = await browser.newPage({timezoneId: 'America/New_York'});
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => { if (!req.url().startsWith(url)) errors.push(req.url()); });
  await page.goto(url + '#knowledge');
  await settled(page, 1);
  await page.waitForFunction(() => document.querySelector('[data-art="aerial"]').naturalWidth > 0);
  const globes = await page.evaluate(() => performance.getEntriesByType('resource')
    .filter(r => r.name.includes('assets/sphere')).map(r => r.name));
  assert.equal(globes.length, 1);
  assert.match(globes[0], /sphere8\./);
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('.travelling.ascent');
  assert.equal(await page.locator('.view[inert]').count(), 3);
  assert.equal(await page.locator('.directions').evaluate(el => el.inert), true);
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.aerial')).visibility === 'visible');
  assert.equal(await page.locator('.content h1').evaluateAll(els => els.every(el =>
    getComputedStyle(el).opacity === '0' && getComputedStyle(el).filter === 'none')), true);
  await settled(page, 2, true);
  await page.locator('.directions :visible.right').click();
  await page.waitForSelector('.travelling.dawn');
  await settled(page, 0, true);
  await page.mouse.wheel(0, 100);
  await page.waitForSelector('.travelling.coastal');
  await page.waitForTimeout(220);
  await page.locator('.nav [data-to="2"]').click();
  await page.keyboard.press('Home');
  await settled(page, 0, true);
  await page.goBack();
  await settled(page, 2);
  await page.goForward();
  await page.waitForSelector('.travelling.dawn');
  await page.emulateMedia({reducedMotion: 'reduce'});
  await settled(page, 0);
  await page.keyboard.press('End');
  await settled(page, 2, true);
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  assert.equal(await page.locator('.bloom').evaluate(el => getComputedStyle(el).opacity), '0');
  assert.deepEqual(errors, []);
  const phone = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true});
  await phone.goto(url);
  await phone.locator('.mobile-menu').tap();
  await phone.locator('dialog [data-to="1"]').tap();
  await settled(phone, 1, true);
  const noJS = await browser.newPage({javaScriptEnabled: false});
  await noJS.goto(url);
  assert.deepEqual(await noJS.locator('noscript a').allTextContents(), ['What we do', 'Team', 'Start here']);
}
// Drive only the page clock. Read real layout, image sources and transforms
// in Chromium, including both sides of each cut. No media capture required.
async function geometry(browser, width, height, deviceScaleFactor) {
  const page = await browser.newPage({viewport: {width, height}, deviceScaleFactor});
  await page.goto(url);
  await page.waitForFunction(() => [...document.querySelectorAll('[data-art]')].every(i => i.naturalWidth));
  await page.evaluate(() => {
    let now = performance.now(), id = 0;
    const queued = new Map();
    performance.now = () => now;
    window.requestAnimationFrame = fn => { queued.set(++id, fn); return id; };
    window.cancelAnimationFrame = key => queued.delete(key);
    function tick(ms) {
      now += ms;
      const batch = [...queued.values()];
      queued.clear();
      batch.forEach(fn => fn(now));
    }
    const get = s => document.querySelector(s);
    const go = i => get('.nav [data-to="' + i + '"]').click();
    const box = s => get(s).getBoundingClientRect();
    const check = (condition, msg) => { if (!condition) throw Error(innerWidth + 'px ' + msg); };
    function shore() {
      const left = box('.shore').x;
      const fixed = ['.photo img', '.sunlight', '.sea img', '.evening img', '.sun'].map(s => {
        const {x,y,width,height} = box(s);
        return [x - left, y, width, height, get(s).currentSrc, getComputedStyle(get(s)).opacity];
      });
      return {left, fixed};
    }
    function pan(destination) {
      const initial = shore();
      let last = initial.left;
      go(destination);
      for (let i = 0; get('.travelling') && i < 100; i++) {
        const {left, fixed} = shore();
        const drift = (left - last) * (destination === 1 ? -1 : 1);
        check(drift >= -.01 && drift < innerWidth * .05, 'pan changed direction or jumped');
        check(Math.abs(left * devicePixelRatio - Math.round(left * devicePixelRatio)) < .01, 'subpixel pan');
        fixed.forEach((row, j) => row.forEach((v, k) => {
          const ref = initial.fixed[j][k];
          check(k < 4 ? Math.abs(v - ref) < .02 : v === ref, 'shore changed at ' + i + '/' + j + '/' + k);
        }));
        last = left;
        tick(1000 / 60);
      }
      check(!get('.travelling') && Math.abs(shore().left - initial.left) >= innerWidth, 'pan never landed');
    }
    function climb(destination) {
      go(destination);
      let elapsed = 0, overhead = 0, beaconError = 0, previousBand;
      const angles = new Set();
      while (get('.travelling') && elapsed < 1600) {
        const city = getComputedStyle(get('.aerial')).visibility === 'visible';
        const space = get('.orbit').style.opacity === '1';
        angles.add(space ? 'space' : city ? 'city' : 'sea');
        if (city && Number(get('.dusk').style.opacity) < .1 && Number(get('.air').style.opacity) < .1)
          overhead += 10;
        if (Number(get('.air').style.opacity) > .05) {
          const y = box('.air').y;
          if (previousBand != null) {
            const delta = (y - previousBand) * (destination === 2 ? 1 : -1);
            check(delta >= -.01 && delta <= box('.pan').height * .03, 'atmosphere changed direction or jumped');
          }
          previousBand = y;
        }
        if (Number(get('.beacon').style.opacity) > .25) {
          const shot = box(city ? '.aerial img' : '.evening img');
          const lamp = box('.beacon');
          const dx = shot.x + shot.width * (city ? .504 : .7576) - lamp.x - lamp.width / 2;
          const dy = shot.y + shot.height * (city ? .43 : .209) - lamp.y - lamp.height / 2;
          beaconError = Math.max(beaconError, Math.hypot(dx, dy));
        }
        elapsed += 10;
        tick(10);
      }
      check(!get('.travelling') && elapsed <= 1350, 'climb too long');
      check(previousBand != null && angles.size === 3 && overhead >= 170, 'no clear city beat');
      check(beaconError < 2, 'beacon drift ' + beaconError);
    }
    function direct(destination) {
      const photos = [get('.photo img'), get('.planet img')];
      const limits = photos.map(img => Math.max(img.getBoundingClientRect().width, img.naturalWidth / devicePixelRatio));
      go(destination);
      let covered = false;
      for (let i = 0; get('.travelling') && i < 100; i++) {
        photos.forEach((img, k) => check(img.getBoundingClientRect().width <= limits[k] + .05, 'extra enlargement'));
        // No dead zone at either end, even when no lens zoom is possible.
        if (i > 0 && i * 1000 / 60 < (destination === 2 ? 1300 : 1500) - 1)
          check(Number(get('.bloom').style.opacity) > 0, 'light stalled near the end of a direct shot');
        covered ||= get('.wash').style.opacity === '1';
        tick(1000 / 60);
      }
      check(covered && !get('.travelling'), 'uncovered light match');
    }
    pan(1);
    climb(2);
    climb(1);
    pan(0);
    tick(1700);
    go(1);
    tick(230);
    const turn = shore();
    go(0);
    check(JSON.stringify(turn) === JSON.stringify(shore()), 'reversal moved the shore');
    tick(240);
    check(!get('.travelling') && Number(get('.sunlight').style.opacity) > .16, 'reversal reset the sunrise');
    direct(2);
    direct(0);
  });
  await page.close();
}

// The first camera measurement normally follows Health's decode. A visitor
// who presses a key before that point must still get the right destination.
async function earlyNavigation(browser) {
  const page = await browser.newPage({timezoneId: 'America/Sao_Paulo'});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => Object.defineProperty(globalThis, 'Temporal', {value: undefined}));
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/portrait.*.webp', async route => {
    await gate;
    await route.continue();
  });
  await page.goto(url, {waitUntil: 'domcontentloaded'});
  try {
    assert.equal(await page.locator('.photo img').evaluate(img => img.naturalWidth), 0);
    await page.keyboard.press('ArrowRight');
    await page.waitForSelector('.travelling.coastal');
    await settled(page, 1, true);
    const left = await page.locator('.shore').evaluate(el => el.getBoundingClientRect().x);
    assert.ok(Math.abs(left + 1.24 * page.viewportSize().width) <= 0.5);
    await page.waitForFunction(() => document.querySelector('.planet img').naturalWidth > 0);
    assert.match(await page.locator('.planet img').getAttribute('src'), /sphere9\./);
  } finally {
    release();
  }
  await page.waitForFunction(() => document.querySelector('.photo img').naturalWidth > 0);
  await settled(page, 1, true);
  assert.deepEqual(errors, []);
  await page.close();
}

// A late overhead view must wait for the next trip, even if it loads while
// the current camera would normally be above the city.
async function lateAerial(browser) {
  const page = await browser.newPage();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await page.route('**/aerial.*.webp', async route => {
    await gate;
    await route.continue();
  });
  await page.goto(url + '#knowledge', {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => document.querySelector('.planet img').naturalWidth > 0);
  await page.evaluate(() => {
    window.insertions = 0;
    const aerial = document.querySelector('.aerial');
    new MutationObserver(() => {
      if (aerial.style.visibility === 'visible') window.insertions++;
    }).observe(aerial, {attributes: true});
  });
  await page.keyboard.press('End');
  await page.waitForFunction(() => +document.querySelector('.dusk').style.opacity > .65);
  release();
  await settled(page, 2, true);
  assert.equal(await page.evaluate(() => window.insertions), 0);
  await page.waitForFunction(() => document.querySelector('.aerial img').naturalWidth > 0);
  await page.keyboard.press('ArrowLeft');
  await settled(page, 1, true);
  assert.ok(await page.evaluate(() => window.insertions > 0));
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath});
  try {
    await exercise(browser);
    await geometry(browser, 1440, 900, 1);
    await geometry(browser, 390, 844, 3);
    await earlyNavigation(browser);
    await lateAerial(browser);
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
