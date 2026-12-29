const { chromium } = require('playwright');
const [out, size = '1440x900', times = '0,100,200,300,350,400,450,500,600,700', path = '/', cols = '5'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), K = +(process.env.K || (w > 1000 ? .33 : .5));
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 1000, isMobile: w < 1000 }), p = await c.newPage(), got = [];
  p.on('pageerror', (e) => console.log('ERR', String(e)));
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__hold = true; window.requestAnimationFrame = (f) => (window.__hold && /start/.test(f.toString()) ? 0 : raf(f)); });
  await p.goto((process.env.BASE || 'http://127.0.0.1:4808') + path);
  await p.waitForLoadState('networkidle');
  for (const t of times.split(',').map(Number)) {
    await p.evaluate((t) => { for (const a of document.getAnimations()) if (a.effect.target.closest('.dawn')) { a.pause(); a.currentTime = t; } }, t);
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    got.push([t + ' ms', (await p.screenshot({ type: 'jpeg', quality: 88 })).toString('base64')]);
  }
  const q = await b.newPage({ viewport: { width: Math.round(cols * (w * K + 6)) + 8, height: 100 } });
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${cols},${w * K}px);gap:6px">` + got.map(([l, g]) => `<div>${l}<img src="data:image/jpeg;base64,${g}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 });
  await b.close();
})();
