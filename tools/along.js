const { chromium } = require('playwright');
const { HOLD } = require('/home/user/project-altiora/tests/held_clock.js');
const [base, out, size, list] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await c.newPage(), got = [];
  await p.addInitScript(HOLD);
  await p.goto(base);
  await p.evaluate(() => dispatchEvent(new Event('pointermove')));
  await p.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => hold());
  await p.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  for (const v of list.split(',')) {
    await p.evaluate((x) => { const s = document.querySelector('.stage'); scrollTo(0, Math.round(s.parentNode.offsetTop + x * s.offsetHeight)); dispatchEvent(new Event('scroll')); }, +v);
    for (let i = 0, still = 0; i < 80 && still < 4; i++) { await p.waitForTimeout(i < 3 ? 40 : 20); still = await p.evaluate(() => pass(100, 50)) ? 0 : still + 1; }
    got.push([v + ' ' + await p.evaluate(() => (document.documentElement.dataset.tone || 'light') + ' ' + scrollY), (await p.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')]);
  }
  const cols = Math.min(8, got.length), k = 200, q = await b.newPage({ viewport: { width: cols * (k + 6) + 6, height: 100 } });
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:11px Arial;display:grid;grid-template-columns:repeat(${cols},${k}px);gap:6px">` + got.map(([l, g]) => `<div>${l}<img src="data:image/jpeg;base64,${g}" style="display:block;width:100%"></div>`).join(''));
  await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 80 });
  await b.close();
})();
