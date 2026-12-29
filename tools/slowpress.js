const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [w, h, path, sel, n] of [[1440, 900, '/programmes/', '.nav a[href$="team/"]', 'a'], [390, 844, '/programmes/', '.row-link >> nth=0', 'b'], [390, 844, '/', '.card >> nth=0', 'c']]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, isMobile: w < 700 });
    const p = await c.newPage();
    await p.addInitScript(() => { window.say = (n) => console.log(n, JSON.stringify({ at: location.pathname, inner: innerWidth, wide: document.documentElement.scrollWidth, scale: visualViewport.scale, bank: document.querySelectorAll('.bank').length, gauge: (document.querySelector('.gauge') || {}).textContent, style: document.documentElement.getAttribute('style'), scripts: [...document.scripts].filter((s) => /passage/.test(s.src)).length })); addEventListener('click', () => { for (const t of [0, 100, 300, 600, 1000]) setTimeout(() => say('+' + t), t); }); addEventListener('pageswap', () => say('swap')); });
    p.on('console', (m) => console.log(m.text())); p.on('pageerror', (e) => console.log('ERROR', e.message));
    await p.goto('http://127.0.0.1:4810' + path); await p.waitForTimeout(1500);
    const l = p.locator(sel); await l.scrollIntoViewIfNeeded(); await p.waitForTimeout(500); const x = await l.boundingBox();
    await p.mouse.move(x.x + 30, x.y + 20); await p.waitForTimeout(100);
    await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(600);
    await p.screenshot({ path: `slow-${n}.png` });
    await p.waitForTimeout(1500);
    await c.close();
  }
  await b.close();
})();
