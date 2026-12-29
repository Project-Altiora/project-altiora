const { visit } = require('./cam.js');
const OUT = '/tmp/claude-0/s/060437587266/scratchpad/lab-shots/';
const at = (id, path = '') => 'http://localhost:4870/x/' + id + '/' + path;
(async () => {
  await visit({ url: at('earth-post', '#opportunity'), size: 'wide' }, async ({ page, cast, film }) => {
    await film();
    await page.waitForTimeout(2500);
    await page.mouse.move(700, 500);
    console.log('down', await cast(OUT + 'earth-post-wide-down.jpg', async (p) => { await p.mouse.wheel(0, 120); }, { ms: 3200, frames: 12, columns: 4 }));
    console.log('up', await cast(OUT + 'earth-post-wide-up.jpg', async (p) => { await p.mouse.wheel(0, -120); }, { ms: 3200, frames: 12, columns: 4 }));
  });
  await visit({ url: at('day-goes-by', '#opportunity'), size: 'wide' }, async ({ page, film, still, browser }) => {
    await film();
    const { board } = require('./cam.js');
    const h = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), y0 = await page.evaluate(() => { const s = document.querySelector('.stage'); return s.parentNode.offsetTop + 7.25 * s.offsetHeight; });
    const shots = [];
    for (let i = 0; i < 9; i++) {
      const y = y0 + (h - y0) * i / 8;
      await page.evaluate((y) => scrollTo(0, y), y);
      await page.waitForTimeout(700);
      shots.push([Math.round(i / 8 * 100) + '%', (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64')]);
    }
    await board(browser, OUT + 'day-goes-by-wide.jpg', shots, 3, 1440);
  });
})();
