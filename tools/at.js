const { chromium } = require('playwright');
const [, , url, w, h, out, list] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +(process.env.DSF || 1), hasTouch: +w < 700, isMobile: +w < 700, reducedMotion: process.env.CALM ? 'reduce' : null, javaScriptEnabled: !process.env.NOJS });
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto(url); await p.waitForTimeout(2500);
  let i = 0;
  for (const s of list.split('|')) {
    if (process.env.NOJS) { await p.mouse.move(+w / 2, +h / 2); await p.mouse.wheel(0, +s || 0); } else await p.evaluate((s) => { const [q, by = 0] = s.split('+'), e = q && isNaN(q) ? document.querySelector(q) : null; scrollTo(0, e ? scrollY + e.getBoundingClientRect().top + +by : +q); }, s);
    await p.waitForTimeout(1300);
    await p.screenshot({ path: `${out}-${i++}.png` });
  }
  await b.close();
})();
