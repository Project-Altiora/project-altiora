const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }), p = await c.newPage();
  p.on('framenavigated', (f) => console.log('NAV', f.url()));
  await p.goto('http://127.0.0.1:4804/opportunities/'); await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelector('.sky').scrollIntoView({ block: 'center', behavior: 'instant' }); addEventListener('click', (e) => console.log('click', e.pointerType, e.target.className, e.target.tagName, e.defaultPrevented, e.isTrusted), true); addEventListener('click', (e) => console.log('after', e.defaultPrevented)); });
  p.on('console', (m) => console.log(m.text()));
  const s = await p.evaluate(() => [...document.querySelectorAll('.star')].map((e) => { const b = e.getBoundingClientRect(); return [e.dataset.star, b.x + b.width / 2, b.y + b.height / 2, e.classList.contains('named')]; }));
  const one = s[9]; console.log(one);
  await p.touchscreen.tap(one[1], one[2]); await p.waitForTimeout(400);
  console.log(await p.evaluate(() => document.querySelector('.star.over')?.dataset.star));
  await p.touchscreen.tap(12, 90); await p.waitForTimeout(400);
  console.log('elsewhere', await p.evaluate(() => [document.querySelector('.star.over')?.dataset.star, document.elementFromPoint(12, 90).outerHTML.slice(0, 120), scrollY]));
  await b.close();
})();
