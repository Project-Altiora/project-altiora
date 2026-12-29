const { chromium } = require('playwright');
const base = process.argv[2], sizes = (process.argv[3] || '390x664,393x659,375x553,360x616,360x660,412x732,430x739,390x844').split(','), codes = (process.argv[4] || 'en').split(',').map((c) => (c === 'en' ? '' : c));
(async () => {
  const browser = await chromium.launch();
  const rows = [];
  await Promise.all([0, 1, 2, 3].map(async (lane) => {
    const jobs = codes.flatMap((c) => sizes.map((s) => [c, s])).filter((_, i) => i % 4 === lane);
    for (const [code, size] of jobs) {
      const [w, h] = size.split('x').map(Number);
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      const page = await ctx.newPage();
      await page.goto(base + (code ? code + '/' : ''));
      await page.waitForTimeout(400);
      const got = await page.evaluate(() => {
        const V = innerHeight, r = document.documentElement;
        const film = r.classList.contains('playing');
        return { film, ends: ['hero', 'health', 'knowledge', 'opportunity'].map((n) => { const s = document.querySelector('.scene.' + n), b = s.querySelector('.words'); return [b.offsetTop, b.offsetHeight, b.offsetTop + b.offsetHeight]; }) };
      });
      rows.push([code || 'en', size, got.film ? 'film  ' : 'stills', got.ends.map((e) => e.join('+').replace(/\+(\d+)$/, '=$1')).join('  '), 'limit ' + (h - 84)]);
      await ctx.close();
    }
  }));
  rows.sort((a, b) => (a[0] + a[1] < b[0] + b[1] ? -1 : 1));
  for (const r of rows) console.log(r.join('  '));
  await browser.close();
})();
