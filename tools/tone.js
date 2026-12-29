const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await c.newPage();
  await p.goto('http://127.0.0.1:4802/#letter-title');
  await p.waitForTimeout(2500);
  console.log(await p.evaluate(() => {
    const out = [], g = document.querySelector('.hold').getBoundingClientRect();
    out.push([document.documentElement.dataset.tone, JSON.stringify([g.x, g.y, g.width, g.height])].join(' '));
    for (const e of document.elementsFromPoint(g.x + 30, g.y + 14)) { const s = getComputedStyle(e); out.push([e.tagName, e.className.baseVal ?? e.className, s.backgroundColor, s.backgroundImage.slice(0, 120)].join(' | ')); }
    return out.join('\n');
  }));
  await b.close();
})();
