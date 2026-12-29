const { chromium } = require('playwright');
const [, , base, sizes = '1440x900,1440x789,1280x800,1024x768,390x664', langs = ',ar/,ru/,fr/,ur/,hi/,bn/,es/,pt/,id/,zh/', route = 'opportunities/'] = process.argv;
(async () => {
  const b = await chromium.launch();
  for (const size of sizes.split(',')) {
    const [w, h] = size.split('x').map(Number);
    const row = await Promise.all(langs.split(',').map(async (l) => {
      const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
      await p.goto(base + '/' + l + route); await p.waitForTimeout(600); if (w < 961) await p.evaluate(() => document.querySelector('#filters-toggle').click()); await p.waitForTimeout(200);
      const r = await p.evaluate(() => { const f = document.querySelector('#filters'), s = getComputedStyle(f); return [f.offsetHeight, f.offsetWidth, f.classList.contains('stays') ? 'stays' : '-', document.documentElement.scrollWidth > document.documentElement.clientWidth ? 'SPILL' : '']; });
      await c.close(); return (l || 'en/') + r.join(' ');
    }));
    console.log(size, '|', row.join(' | '));
  }
  await b.close();
})();
