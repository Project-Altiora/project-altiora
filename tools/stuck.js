const { chromium } = require('playwright'), T = '/home/user/project-altiora/tests/';
const { follow } = require(T + 'film_ready');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const runs = +process.argv[3] || 4;
  await Promise.all(Array.from({ length: runs }, async (_, i) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), p = await c.newPage(), log = [];
    await c.addInitScript(() => { WebGL2RenderingContext.prototype.drawArrays = () => {}; });
    await follow(p);
    p.on('framenavigated', () => log.push('nav ' + p.asked.size));
    await p.goto(process.argv[2] + '/'); await p.waitForTimeout(i * 60); await p.reload();
    await p.waitForTimeout(12000);
    console.log(i, log.join(' '), 'left', [...p.asked].map((r) => r.url().split('/').pop() + ' ' + r.isNavigationRequest()).join(', ') || 'none');
    await c.close();
  }));
  await b.close();
})();
