const { chromium } = require('playwright');
const [out, size, jobs, ...urls] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number), K = +(process.env.K || 1), D = +(process.env.DSF || 1), full = !!process.env.FULL, phone = w < 700;
(async () => {
  const browser = await chromium.launch(), list = jobs.split(','), got = [];
  const all = list.flatMap((p) => urls.map((u) => [u, p]));
  let next = 0;
  await Promise.all([0, 1, 2].map(async () => {
    while (next < all.length) {
      const i = next++, [u, p] = all[i], [path, hash = ''] = p.split('#');
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, hasTouch: phone, isMobile: phone });
      const page = await ctx.newPage();
      await page.goto(u + path + (hash ? '#' + hash : ''));
      for (let n = 0; n < 60; n++) { await page.waitForTimeout(200); if (await page.evaluate(() => !document.documentElement.classList.contains('film') || (document.querySelector('.picture') && document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene))) break; }
      await page.waitForTimeout(1200);
      if (process.env.Y) { await page.evaluate((y) => window.scrollTo(0, y), +process.env.Y); await page.waitForTimeout(900); }
      got[i] = { label: new URL(u).port + ' ' + p, src: 'data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 88, fullPage: full })).toString('base64') };
      await ctx.close();
    }
  }));
  const cols = +(process.env.COLS || urls.length * Math.max(1, Math.floor(8 / urls.length))), n = Math.min(cols, got.length), page = await browser.newPage({ viewport: { width: Math.round(n * (w * K + 6)) + 8, height: 100 } });
  await page.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${n},${w * K}px);gap:6px;align-items:start">` + got.map((g) => `<div>${g.label}<img src="${g.src}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 84 });
  await browser.close();
})();
