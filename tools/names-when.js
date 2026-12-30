const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  for (const [w, h, m] of [[1440, 900], [1440, 900, 1], [1920, 1080], [390, 844]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + '/opportunities/');
    const out = [];
    for (let i = 0; i < 9; i++) { out.push(await p.evaluate(() => [...document.querySelectorAll('.star.named')].length)); if (m && i === 3) await p.mouse.move(300, 300); await p.waitForTimeout(400); }
    console.log(w, m || '', out.join(' '));
    await p.close();
  }
  await b.close();
})();
