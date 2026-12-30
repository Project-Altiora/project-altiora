const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const state = (page) => page.evaluate(() => ({
  open: !!document.querySelector('dialog.profile[open]'), full: !!document.querySelector('dialog.profile.full'), name: (document.querySelector('dialog.profile h2') || {}).textContent, at: location.pathname + location.hash,
  hidden: [...document.querySelectorAll('.avatar')].filter((a) => a.style.visibility).length, focus: (document.activeElement.closest('.member') || {}).id || document.activeElement.className, entries: history.length,
}));
async function until(page, want, what) {
  let now;
  for (let i = 0; i < 80; i++) {
    now = await state(page);
    if (Object.entries(want).every(([k, v]) => now[k] === v)) return now;
    await page.waitForTimeout(50);
  }
  throw new Error(what + ': ' + JSON.stringify(now) + ' instead of ' + JSON.stringify(want));
}
const still = (page) => page.waitForTimeout(900);
const TEAM = '/team/', ids = Object.keys(cfg.people), names = Object.values(cfg.people), at = (i) => ((i % ids.length) + ids.length) % ids.length;
const shown = (i) => ({ open: true, full: true, hidden: 0, name: names[at(i)], at: TEAM + '#' + ids[at(i)] }), gone = { open: false, hidden: 0, at: TEAM };

