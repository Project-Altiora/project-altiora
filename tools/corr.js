const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }), p = await c.newPage();
  for (const path of ['/corrections/', '/terms/']) {
    await p.goto('http://127.0.0.1:4807' + path);
    console.log(path, await p.evaluate(() => { const e = document.querySelector(':has(+.dusk)'), b = e.getBoundingClientRect(); return [e.tagName, e.className, b.top, b.height, document.querySelector('.dusk').getBoundingClientRect().top, document.documentElement.scrollHeight, getComputedStyle(e).backgroundImage]; }));
  }
  await b.close();
})();
