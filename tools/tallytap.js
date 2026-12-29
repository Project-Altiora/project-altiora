const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }), p = await c.newPage();
  await p.goto(process.argv[2] + '/opportunities/'); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#found').scrollIntoView({ block: 'start', behavior: 'instant' })); await p.waitForTimeout(200);
  const ring = () => p.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return { id: e.id, tag: e.tagName, visible: e.matches(':focus-visible'), outline: s.outlineStyle + ' ' + s.outlineWidth, y: Math.round(document.querySelector('#found').getBoundingClientRect().top), count: document.querySelector('#count').textContent, closed: document.querySelector('#filters').classList.contains('closed'), tide: !!window.AltioraTide }; });
  await p.locator('#filters-toggle').tap(); await p.waitForTimeout(300); console.log('open', JSON.stringify(await ring())); await p.screenshot({ path: 'tap-1.png' });
  await p.locator('[name=type][value=scholarship]').tap(); await p.waitForTimeout(100); await p.locator('#tally').tap(); await p.waitForTimeout(60); await p.screenshot({ path: 'tap-2.png' }); await p.waitForTimeout(600);
  console.log('tapped', JSON.stringify(await ring())); await p.screenshot({ path: 'tap-3.png' });
  await p.locator('#filters-toggle').tap(); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(500); console.log('escape', JSON.stringify(await ring())); await p.screenshot({ path: 'tap-4.png' });
  await b.close();
})();
