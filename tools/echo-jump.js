const three = require('./three.js');
(async () => {
  for (const name of (process.argv[2] || 'chromium').split(',')) for (const calm of [false, true]) {
    const b = await three.open(name), c = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: calm ? 'reduce' : 'no-preference' }), p = await c.newPage();
    await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + '/opportunities/'); await p.waitForTimeout(700);
    for (const open of [false, true]) {
      if (open) { await p.locator('.filters-toggle').click(); await p.waitForTimeout(900); }
      await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300);
      await p.fill('#q', 'science'); await p.waitForTimeout(1200);
      const say = () => p.evaluate(() => ({ found: Math.round(document.getElementById('found').getBoundingClientRect().top), first: Math.round([...document.querySelectorAll('.opp')].find((c) => !c.hidden).getBoundingClientRect().top), y: Math.round(scrollY), echo: document.getElementById('echo').innerText, open: !document.querySelector('.filters').classList.contains('closed') }));
      await p.locator('#echo').click(); await p.waitForTimeout(1800);
      console.log(name, calm ? 'calm' : '', open ? 'panel open' : 'panel closed', JSON.stringify(await say()));
      await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(300); await p.focus('#q'); await p.keyboard.press('Enter'); await p.waitForTimeout(1800);
      console.log(name, calm ? 'calm' : '', '   Enter', JSON.stringify(await say()));
    }
    await b.close();
  }
  process.exit();
})();
