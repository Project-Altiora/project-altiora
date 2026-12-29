const { chromium } = require('playwright');
const [out, size = '1440x900', path = '/', n = '14', cols = '7'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), K = +(process.env.K || (w > 1000 ? .24 : .5)), RATE = +(process.env.RATE || .04);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: w < 1000, isMobile: w < 1000, ...(process.env.CTX ? JSON.parse(process.env.CTX) : {}) }), p = await c.newPage(), got = [];
  p.on('pageerror', (e) => console.log('ERR', String(e)));
  const cdp = await c.newCDPSession(p);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: RATE });
  await p.goto((process.env.BASE || 'http://127.0.0.1:4808') + path, { waitUntil: 'commit' });
  await p.waitForSelector('.dawn.on', { state: 'attached', timeout: 6000 });
  for (let i = 0; i < +n; i++) {
    const t = await p.evaluate(() => { const a = document.getAnimations().find((x) => x.effect.target.closest('.dawn')); return a ? Math.round(a.currentTime) : -1; });
    got.push([t + ' ms', (await p.screenshot({ type: 'jpeg', quality: 88 })).toString('base64')]);
    if (t < 0) break;
    await p.waitForTimeout(+(process.env.GAP || 1000));
  }
  const q = await b.newPage({ viewport: { width: Math.round(cols * (w * K + 6)) + 8, height: 100 } });
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${cols},${w * K}px);gap:6px">` + got.map(([l, g]) => `<div>${l}<img src="data:image/jpeg;base64,${g}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 });
  await b.close();
})();
