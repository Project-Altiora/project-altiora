const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(300, 300); await p.mouse.move(320, 320); await p.waitForFunction(() => document.getElementById('cards').tide); await p.waitForTimeout(2700);
  for (const [at, box] of [[3200, '[name=type][value=scholarship]'], [1500, '[name=open]'], [900, '[name=type][value=scholarship]'], [700, '[name=open]']]) {
    await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), at); await p.waitForTimeout(300);
    const y0 = await p.evaluate(() => scrollY); await p.locator(box).scrollIntoViewIfNeeded(); const y1 = await p.evaluate(() => scrollY), r = await p.locator(box).boundingBox();
    await p.mouse.click(r.x + 9, r.y + r.height / 2);
    const s = []; for (let i = 0; i < 6; i++) { s.push(await p.evaluate(() => [document.querySelectorAll('.swell').length, document.getElementById('count').textContent, scrollY].join('/'))); await p.waitForTimeout(60); }
    console.log(at, box, 'y', y0, y1, 'box', JSON.stringify(r), await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e.localName + '.' + e.className + ' ' + e.textContent.slice(0, 30); }, [r.x + 9, r.y + r.height / 2]), '|', s.join(' '));
    await p.waitForTimeout(2000);
  }
  await b.close();
})();
