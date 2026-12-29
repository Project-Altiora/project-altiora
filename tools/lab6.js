const { visit } = require('./cam.js');
const OUT = '/tmp/claude-0/s/060437587266/scratchpad/lab-shots/';
const at = (id, path = '') => 'http://localhost:4870/x/' + id + '/' + path;
(async () => {
  for (const size of ['wide', 'tall']) {
    await visit({ url: at('orbits', 'team/'), size }, async ({ page, cast, still }) => {
      await page.waitForTimeout(900);
      await page.evaluate(() => { const t = document.querySelector('.orbit,.orbits,[class*=orbit]'); if (t) t.scrollIntoView({ block: 'start' }); });
      await page.waitForTimeout(900);
      await still(OUT + 'orbits-' + size + '-rest.jpg');
      console.log('orbit open', await cast(OUT + 'orbits-' + size + '-open.jpg', (p) => p.evaluate(() => { const b = [...document.querySelectorAll('main button')].filter((x) => x.getBoundingClientRect().width > 20 && x.getBoundingClientRect().height > 20); (b[4] || b[0]).click(); }), { ms: 1400, frames: size === 'wide' ? 9 : 10, columns: size === 'wide' ? 3 : 5 }));
      await still(OUT + 'orbits-' + size + '-opened.jpg');
    });
    await visit({ url: at('portrait-grow', 'team/'), size }, async ({ page, cast, still }) => {
      await page.waitForTimeout(900);
      console.log('portrait open', await cast(OUT + 'portrait-grow-' + size + '-open.jpg', (p) => p.evaluate(() => document.querySelectorAll('.profile-link')[1].click()), { ms: 1200, frames: size === 'wide' ? 9 : 10, columns: size === 'wide' ? 3 : 5 }));
      await still(OUT + 'portrait-grow-' + size + '-opened.jpg');
      console.log('portrait next', await cast(OUT + 'portrait-grow-' + size + '-next.jpg', (p) => p.evaluate(() => document.querySelector('.profile-next').click()), { ms: 1100, frames: size === 'wide' ? 6 : 5, columns: size === 'wide' ? 3 : 5 }));
    });
  }
})();
