const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  const t = Date.now();
  await p.goto('http://127.0.0.1:4811/#opportunity');
  for (let i = 0; i < 12; i++) {
    console.log(Date.now() - t, JSON.stringify(await p.evaluate(() => ({ shown: document.querySelector('.picture').classList.contains('shown'), scene: document.documentElement.dataset.scene || '', planet: document.querySelector('.planet') && document.querySelector('.planet').offsetWidth, img: [...document.querySelectorAll('.planet img')].map((i) => i.naturalWidth), stamp: document.querySelector('.stamp img').complete, cls: document.documentElement.className }))));
    await p.waitForTimeout(700);
  }
  await b.close();
})();
