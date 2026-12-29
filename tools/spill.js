const { chromium } = require('playwright');
const [, , base, wh = '390x664', lang = ''] = process.argv;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const [w, h] = wh.split('x').map(Number);
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
  const say = async (name) => console.log(name, JSON.stringify(await p.evaluate(() => {
    const W = visualViewport.width * visualViewport.scale, wide = [...document.querySelectorAll('body *')].map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.width && (r.right > W + 1 || r.left < -1)).map(([e, r]) => e.tagName + '.' + e.className + ' ' + [r.left, r.right].map(Math.round));
    return { inner: innerWidth, scroll: document.documentElement.scrollWidth, scale: visualViewport.scale, wide: wide.slice(0, 12) };
  })));
  await p.goto(base + '/' + lang + '#opportunity');
  await say('start');
  await p.waitForFunction(() => document.querySelector('.picture').classList.contains('shown'), null, { timeout: 30000 });
  await p.waitForTimeout(700); await say('film');
  await p.keyboard.press('ArrowDown'); await p.waitForTimeout(60); await say('60 ms'); await p.waitForTimeout(100); await say('160 ms');
  await p.waitForTimeout(1400); await say('letter');
  await b.close();
})();
