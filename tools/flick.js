const { chromium } = require('playwright');
const { HOLD } = require('/home/user/project-altiora/tests/held_clock.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [w, h] of [[390, 844], [390, 664]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage();
    await p.addInitScript(HOLD);
    await p.goto('http://127.0.0.1:4802/#health');
    await p.evaluate(() => dispatchEvent(new Event('pointermove')));
    await p.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => hold());
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp']) {
      await p.keyboard.press(key);
      const line = [];
      for (let i = 0; i < 90; i++) { await p.evaluate(() => pass(1000 / 60)); line.push(await p.evaluate(() => (document.documentElement.dataset.tone ? 'D' : 'l') + (document.querySelector('.hold>.glass').style.getPropertyValue('--base') ? '~' : ''))); }
      console.log(w + 'x' + h, key, line.join(''));
    }
    await c.close();
  }
  await b.close();
})();
