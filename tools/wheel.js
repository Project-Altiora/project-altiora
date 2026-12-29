const { chromium } = require('playwright');
(async () => {
  for (const channel of [undefined, 'chromium']) {
    const b = await chromium.launch({ channel });
    const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    p.on('console', (m) => console.log(m.text()));
    await p.addInitScript(() => { addEventListener('pagereveal', (e) => { const t = performance.now(); if (e.viewTransition) { e.viewTransition.ready.then(() => console.log('ready', Math.round(performance.now() - t))); e.viewTransition.finished.then(() => console.log('finished', Math.round(performance.now() - t), scrollY)); addEventListener('wheel', () => console.log('wheel', Math.round(performance.now() - t)), { passive: true }); addEventListener('scroll', () => console.log('scroll', Math.round(performance.now() - t), scrollY)); } }); });
    await p.goto('http://127.0.0.1:4802/programmes/'); await p.waitForTimeout(500);
    await p.mouse.move(900, 440); await p.waitForTimeout(400);
    await p.mouse.down(); await p.mouse.up();
    await p.waitForURL('**/global-health-literacy/**'); await p.waitForTimeout(120);
    await p.mouse.wheel(0, 300);
    await p.waitForTimeout(1500);
    await b.close();
  }
})();
