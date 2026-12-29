const { chromium } = require('playwright');
(async () => {
  for (const options of [{}, { channel: 'chromium' }]) {
    const b = await chromium.launch(options), base = process.argv[2] || 'http://127.0.0.1:4802';
    const c = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, javaScriptEnabled: false }), p = await c.newPage();
    await p.goto(base + '/about/');
    await p.locator('.menu>summary').click();
    await p.locator('.menu-box>a[href*="team"]').click();
    await p.waitForURL('**/team/');
    const t0 = Date.now();
    for (let i = 0; i < 12; i++) {
      const s = await p.evaluate(() => { const s = document.querySelector('.menu>summary'), r = s.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return JSON.stringify([e && e.tagName, document.getAnimations().map((a) => a.effect.pseudoElement + ' ' + a.playState + ' ' + a.currentTime), !!document.activeViewTransition]); });
      console.log(Date.now() - t0, s);
      await p.waitForTimeout(200);
    }
    await b.close();
  }
})();
