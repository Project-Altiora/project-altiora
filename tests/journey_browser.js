const assert = require('node:assert/strict');
const fs = require('node:fs');
try { require.resolve('playwright'); } catch { process.exit(77); }
const { chromium } = require('playwright');
const executablePath = [chromium.executablePath(), '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
if (!executablePath) process.exit(77);

const [, , url, only] = process.argv;
const copy = JSON.parse(fs.readFileSync(__dirname + '/../content/home.json', 'utf8'));
const NAMES = ['hero', 'health', 'knowledge', 'opportunity'];
const REST = [0, 1.35, 3.35, 6];
const plain = (s) => s.replace(/\*/g, '').replace(/\s+/g, ' ').trim();

async function open(browser, options = {}, path = '', film = true) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('request', (r) => { if (!r.url().startsWith(url) && !/^(blob|data):/.test(r.url())) page.errors.push('outside request ' + r.url()); });
  page.on('response', (r) => { if (r.status() >= 400) page.errors.push(r.status() + ' ' + r.url()); });
  await page.goto(url + path);
  if (film) await page.evaluate(() => dispatchEvent(new Event('pointermove')));
  if (film) await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
  return page;
}
const place = (page) => page.evaluate(() => scrollY / document.querySelector('.stage').offsetHeight);
const at = (page, i, timeout = 20000) => page.waitForFunction(([y, i]) => {
  const words = [...document.querySelectorAll('.scene .words')].map((w) => +(w.style.opacity || 1));
  return Math.abs(scrollY / document.querySelector('.stage').offsetHeight - y) < .002 && words.every((o, j) => o === (i === j ? 1 : 0));
}, [REST[i], i], { timeout });
const boxes = (page) => page.evaluate(() => JSON.stringify([...document.querySelectorAll('.scene .words *')].map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10); })));
const wheel = async (page, by, n = 4) => { for (let i = 0; i < n; i++) { await page.mouse.wheel(0, by); await page.waitForTimeout(50); } };
const record = (page) => page.evaluate(() => {
  window.path = [];
  const tick = () => { path.push([scrollY, ...[...document.querySelectorAll('.scene .words')].map((w) => +w.style.opacity)]); requestAnimationFrame(tick); };
  tick();
});

const checks = {
  async scrolling(browser) {
    const page = await open(browser);
    const still = await boxes(page);
    await page.mouse.move(640, 400);
    await at(page, 0);
    for (const i of [1, 2, 3]) {
      await wheel(page, 100);
      await page.waitForTimeout(500);
      assert.equal(await boxes(page), still, 'text moved while the picture did');
      await at(page, i);
      assert.equal(await page.locator('.nav a[aria-current]').innerText(), copy.scenes ? copy.scenes[NAMES[i]].label : NAMES[i][0].toUpperCase() + NAMES[i].slice(1));
    }
    await page.waitForTimeout(500);
    const one = await page.locator('.stage').screenshot();
    await page.waitForTimeout(400);
    assert.ok(one.equals(await page.locator('.stage').screenshot()), 'the settled frame is not still');
    for (const i of [2, 1, 0]) {
      await wheel(page, -100);
      await at(page, i);
      assert.equal(await boxes(page), still);
    }
    assert.equal(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), 0);
    assert.deepEqual(page.errors, []);
  },

  async travelling(browser) {
    for (const [i, name] of [[1, 'health'], [2, 'knowledge'], [3, 'opportunity']]) {
      const link = await open(browser, {}, '#' + name, false);
      await at(link, i, 5000);
      await link.context().close();
    }
    const page = await open(browser, {}, '#opportunity');
    await at(page, 3);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.tone), 'dark');
    await record(page);
    await page.locator('.nav a[data-scene="health"]').click();
    await at(page, 1);
    const path = await page.evaluate(() => path), height = await page.evaluate(() => innerHeight);
    const steps = path.slice(1).map((p, i) => p[0] - path[i][0]);
    assert.ok(Math.max(...steps) <= 0, 'the way back turned round');
    assert.ok(Math.max(...steps.map(Math.abs)) < height * .75, 'the way back jumped');
    assert.ok(path.every((p) => p[3] === 0), 'text of a passed scene showed');
    assert.equal(await page.evaluate(() => location.hash), '#health');
    await page.goBack();
    await at(page, 3);
    await page.goForward();
    await at(page, 1);
    await page.locator('.nav a[data-scene="opportunity"]').click();
    await page.waitForTimeout(700);
    await wheel(page, -40, 1);
    const held = await place(page);
    assert.ok(held > REST[1] && held < REST[3], 'the wheel does not take over a trip');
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
    await page.keyboard.press('PageDown');
    await at(page, 1);
    assert.equal(await page.locator('h1').count(), 1);
    const small = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await small.locator('.menu summary').tap();
    await small.keyboard.press('Escape');
    assert.equal(await small.locator('.menu').evaluate((m) => m.open), false);
    await small.locator('.menu summary').tap();
    await small.locator('.menu-box a[data-scene="knowledge"]').tap();
    await at(small, 2);
    assert.equal(await small.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual([...page.errors, ...small.errors], []);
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
