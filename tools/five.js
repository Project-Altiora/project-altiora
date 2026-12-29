const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  for (const base of process.argv.slice(2)) {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
    await c.addInitScript(() => { addEventListener('scroll', () => console.log('scroll', location.pathname, scrollY, Math.round(performance.now())), true); addEventListener('pageshow', (e) => console.log('show', location.pathname, e.persisted, scrollY, JSON.stringify((performance.getEntriesByType('navigation')[0] || {}).notRestoredReasons || null))); });
    const p = await c.newPage();
    p.on('console', (m) => console.log(m.text().slice(0, 600)));
    console.log('==', base);
    await p.goto(base + '/programmes/'); await p.waitForTimeout(1000);
    await p.click('.programme-link'); await p.waitForTimeout(1500);
    await p.goBack(); await p.waitForTimeout(1500);
    await p.goForward(); await p.waitForTimeout(1500);
    console.log('end', await p.evaluate(() => scrollY));
    await c.close();
  }
  await b.close();
})();
