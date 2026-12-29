const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), rows = [];
  for (const [w, h] of [[1440, 900], [1920, 1080], [2560, 1300], [1280, 720], [1024, 768], [820, 1180], [768, 1024], [600, 960], [430, 932], [430, 740], [412, 732], [390, 844], [390, 664], [375, 553], [360, 640], [320, 568]]) {
    for (const l of ['', 'ar/', 'ru/', 'bn/']) {
      const c = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', isMobile: w < 900, hasTouch: w < 900 }), p = await c.newPage();
      await p.goto('http://127.0.0.1:4802/' + l);
      await p.evaluate(() => document.fonts.ready.then(() => 1));
      rows.push([w + 'x' + h, l || 'en', JSON.stringify(await p.evaluate(() => {
        const t = document.querySelector('.page').getBoundingClientRect().top, at = (q) => { const e = document.querySelector(q), r = e.getBoundingClientRect(); return [r.left, r.top - t, r.right, r.bottom - t].map(Math.round); };
        return { stamp: at('.stamp'), h2: at('.letter h2'), photo: at('.photo'), leaf: at('.leaf') };
      }))].join(' '));
      await c.close();
    }
  }
  console.log(rows.join('\n'));
  await b.close();
})();
