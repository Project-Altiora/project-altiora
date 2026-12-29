const { chromium } = require('playwright');
const [, , url, size, out, y = '0', js = ''] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), b = await chromium.launch(), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 700, isMobile: w < 700 }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto(url); await p.waitForTimeout(900);
  if (y.startsWith('#') || y.startsWith('.')) await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start', behavior: 'instant' }), y); else await p.evaluate((t) => scrollTo(0, t), +y);
  await p.waitForTimeout(400);
  if (js) { console.log(JSON.stringify(await p.evaluate(js))); await p.waitForTimeout(500); }
  await p.screenshot({ path: out }); await b.close();
})();
