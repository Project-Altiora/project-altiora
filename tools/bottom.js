const { chromium } = require('playwright');
const [, , base, out, path = 'about/', y = '900', h = '844'] = process.argv;
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: +h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await c.newPage();
  await p.goto(base + '/' + path);
  await p.evaluate((y) => scrollTo(0, y), +y);
  await p.waitForTimeout(900);
  await p.screenshot({ path: out, clip: { x: 0, y: +h - 260, width: 390, height: 260 } });
  await b.close();
})();
