const { chromium } = require('playwright');
(async () => {
  const [out, ...urls] = process.argv.slice(2), b = await chromium.launch(), shots = [];
  for (const u of urls) {
    const [url, size, y = '0', js] = u.split('@'), [w, h] = size.split('x').map(Number);
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1), isMobile: w < 700, hasTouch: w < 700, reducedMotion: process.env.CALM ? 'reduce' : 'no-preference' }), p = await c.newPage();
    p.on('pageerror', (e) => console.log('ERROR', e.message));
    await p.goto(url); await p.waitForTimeout(500);
    if (js) await p.evaluate(js);
    await p.evaluate((y) => window.scrollTo({ top: /^\d+$/.test(y) ? +y : document.querySelector(y).getBoundingClientRect().top + scrollY - 100, behavior: 'instant' }), y);
    await p.waitForTimeout(500);
    shots.push((await p.screenshot()).toString('base64'));
    await c.close();
  }
  const p = await b.newPage({ viewport: { width: 4000, height: 2000 } });
  await p.setContent(`<body style="margin:0;background:#222;display:inline-flex;gap:10px;align-items:start">${shots.map((s) => `<img src="data:image/png;base64,${s}">`).join('')}</body>`);
  await (await p.$('body')).screenshot({ path: out });
  await b.close();
})();
