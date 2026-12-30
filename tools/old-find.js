const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, ...(w < 700 ? { isMobile: true, hasTouch: true } : {}) })).newPage();
    await p.goto('http://127.0.0.1:4805/opportunities/'); await p.waitForTimeout(2500); await p.screenshot({ path: `cmp/old16-find-${w}.png` });
  }
  await b.close();
})();
