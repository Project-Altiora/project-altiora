const { chromium } = require('playwright');
const [, , base, sizes = '390x664,390x844,360x640,430x740', langs = ',ar/'] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(sizes.split(',').map(async (wh) => {
    const [w, h] = wh.split('x').map(Number);
    for (const lang of langs.split(',')) {
      const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 700, isMobile: w < 700 });
      const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
      await p.goto(base + '/' + lang + '#opportunity');
      await p.waitForFunction(() => document.querySelector('.picture').classList.contains('shown'), null, { timeout: 30000 });
      await p.waitForTimeout(700);
      await p.keyboard.press('ArrowDown');
      await p.waitForTimeout(1500);
      console.log(wh, lang || 'en/', JSON.stringify(await p.evaluate(() => {
        const box = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v * 10) / 10); };
        const h2 = document.querySelector('.letter h2'), range = document.createRange(); range.selectNodeContents(h2);
        return { inner: [innerWidth, innerHeight, visualViewport.width], seal: box(document.querySelector('.stamp img')), stamp: box(document.querySelector('.stamp')), lines: [...range.getClientRects()].map((r) => [r.left, r.top, r.right, r.bottom].map(Math.round)).join(' | '), y: scrollY, wide: document.documentElement.scrollWidth };
      })));
      await c.close();
    }
  }));
  await b.close();
})();
