const { chromium } = require('playwright');
const [, , base, out, size = '390x664', lang = ''] = process.argv;
(async () => {
  const [w, h] = size.split('x').map(Number), b = await chromium.launch(), c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 800, hasTouch: w < 800 }), p = await c.newPage();
  await p.goto(base + '/' + lang + 'opportunities/'); await p.waitForTimeout(500);
  await p.evaluate(() => { document.querySelectorAll('[data-compare]')[1].click(); document.querySelectorAll('[data-save]')[0].click(); document.querySelector('.filters-toggle').click(); });
  await p.waitForTimeout(400);
  const end = await p.evaluate(() => document.querySelector('.side').getBoundingClientRect().bottom + scrollY);
  const shots = [];
  for (const [i, d] of [200, 40, 0, -30, -60, -90, -140, -400].entries()) {
    await p.evaluate(([y]) => scrollTo({ top: y, behavior: 'instant' }), [end - h + -d]);
    await p.waitForTimeout(350);
    shots.push(await p.evaluate(() => { const r = (s) => { const e = document.querySelector(s), b = e.getBoundingClientRect(); return e.getClientRects().length ? [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] : null; }; const t = r('#tally'), y = r('#tray'); return { tally: t, tray: y, meet: !!t && !!y && t[0] < y[2] && t[2] > y[0] && t[1] < y[3] && t[3] > y[1] }; }));
    await p.screenshot({ path: `${out}-${i}.png` });
  }
  console.log(size, lang, JSON.stringify(shots)); await b.close();
})();
