const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const forced of ['active', 'none']) for (const low of [0, 1]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, forcedColors: forced, reducedMotion: 'reduce' }), p = await c.newPage();
    await p.goto('http://127.0.0.1:4806/about/'); await p.waitForTimeout(500);
    if (low) await p.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' })); await p.waitForTimeout(400);
    await p.evaluate(() => { window.log = []; const t0 = performance.now(), say = (x) => log.push(Math.round(performance.now() - t0) + ' ' + x); for (const t of ['click', 'scroll', 'focusin', 'focusout', 'pointerdown', 'pointerup']) addEventListener(t, (e) => say(t + ' ' + (e.target.tagName || 'window') + '.' + (e.target.className || '') + (e.detail ? ' ' + e.detail : '')), true); const m = document.querySelector('.menu'); m.addEventListener('toggle', () => say('toggle ' + m.open)); for (const t of ['unfold', 'fold', 'drop']) document.querySelector('.bar').addEventListener(t, () => say(t)); });
    await p.locator('.menu > summary').click(); await p.waitForTimeout(700);
    console.log(forced, low ? 'end of the page' : 'top', JSON.stringify(await p.evaluate(() => ({ open: document.querySelector('.menu').open, langs: document.querySelector('.langs-box > summary').getBoundingClientRect().toJSON(), log }))));
    await p.locator('.langs-box > summary').click({ timeout: 3000 }).catch((e) => console.log('   ', e.message.split('\n')[0]));
    console.log('   then', JSON.stringify(await p.evaluate(() => ({ menu: document.querySelector('.menu').open, langs: document.querySelector('.langs-box').open, log: log.slice(-12) }))));
    await c.close();
  }
  await b.close();
})();
