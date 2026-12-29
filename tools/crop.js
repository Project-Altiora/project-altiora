const { chromium } = require('playwright');
const [, , url, wh, dsf, sel, out, js = '', wait = '900'] = process.argv;
(async () => {
  const [w, h] = wh.split('x').map(Number), b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +dsf, hasTouch: w < 700, isMobile: w < 700 }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto(url); await p.waitForTimeout(+wait);
  if (js) { console.log(JSON.stringify(await p.evaluate(js))); await p.waitForTimeout(600); }
  if (sel.includes(',')) { const [x, y, cw, ch] = sel.split(',').map(Number); await p.screenshot({ path: out, clip: { x, y, width: cw, height: ch } }); }
  else await p.locator(sel).first().screenshot({ path: out });
  await b.close();
})();
