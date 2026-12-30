const three = require('./three.js');
(async () => {
  for (const engine of ['webkit', 'chromium']) {
    const browser = await three.open(engine), page = await (await browser.newContext({ viewport: { width: 1366, height: 641 } })).newPage();
    await page.goto('http://127.0.0.1:4806/ar/programmes/mental-health-wellbeing/');
    await page.waitForTimeout(500);
    console.log(engine, JSON.stringify(await page.evaluate(() => {
      const i = document.querySelector('.prog-hero .art img'), a = i.parentNode, b = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.width, r.right].join(' '); }, out = { art: b(a), img: b(i), origin: getComputedStyle(i).transformOrigin, size: getComputedStyle(i).width, off: [i.offsetLeft, i.offsetWidth], scroll: [document.documentElement.scrollWidth, document.documentElement.scrollLeft] };
      i.style.scale = 'none'; out.plain = b(i); i.style.transform = 'scaleX(-1)'; out.transform = b(i); i.style.transform = ''; i.style.scale = ''; out.again = b(i); i.style.transformOrigin = '50% 50%'; out.origin2 = b(i); return out;
    })));
    await browser.close();
  }
})();
