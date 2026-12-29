const { visit } = require('./cam.js');
const OUT = '/tmp/claude-0/s/060437587266/scratchpad/lab-shots/';
const at = (id, path = '') => 'http://localhost:4870/x/' + id + '/' + path;
(async () => {
  for (const size of ['wide', 'tall']) {
    await visit({ url: at('card-door', 'programmes/'), size }, async ({ page, cast }) => {
      await page.waitForTimeout(600);
      console.log('door', size, await cast(OUT + 'card-door-' + size + '-in.jpg', (p) => p.evaluate(() => document.querySelectorAll('.programme a, a.programme, .programme-row a, main a[href*="health"]')[1].click()), { ms: 1300, frames: 12, columns: size === 'wide' ? 4 : 6 }), page.url());
      console.log('back', size, await cast(OUT + 'card-door-' + size + '-back.jpg', (p) => p.evaluate(() => history.back()), { ms: 1300, frames: 12, columns: size === 'wide' ? 4 : 6 }));
    });
    await visit({ url: at('altitude', 'programmes/'), size }, async ({ page, cast }) => {
      await page.waitForTimeout(600);
      console.log('alt', size, await cast(OUT + 'altitude-' + size + '-up.jpg', (p) => p.evaluate(() => [...document.querySelectorAll('a[href*="team/"]')][0].click()), { ms: 1500, frames: 12, columns: size === 'wide' ? 4 : 6 }), page.url());
      console.log('alt down', size, await cast(OUT + 'altitude-' + size + '-down.jpg', (p) => p.evaluate(() => [...document.querySelectorAll('footer a[href*="contact/"]')][0].click()), { ms: 1500, frames: 12, columns: size === 'wide' ? 4 : 6 }), page.url());
    });
  }
})();
