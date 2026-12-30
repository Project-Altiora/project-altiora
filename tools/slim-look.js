const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), out = [];
  for (const [name, opt] of [['glass', {}], ['reduced', { reducedMotion: 'reduce' }], ['forced', { forcedColors: 'active', colorScheme: 'dark' }], ['contrast', { contrast: 'more' }]]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ...opt }), p = await c.newPage();
    await p.goto('http://127.0.0.1:4806/about/'); await p.waitForTimeout(500); await p.mouse.move(200, 300); await p.waitForTimeout(900);
    await p.mouse.wheel(0, 600); await p.waitForTimeout(1600);
    await p.evaluate(() => document.querySelector('.menu > summary').focus({ focusVisible: true })); await p.waitForTimeout(400);
    out.push((await p.screenshot({ clip: { x: 0, y: 700, width: 390, height: 144 } })).toString('base64'));
    await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(400);
    out.push((await p.screenshot({ clip: { x: 0, y: 700, width: 390, height: 144 } })).toString('base64'));
    await c.close();
  }
  const p = await b.newPage({ viewport: { width: 1600, height: 640 } });
  await p.setContent('<body style="margin:0;background:#777;display:grid;grid-template-columns:repeat(2,780px);gap:8px">' + out.map((d) => `<img style="width:780px" src="data:image/png;base64,${d}">`).join(''));
  await p.waitForTimeout(400); await p.screenshot({ path: process.argv[2], type: 'jpeg', quality: 88, fullPage: true }); await b.close();
})();
