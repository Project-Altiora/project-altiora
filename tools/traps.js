const { chromium } = require('playwright');
(async () => {
  const base = process.argv[2], b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [w, h] of [[1440, 900], [1024, 768], [390, 844]]) for (const [route, sel, before] of [['', '.roster', null], ['opportunities/', '#filters', null], ['start/', '#ask-results', async (p) => { await p.fill('#ask-q', 'competition'); await p.waitForTimeout(400); }]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(base + route);
    await p.waitForTimeout(500);
    if (!route) { await p.keyboard.press('End'); await p.waitForTimeout(600); }
    if (before) await before(p);
    const box = p.locator(sel);
    if (!(await box.count()) || !(await box.isVisible())) { console.log(w, route || '/', sel, 'not shown'); await p.close(); continue; }
    await box.evaluate((e) => { const t = e.getBoundingClientRect().top + scrollY; scrollTo(0, Math.max(document.documentElement.classList.contains('below') ? 5 : 0, t - 150)); });
    await p.waitForTimeout(400);
    const at = await box.boundingBox();
    await p.mouse.move(at.x + at.width / 2, Math.min(h - 60, Math.max(100, at.y + 60)));
    const look = () => box.evaluate((e) => [Math.round(scrollY), Math.round(e.scrollTop), e.scrollHeight - e.clientHeight]);
    const from = await look();
    for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(60); }
    await p.waitForTimeout(400);
    const to = await look();
    console.log(w, route || '/', sel, `page moved ${to[0] - from[0]} of 400, the box moved ${to[1] - from[1]} (hidden inside ${from[2]})`);
    await p.close();
  }
  await b.close();
})();
