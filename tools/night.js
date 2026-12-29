const { chromium } = require('playwright');
const { HOLD } = require('/home/user/project-altiora/tests/held_clock.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage();
  await p.addInitScript(HOLD);
  await p.goto('http://127.0.0.1:4802/#opportunity');
  await p.evaluate(() => dispatchEvent(new Event('pointermove')));
  await p.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => hold());
  for (let i = 0; i < 30; i++) await p.evaluate(() => pass(100));
  const see = () => p.evaluate(() => { const g = document.querySelector('.hold>.glass'), r = g.getBoundingClientRect(), page = document.querySelector('.page').getBoundingClientRect().top, l = document.querySelector('.letter').getBoundingClientRect(); return [Math.round(page), document.documentElement.dataset.tone || 'light', g.style.backdropFilter.slice(0, 14), Math.round(r.width), getComputedStyle(document.querySelector('.bar')).getPropertyValue('--slim'), Math.round(l.height), document.documentElement.className].join(' '); });
  console.log('rest', await see());
  await p.keyboard.press('ArrowDown');
  for (let i = 0; i < 40; i++) { await p.evaluate(() => pass(+'STEP' || 1000/60)); console.log(i, await see()); }
  await b.close();
})();
