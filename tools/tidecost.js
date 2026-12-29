const { chromium } = require('playwright');
const [, , base, size = '1440x900'] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), b = await chromium.launch(), c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), p = await c.newPage();
  await p.goto(base + '/opportunities/'); await p.waitForTimeout(600);
  await p.evaluate(() => { document.querySelector('#found').scrollIntoView({ block: 'start', behavior: 'instant' }); document.querySelector('.finder').dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); }); await p.waitForFunction(() => window.AltioraTide); await p.waitForTimeout(400);
  const got = await p.evaluate(async () => {
    const rows = [], sel = ['[name=type][value=scholarship]', '[name=type][value=scholarship]', '[name=where][value=online]', '[name=where][value=""]', '[name=open]', '[name=open]'], tide = window.AltioraTide;
    for (const s of sel) {
      const cost = {};
      for (const k of ['with', 'without']) {
        window.AltioraTide = k === 'with' ? tide : undefined;
        const t = performance.now(); document.querySelector(s).click(); document.body.offsetHeight; cost[k] = performance.now() - t;
        const frames = []; let last = performance.now(); while (performance.now() - t < 700) { await new Promise(requestAnimationFrame); const n = performance.now(); frames.push(n - last); last = n; } cost[k + 'Longest'] = Math.max(...frames);
        if (k === 'with') { window.AltioraTide = undefined; document.querySelector(s.includes('where') ? (s.includes('online') ? '[name=where][value=""]' : '[name=where][value=online]') : s).click(); await new Promise((r) => setTimeout(r, 300)); }
      }
      rows.push(s + ' ' + Object.entries(cost).map(([k, v]) => k + ' ' + v.toFixed(1)).join('  '));
    }
    window.AltioraTide = tide; return rows;
  });
  console.log(size + '\n' + got.join('\n')); await b.close();
})();
