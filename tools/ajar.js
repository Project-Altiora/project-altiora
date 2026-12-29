const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const shots = [];
  for (const [w, h, path, sel, name] of [[1440, 900, '/programmes/', '.programme-link >> nth=1', 'row'], [1440, 900, '/', '.card >> nth=1', 'card'], [390, 844, '/', '.card >> nth=1', 'cardt'], [1440, 900, '/programmes/', '.programme h3 a >> nth=0', 'entry'], [1440, 900, '/programmes/', '.nav a[href$="team/"]', 'climb'], [390, 844, '/programmes/', '.row-link >> nth=0', 'rowt']]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, isMobile: w < 700 });
    const p = await c.newPage();
    await p.goto('http://127.0.0.1:4810' + path); await p.waitForTimeout(1500);
    const l = p.locator(sel); await l.scrollIntoViewIfNeeded(); await p.waitForTimeout(1000);
    
    const x = await l.boundingBox();
    await p.mouse.move(x.x + 60, x.y + 20); await p.waitForTimeout(100);
    await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(600);
    await p.screenshot({ path: `ajar-${name}.png` });
    await c.close();
  }
  await b.close();
})();
