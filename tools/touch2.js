const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage();
  await p.addInitScript(() => { WebGL2RenderingContext.prototype.drawArrays = () => {}; });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.goto(process.argv[2] + '#health');
  await p.waitForTimeout(2500);
  await p.evaluate(() => { window.log = []; for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'scroll']) addEventListener(n, (e) => log.push([Math.round(performance.now()), n, e.cancelable, e.touches && e.touches[0] ? Math.round(e.touches[0].clientY) : '', scrollY, [...document.querySelectorAll('.scene .words')].map((w) => +(+w.style.opacity).toFixed(2)).join('/')]), { passive: true, capture: true }); });
  const f = await c.newCDPSession(p), touch = (type, y) => f.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 195, y }] });
  const swipe = async (a, z) => { await touch('touchStart', a); for (let i = 1; i <= 8; i++) { await touch('touchMove', a + (z - a) * i / 8); await p.waitForTimeout(14); } await touch('touchEnd'); };
  await swipe(700, 560); await p.waitForTimeout(80); await swipe(700, 560);
  await p.waitForTimeout(1500);
  for (const l of await p.evaluate(() => log)) console.log(l.join(' '));
  console.log(await p.evaluate(() => [scrollY, location.hash]));
  await b.close();
})();
