const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), base = process.env.BASE || 'http://127.0.0.1:4806';
  for (const light of [1, 0]) for (const at of (process.argv[2] || '/about/,/team/,/opportunities/,/programmes/,/start/,/').split(',')) {
    const c = await b.newContext({ viewport: { width: 1440, height: 900 }, ...(light ? { extraHTTPHeaders: { 'Save-Data': 'on' } } : {}) }), p = await c.newPage();
    await p.goto(base + at); await p.mouse.move(300, 300); await p.mouse.move(310, 320); await p.waitForTimeout(1200);
    await p.setViewportSize({ width: 320, height: 640 }); const seen = [];
    for (let i = 0; i < 8; i++) { seen.push(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)); await p.waitForTimeout(150); }
    const wide = await p.evaluate(() => { scrollTo({ top: 400, behavior: 'instant' }); return document.documentElement.scrollWidth - innerWidth; });
    console.log(light ? 'saves' : 'full ', at.padEnd(18), 'glass', await p.evaluate(() => !!document.querySelector('.lens')), 'too wide by', seen.join(' '), '| after a scroll', wide);
    await c.close();
  }
  await b.close();
})();
