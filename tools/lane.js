const { chromium } = require('playwright');
const [, , base, widths = '320,360,390,412,430,600,740'] = process.argv;
(async () => {
  const b = await chromium.launch(), out = {};
  await Promise.all([',zh/,hi/,es/', 'ar/,fr/,bn/,pt/', 'id/,ru/,ur/'].map(async (set) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await c.newPage();
    for (const lang of set.split(',')) {
      await p.goto(base + '/' + lang); await p.evaluate(() => document.fonts.ready);
      for (const w of widths.split(',').map(Number)) {
        await p.setViewportSize({ width: w, height: 844 }); await p.waitForTimeout(60);
        out[(lang || 'en/') + ' ' + w] = await p.evaluate(() => {
          const top = document.querySelector('.page').getBoundingClientRect().top, rtl = document.dir === 'rtl', r = document.createRange(), W = document.documentElement.clientWidth, h = document.querySelector('.letter h2');
          r.selectNodeContents(h);
          const lines = [...r.getClientRects()].map((x) => [rtl ? W - x.left : x.right, x.top - top, x.bottom - top].map(Math.round)), s = document.querySelector('.stamp').getBoundingClientRect(), c = (s.left + s.right) / 2;
          return { reach: Math.max(...lines.map((l) => l[0])), bottom: Math.max(...lines.map((l) => l[2])), top: Math.min(...lines.map((l) => l[1])), lane: W - 22 - 68, stamp: Math.round((rtl ? W - c : c) - 37), at: Math.round((s.top + s.bottom) / 2 - top) };
        });
      }
    }
  }));
  await b.close();
  for (const [k, v] of Object.entries(out)) if (v.reach > v.lane - 8) console.log(k, JSON.stringify(v));
  console.log(Object.keys(out).length, 'seen');
})();
