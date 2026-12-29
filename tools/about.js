const { chromium } = require('playwright');
const [, , base, out] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [w, h, name, ctx, path] of [[1440, 900, 'a', {}, 'about/'], [390, 844, 'b', { isMobile: true, hasTouch: true }, 'about/'], [390, 844, 'c', { isMobile: true, hasTouch: true, reducedMotion: 'reduce' }, ''], [1440, 900, 'd', { forcedColors: 'active' }, '']]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...ctx }), p = await c.newPage();
    await p.goto(base + '/' + path);
    await p.evaluate(() => { const s = document.querySelector('.stamp'); s.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(900);
    await p.evaluate(() => { const s = document.querySelector('.stamp'); s.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}-${name}.png` });
    await c.close();
  }
  await b.close();
})();
