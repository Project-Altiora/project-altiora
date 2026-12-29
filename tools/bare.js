const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false }), p = await c.newPage();
  await p.goto('http://127.0.0.1:4804/opportunities/');
  for (const n of [0, 4, 8, 20]) {
    const s = p.locator('.star').nth(n); await s.hover(); await p.waitForTimeout(400);
    console.log(n, await s.getAttribute('data-star'), await p.evaluate((n) => { const e = document.querySelectorAll('.star')[n], b = e.getBoundingClientRect(), top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2), g = getComputedStyle(e.querySelector('.name')); return [document.documentElement.className, e.matches(':hover'), top.outerHTML.slice(0, 90), g.opacity, g.visibility]; }, n));
  }
  await b.close();
})();
