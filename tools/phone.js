const { chromium } = require('playwright');
const [base, out, list, w = '390', h = '844', dsf = '1'] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const shots = list.split('|');
  const got = await Promise.all(shots.map(async (item, i) => {
    const [path, y = '0', act = ''] = item.split('@');
    const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dsf, hasTouch: true, isMobile: true, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference', javaScriptEnabled: !process.env.NOJS });
    const page = await ctx.newPage();
    await page.goto(base + path);
    await page.waitForTimeout(700);
    if (y === 'end') await page.evaluate(() => scrollTo(0, 1e6)); else if (+y) await page.evaluate((v) => scrollTo(0, v), +y);
    if (act) await page.evaluate(act);
    await page.waitForTimeout(900);
    const buf = await page.screenshot({ type: 'jpeg', quality: 85 });
    await ctx.close();
    return { label: item.slice(0, 60), src: 'data:image/jpeg;base64,' + buf.toString('base64') };
  }));
  const cols = Math.min(got.length, +(process.env.COLS || 5)), k = +(process.env.K || .72);
  const page = await browser.newPage({ viewport: { width: Math.round(cols * (w * k + 8)) + 8, height: 100 } });
  await page.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${cols},${w * k}px);gap:8px">` + got.map((g) => `<div>${g.label}<img src="${g.src}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 80 });
  await browser.close();
})();
