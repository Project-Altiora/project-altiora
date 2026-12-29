const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.addInitScript(() => { WebGL2RenderingContext.prototype.drawArrays = () => {}; window.log = []; const real = window.scrollTo; window.scrollTo = (...a) => { log.push([Math.round(performance.now()), 'scrollTo', ...a, new Error().stack.split('\n').slice(2, 5).map((l) => l.trim().slice(0, 40)).join(' < ')]); return real.apply(window, a); }; addEventListener('scroll', () => log.push([Math.round(performance.now()), 'scroll', scrollY, document.documentElement.className]), true); addEventListener('keydown', (e) => log.push([Math.round(performance.now()), e.key]), true); });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(process.argv[2]);
  await p.evaluate(() => dispatchEvent(new Event('pointermove')));
  await p.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene);
  await p.keyboard.press('End');
  await p.waitForTimeout(900);
  for (const l of await p.evaluate(() => log)) console.log(l.join(' '));
  console.log(await p.evaluate(() => [scrollY, document.documentElement.scrollHeight, document.documentElement.className, document.querySelector('.page').style.cssText]));
  await b.close();
})();
