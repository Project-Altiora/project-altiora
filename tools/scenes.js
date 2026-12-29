const { chromium } = require('playwright');
const [base, out, size = '390x664', langs = 'en,es', stages = '0,1,2,3', js = '', css = ''] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number), K = +(process.env.K || .72), D = +(process.env.DSF || 1);
(async () => {
  const browser = await chromium.launch(), jobs = langs.split(',').flatMap((l) => stages.split(',').map((s) => [l, s]));
  const got = [];
  await Promise.all([0, 1, 2, 3].map(async (lane) => {
    for (let i = lane; i < jobs.length; i += 4) {
      const [l, s] = jobs[i], ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, hasTouch: true, isMobile: true, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' });
      const page = await ctx.newPage();
      if (css) await page.route((u) => u.pathname.endsWith('/'), async (r) => { const got = await r.fetch(); await r.fulfill({ response: got, body: (await got.text()).replace('</head>', '<style>' + css + '</style></head>') }); });
      await page.goto(base + (l === 'en' ? '' : l + '/') + ['', '#health', '#knowledge', '#opportunity', ''][s]);
      await page.waitForTimeout(400);
      await page.mouse.move(100, 300);
      if (js) await page.evaluate(js);
      for (let n = 0; n < 40; n++) { await page.waitForTimeout(200); if (await page.evaluate(() => !document.documentElement.classList.contains('film') || (document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene))) break; }
      await page.waitForTimeout(700);
      const film = await page.evaluate(() => document.documentElement.classList.contains('film'));
      got[i] = { label: `${l} ${s} ${film ? 'film' : 'stills'}`, src: 'data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 86 })).toString('base64') };
      await ctx.close();
    }
  }));
  const cols = Math.min(got.length, +(process.env.COLS || 8)), page = await browser.newPage({ viewport: { width: Math.round(cols * (w * K + 6)) + 8, height: 100 } });
  await page.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${cols},${w * K}px);gap:6px">` + got.map((g) => `<div>${g.label}<img src="${g.src}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 82 });
  await browser.close();
})();
