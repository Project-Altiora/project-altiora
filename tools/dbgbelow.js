const { chromium } = require('playwright');
const LAYER = /assets\/((?:sky|sea|deck)(?:-narrow)?|person|ranges|mountain|cloud[ab]|earth\d)\.[0-9a-f]+\.webp$/;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const o of [{ viewport: { width: 1440, height: 900 } }, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]) {
    const c = await b.newContext(o), p = await c.newPage();
    await p.addInitScript(() => { WebGL2RenderingContext.prototype.drawArrays = () => {}; });
    p.on('pageerror', (e) => console.log('ERR', e.message));
    const t0 = Date.now();
    p.on('request', (r) => { const m = r.url().match(LAYER); if (m) console.log(Date.now() - t0, 'asked', m[1]); });
    await p.route(LAYER, (r) => (/\/(person|sea|sky|earth0)[.-]/.test(r.request().url()) ? r.continue() : undefined));
    await p.goto(process.argv[2]);
    await p.evaluate(() => dispatchEvent(new Event('pointermove')));
    const look = () => p.evaluate(() => [JSON.stringify(DBG()), document.documentElement.className, JSON.stringify({ ...document.documentElement.dataset }), document.querySelector('.picture').className, scrollY, location.hash]);
    await p.waitForTimeout(3000); console.log(Date.now() - t0, await look());
    await p.keyboard.press('Shift');
    await p.evaluate(() => document.querySelector('a[data-scene="opportunity"]').click());
    for (let i = 0; i < 5; i++) { await p.waitForTimeout(800); console.log(Date.now() - t0, await look()); }
    await c.close();
  }
  await b.close();
})();
