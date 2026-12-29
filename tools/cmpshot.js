const { chromium } = require('playwright');
const [, , out, ...jobs] = process.argv;
(async () => {
  const b = await chromium.launch();
  for (const [i, job] of jobs.entries()) {
    const [url, size, picks = '0,2', extra = ''] = job.split('@'), [w, h] = size.split('x').map(Number);
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
    await p.goto(url); await p.waitForTimeout(600);
    await p.evaluate((n) => { const c = [...document.querySelectorAll('.opp [data-compare]')]; for (const i of n) c[i].click(); document.querySelector('#show-compare').click(); }, picks.split(',').map(Number));
    await p.waitForSelector('#compare-table td'); await p.waitForTimeout(500); if (extra) await p.evaluate(extra);
    await p.screenshot({ path: `${out}-${i}.png` }); await c.close();
  }
  await b.close();
})();
