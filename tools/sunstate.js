const { chromium } = require('playwright'), fs = require('fs'), T = '/home/user/project-altiora/tests/';
const { follow, loaded } = require(T + 'film_ready');
const src = fs.readFileSync(T + 'pocket_browser.js', 'utf8'), TOOLS = eval(src.slice(src.indexOf('const TOOLS = ') + 14, src.indexOf('const mid = ')).trim().replace(/;$/, ''));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), p = await c.newPage();
  await c.addInitScript(TOOLS); await c.addInitScript(() => { WebGL2RenderingContext.prototype.drawArrays = () => {}; });
  await follow(p); await p.goto(process.argv[2] + '/'); await p.waitForLoadState('networkidle');
  await p.evaluate(() => dispatchEvent(new Event('pointerdown'))); await loaded(p);
  const see = async (n) => { const s = await p.evaluate(() => pocket()); console.log(n, s.stage, 'sun', JSON.stringify(s.sun), 'rail', s.rail, 'suns', s.suns, 'glass', Math.round(s.glass.width)); };
  await p.waitForTimeout(1200); await see('hero');
  for (const n of ['health', 'knowledge', 'opportunity', 'letter']) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(700); await see(n + ' .7'); await p.waitForTimeout(1500); await see(n + ' 2.2'); }
  await b.close();
})();
