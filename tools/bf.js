const { chromium } = require('playwright');
(async () => {
  for (const [name, args] of [['plain', []], ['new headless', ['--headless=new']], ['no speculation', ['--disable-features=SpeculationRules']], ['more', ['--enable-features=BackForwardCache:ignore_outstanding_network_request_for_testing/true']]]) {
    const b = await chromium.launch({ ignoreDefaultArgs: ['--disable-back-forward-cache'], args });
    for (const base of process.argv.slice(2)) {
      const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
      await p.goto(base + '/programmes/'); await p.waitForTimeout(600);
      await p.evaluate(() => { window.mine = 7; });
      await p.click('.programme-link'); await p.waitForTimeout(1200);
      await p.goBack(); await p.waitForTimeout(1200);
      console.log(name, base, await p.evaluate(() => [window.mine, scrollY, JSON.stringify(performance.getEntriesByType('navigation')[0].notRestoredReasons)].join(' ')).catch((e) => e.message.slice(0, 200)));
    }
    await b.close();
  }
})();
