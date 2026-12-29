const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }), p = await c.newPage();
  await p.goto(process.argv[2] + '/opportunities/'); await p.waitForTimeout(400);
  await p.locator('#filters-toggle').tap(); await p.waitForTimeout(300);
  console.log(await p.evaluate(() => { const e = document.activeElement; return [e.id || e.outerHTML.slice(0, 60), e.matches(':focus-visible'), getComputedStyle(e).outlineStyle].join(' '); }));
  await b.close();
})();
