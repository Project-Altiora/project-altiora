const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), got = [];
  for (const [path, contrast] of [['/#health'], ['/#knowledge'], ['/#opportunity'], ['/#health', 'more']]) {
    const c = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, contrast: contrast || 'no-preference' }), p = await c.newPage();
    await p.goto('http://127.0.0.1:4802' + path);
    await p.waitForTimeout(1500);
    await p.evaluate(() => (document.querySelector('.menu').open = true));
    await p.waitForTimeout(1200);
    got.push((await p.screenshot({ clip: { x: 10, y: 190, width: 200, height: 160 } })).toString('base64'));
    await c.close();
  }
  const p = await b.newPage({ viewport: { width: 1240, height: 500 } });
  await p.setContent('<body style="margin:4px;background:#222;display:grid;grid-template-columns:repeat(4,300px);gap:8px">' + got.map((g) => `<img src="data:image/png;base64,${g}" width=300>`).join(''));
  await p.screenshot({ path: process.argv[2], fullPage: true });
  await b.close();
})();
