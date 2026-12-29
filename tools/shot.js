const { chromium } = require('playwright');
(async () => {
  const [url, w, h, out, sel, js] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DSF || 1), hasTouch: +w < 700, isMobile: +w < 700, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference', forcedColors: process.env.FORCED ? 'active' : 'none' });
  const p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto(url);
  await p.waitForTimeout(+(process.env.WAIT || 900));
  if (sel && sel !== '-') { await p.evaluate((s) => { const e = document.querySelector(s); e.scrollIntoView({ block: 'start' }); }, sel); await p.waitForTimeout(900); await p.evaluate((s) => { const e = document.querySelector(s); scrollBy(0, e.getBoundingClientRect().top - 110); }, sel); await p.waitForTimeout(500); }
  if (js) { console.log(JSON.stringify(await p.evaluate(js))); await p.waitForTimeout(+(process.env.AFTER || 600)); }
  await p.screenshot({ path: out });
  await b.close();
})();
