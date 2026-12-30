const { open } = require('./three.js');
(async () => {
  for (const [name, d] of [['chromium', 1], ['chromium', 2], ['firefox', 1], ['webkit', 1]]) {
    const b = await open(name), p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: d })).newPage();
    await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(700, 500); await p.mouse.move(705, 505);
    await p.waitForFunction(() => document.getElementById("cards").tide); await p.waitForTimeout(2700);
    await p.evaluate(() => document.querySelector('input[value=scholarship]').click()); await p.waitForTimeout(1700);
    await p.evaluate(() => scrollTo({ top: 700, behavior: 'instant' })); await p.waitForTimeout(500);
    await p.evaluate(() => { document.querySelector('input[value=scholarship]').click(); window.__a = document.getAnimations(); for (const a of __a) { a.pause(); a.currentTime = 90; } }); await p.waitForTimeout(150);
    if (name === 'chromium' && d === 1) console.log(await p.evaluate(() => [...document.querySelectorAll('#o-gates-cambridge-scholarship *')].map((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return [e.localName, e.className, c.display, c.position, r.left.toFixed(1), r.top.toFixed(1), r.width.toFixed(1), r.height.toFixed(1)].join(' '); }).join('\n')));
    await p.screenshot({ path: `runs/hair-${name}-${d}.png`, clip: { x: 430, y: 480, width: 940, height: 180 } });
    await b.close();
  }
})();
