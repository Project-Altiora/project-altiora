const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), low = [];
  await Promise.all(['', 'zh/', 'hi/', 'es/', 'ar/', 'fr/', 'bn/', 'pt/', 'id/', 'ur/', 'ru/'].map(async (l) => {
    const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })).newPage();
    await p.goto('http://127.0.0.1:4802/' + l + 'about/');
    await p.evaluate(() => document.fonts.ready);
    let worst = [1e9];
    for (let w = 1021; w <= 1930; w += 7) {
      await p.setViewportSize({ width: w, height: 900 });
      const d = await p.evaluate(() => { const bar = document.querySelector('.bar'), [a, n, c] = getComputedStyle(bar).gridTemplateColumns.split(' ').map(parseFloat), brand = document.querySelector('.brand'); return { a, n, c, brand: brand.getBoundingClientRect().width, room: (a + c) / 2 }; });
      if (d.room - d.brand < worst[0]) worst = [d.room - d.brand, w, d];
    }
    low.push([l || 'en/', worst[0].toFixed(1), worst[1], JSON.stringify(worst[2])].join(' '));
  }));
  console.log(low.join('\n'));
  await b.close();
})();
