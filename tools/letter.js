const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }), p = await c.newPage();
  await p.goto('http://127.0.0.1:4802/#letter-title');
  await p.waitForTimeout(800);
  const h = await p.evaluate(() => { const l = document.querySelector('.page').getBoundingClientRect(); return [l.top + scrollY, [...document.querySelectorAll('.page p, .page h2, .page h3, .page img, .page li')].slice(0, 60).map((e) => { const r = e.getBoundingClientRect(); return [e.tagName, Math.round(r.top + scrollY - l.top - scrollY), Math.round(r.bottom - l.top), e.textContent.trim().slice(0, 20)].join(' '); })]; });
  console.log(h[0]); console.log(h[1].join('\n'));
  await b.close();
})();
