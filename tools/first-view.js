const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [w, h] of [[1440, 900], [1440, 789], [1366, 641], [1920, 1080], [2560, 1440], [768, 1024], [390, 844], [390, 664]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + '/' + (process.argv[2] || 'opportunities/'));
    console.log(w + 'x' + h, await p.evaluate(() => ['#q', '#filters', '#found', '#filters-toggle', '.opp'].map((s) => { const e = document.querySelector(s); if (!e) return s + ' none'; const r = e.getBoundingClientRect(); return s + ' ' + Math.round(r.top) + '+' + Math.round(r.height); }).join(' | ')));
    await p.close();
  }
  await b.close();
})();
