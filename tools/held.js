const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.evaluate(() => document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))); await p.waitForFunction(() => document.getElementById("cards").tide); await p.waitForTimeout(1500);
  await p.evaluate(() => scrollTo({ top: 738, behavior: 'instant' })); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('#filters-toggle').click()); await p.waitForTimeout(1500);
  await p.evaluate(() => scrollBy({ top: 500, behavior: 'instant' })); await p.waitForTimeout(500);
  console.log(await p.evaluate(() => { const f = document.getElementById('filters'), r = () => [scrollY, f.getBoundingClientRect().top, f.parentNode.getBoundingClientRect().top, f.className, f.style.cssText, getComputedStyle(f).position, getComputedStyle(f).top, getComputedStyle(f).transform, getComputedStyle(f).marginTop].join(' | '); const a = r(); document.querySelector('#filters-toggle').click(); return a + '\n' + r(); }));
  await b.close();
})();
