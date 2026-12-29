const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage();
  await p.goto('http://127.0.0.1:4804/opportunities/'); await p.waitForTimeout(700);
  const at = await p.evaluate(() => { const r = document.querySelectorAll('.star')[5].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  for (const [dx, dy] of [[0, 0], [24, 12]]) {
    const pop = c.waitForEvent('page', { timeout: 4000 }).catch(() => null);
    await p.keyboard.down('Control'); await p.mouse.click(at[0] + dx, at[1] + dy); await p.keyboard.up('Control');
    const q = await pop; console.log(dx, 'new tab:', q && q.url(), '| here:', p.url());
  }
  await b.close();
})();
