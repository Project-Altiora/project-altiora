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
(async () => {
  const browser = await chromium.launch({executablePath});
  try { await exercise(browser); } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode = 1;});