async function open(page, i, phone) {
  const spot = await page.evaluate((i) => { const e = document.querySelectorAll('.member .avatar')[i]; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, i);
  await page.waitForTimeout(80);
  if (phone) await page.touchscreen.tap(...spot); else await page.mouse.click(...spot);
}

async function moves(browser, phone) {
  const v = await visit(browser, { width: phone ? 390 : 1440, name: 'profile-', options: phone ? { height: 844, context: { isMobile: true, hasTouch: true } } : {} }), { page } = v;
  await page.goto(cfg.base + TEAM); await page.waitForSelector('.crew.set'); await page.waitForTimeout(1700);
  await v.step('a press opens the person, and the picture on the page is there again', async () => {
    const before = (await state(page)).entries;
    await open(page, 2, phone); const now = await until(page, shown(2), 'after the press');
    expect(now.entries === before + 1 && /profile-close/.test(now.focus), 'one step in the history and the focus on Close: ' + JSON.stringify(now));
  });
  await v.step('keys and buttons turn to the next and the last person, also quicker than the picture', async () => {
    const before = (await state(page)).entries;
    await page.keyboard.press('ArrowRight'); await until(page, shown(3), 'one key');
    await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(90); await page.keyboard.press('ArrowLeft'); await until(page, shown(1), 'two quick keys');
    await page.click('.profile-next'); await until(page, shown(2), 'Next');
    await page.click('.profile-prev'); await page.waitForTimeout(120); await page.click('.profile-prev'); await page.waitForTimeout(120); await page.click('.profile-prev'); await until(page, shown(-1), 'round the end');
    await page.click('.profile-next'); await until(page, shown(0), 'round the end again');
    expect((await state(page)).entries === before, 'turning adds steps to the history');
  });
  await v.step('Escape closes, the focus is on the person last seen, Forward and Back open and close', async () => {
    await page.keyboard.press('ArrowRight'); await until(page, shown(1), 'one key');
    await page.keyboard.press('Escape'); await until(page, { ...gone, focus: ids[1] }, 'Escape');
    await page.goForward(); await until(page, shown(1), 'Forward');
    await page.goBack(); await until(page, gone, 'Back');
  });
  await v.step('it can be turned round at any moment and leaves nothing behind', async () => {
    await open(page, 2, phone); await page.waitForTimeout(160); await page.keyboard.press('Escape'); await until(page, gone, 'closed while it opens'); await still(page);
    await page.goForward(); await until(page, shown(2), 'open again'); await page.keyboard.press('Escape'); await page.waitForTimeout(140); await page.goForward(); await until(page, shown(2), 'opened while it closes'); await still(page);
    await until(page, shown(2), 'and still open');
    for (let i = 0; i < 5; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(80); }
    await until(page, gone, 'Escape again and again'); await still(page); await until(page, gone, 'and still closed');
    const left = await page.evaluate(() => document.querySelectorAll('.p-face').length + document.querySelector('.p-ring').getAnimations({ subtree: true }).length);
    expect(!left, left + ' things of the profile are still on the page');
  });
  await v.step('an address turns to its person', async () => {
    for (const i of [3, 1]) { await page.evaluate((x) => { location.hash = x; }, ids[i]); await until(page, shown(i), 'a new address'); }
    await page.click('.profile-close'); await until(page, { open: false, hidden: 0 }, 'Close');
  });
  if (phone) {
    const cdp = await v.ctx.newCDPSession(page);
    const swipe = async (from, to, ms, down = 0) => {
      const n = Math.max(3, Math.round(ms / 14)); let t = Date.now() / 1000;
      const send = (type, k) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: from + (to - from) * k, y: 600 + down * k }], timestamp: t });
      await send('touchStart', 0);
      for (let i = 1; i <= n; i++) { t += ms / n / 1000; await send('touchMove', i / n); await page.waitForTimeout(ms / n); }
      t += .004; await send('touchEnd');
    };
    await v.step('a finger turns the wheel, and letting go always finishes the turn', async () => {
      await page.goto(cfg.base + TEAM); await page.waitForSelector('.crew.set'); await page.waitForTimeout(1700);
      await open(page, 2, phone); await until(page, shown(2), 'a tap');
      for (const [what, stroke, want] of [['to the left', [300, 120, 120], 3], ['to the right', [100, 280, 120], 2], ['the smallest quick one', [250, 220, 60], 3], ['a slow one', [300, 170, 600], 4]]) { await swipe(...stroke); await until(page, shown(want), what); await still(page); }
      await swipe(300, 120, 90); await page.waitForTimeout(110); await swipe(300, 120, 90); await until(page, shown(6), 'two quick ones');
      await still(page); await swipe(200, 206, 160, -180); await still(page); await until(page, shown(6), 'a stroke upwards');
    });
  } else {
    await v.step('the mouse pulls the portrait, presses the next face, and can still select words', async () => {
      await open(page, 2, phone); await until(page, shown(2), 'a press');
      const pull = async (way) => { await page.mouse.move(400, 450); await page.mouse.down(); for (let i = 1; i <= 8; i++) { await page.mouse.move(400, 450 + way * i * 22); await page.waitForTimeout(12); } await page.mouse.up(); };
      await pull(-1); await until(page, shown(3), 'upwards'); await still(page);
      await pull(1); await until(page, shown(2), 'downwards'); await still(page);
      const next = await page.evaluate(() => { const b = [...document.querySelectorAll('.p-photo')].map((e) => e.getBoundingClientRect()).filter((b) => b.top < innerHeight - 20).sort((a, b) => b.top - a.top)[0]; return [b.left + b.width / 2, Math.min(innerHeight - 12, b.top + 20)]; });
      await page.mouse.click(...next); await until(page, shown(3), 'the face below'); await still(page);
      const words = await page.evaluate(() => { const b = document.querySelector('.profile-text p').getBoundingClientRect(); return [b.left + 2, b.top + 12, b.right]; });
      await page.mouse.move(words[0], words[1]); await page.mouse.down(); await page.mouse.move(words[0] + 160, words[1], { steps: 5 }); await page.mouse.up();
      expect((await page.evaluate(() => String(getSelection()))).length > 4, 'the words cannot be selected'); await until(page, shown(3), 'after selecting words');
      await page.setViewportSize({ width: 1000, height: 1100 }); await still(page); await until(page, shown(3), 'another window');
      await page.setViewportSize({ width: 1440, height: 900 }); await page.click('.profile-close'); await until(page, gone, 'Close');
    });
  }
  await v.close();
}

async function calm(browser) {
  const v = await visit(browser, { width: 1440, name: 'profile-calm-', options: { context: { reducedMotion: 'reduce' } } }), { page } = v;
  await page.goto(cfg.base + TEAM); await page.waitForSelector('.crew.set');
  await v.step('with reduced motion everything is there at once', async () => {
    const quiet = async (what) => { const n = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length); expect(!n, what + ': ' + n + ' things move'); };
    await quiet('the page'); await page.evaluate(() => document.querySelectorAll('.profile-link')[2].click()); await quiet('a press'); await until(page, shown(2), 'a press');
    await page.click('.profile-next'); await quiet('Next'); await until(page, shown(3), 'Next'); await page.keyboard.press('Escape'); await quiet('Escape'); await until(page, gone, 'Escape');
    await page.click('.view'); await quiet('the list');
  });
  await v.close();
}

run(async (browser) => { out.axe.none = {}; await moves(browser, false); await moves(browser, true); await calm(browser); });
