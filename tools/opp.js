const { chromium } = require('playwright');
const S = '/tmp/claude-0/s/060437587266/scratchpad/shots';
const { follow, loaded } = require('/home/user/project-altiora/tests/film_ready.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all([[1440, 900], [390, 844], [390, 664]].map(async ([w, h]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 900 ? 2 : 1, isMobile: w < 900, hasTouch: w < 900 }), p = await c.newPage();
    await follow(p);
    await p.goto('http://127.0.0.1:4802/#opportunity');
    if (w > 900) await p.mouse.move(600, 500); else await p.touchscreen.tap(20, 300);
    await loaded(p);
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${S}/opp-${w}x${h}.png` });
    if (w > 900) { await p.mouse.wheel(0, 100); } else await p.keyboard.press('ArrowDown');
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${S}/let-${w}x${h}.png` });
  }));
  await b.close();
})();

