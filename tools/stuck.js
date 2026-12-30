const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1.5 })).newPage();
  p.on('console', (m) => console.log('LOG', m.text().slice(0, 300))); p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 400)));
  await p.goto('http://127.0.0.1:4820/', { referer: 'http://127.0.0.1:4820/' });
  for (let i = 0; i < 8; i++) { await p.waitForTimeout(700); console.log(await p.evaluate(() => JSON.stringify({ c: document.documentElement.className, ready: window.altioraStage && altioraStage.ready, st: window.altioraStage && altioraStage.state, a: altioraStage.signal.aborted, ref: document.referrer }))); }
  await b.close();
})();
