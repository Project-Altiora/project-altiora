const { visit } = require('./cam.js');
const OUT = '/tmp/claude-0/s/060437587266/scratchpad/lab-shots/';
const at = (id, path = '') => 'http://localhost:4870/x/' + id + '/' + path;
(async () => {
  for (const size of ['wide', 'tall']) {
    await visit({ url: at('star-search', 'opportunities/'), size }, async ({ page, cast, still }) => {
      await page.waitForTimeout(700);
      console.log('open', await cast(OUT + 'star-search-' + size + '-open.jpg', (p) => p.keyboard.press('/'), { ms: 1200, frames: size === 'wide' ? 6 : 6, columns: size === 'wide' ? 3 : 6 }));
      await page.keyboard.type('science', { delay: 40 });
      await page.waitForTimeout(1200);
      await still(OUT + 'star-search-' + size + '-science.jpg');
    });
    await visit({ url: at('tide-filter', 'opportunities/'), size }, async ({ page, cast }) => {
      await page.waitForTimeout(700);
      if (size === 'wide') await page.evaluate(() => scrollTo(0, 420));
      await page.waitForTimeout(300);
      console.log('tide', await cast(OUT + 'tide-filter-' + size + '.jpg', (p) => p.evaluate(() => { const b = [...document.querySelectorAll('#filters input[type=checkbox]')].find((x) => /scholarship/i.test(x.value + x.parentNode.textContent)); b.click(); }), { ms: 1300, frames: size === 'wide' ? 9 : 10, columns: size === 'wide' ? 3 : 5 }));
    });
    await visit({ url: at('unfold-listing', 'opportunities/'), size }, async ({ page, cast, still }) => {
      await page.waitForTimeout(900);
      await page.evaluate(() => scrollTo(0, 420));
      await page.waitForTimeout(300);
      console.log('unfold', await cast(OUT + 'unfold-listing-' + size + '-open.jpg', (p) => p.evaluate(() => [...document.querySelectorAll('article.opp h3 a')].find((a) => { const b = a.getBoundingClientRect(); return b.top > 150; }).click()), { ms: 1300, frames: size === 'wide' ? 9 : 10, columns: size === 'wide' ? 3 : 5 }));
      await still(OUT + 'unfold-listing-' + size + '-opened.jpg');
      console.log('close', await cast(OUT + 'unfold-listing-' + size + '-close.jpg', (p) => p.keyboard.press('Escape'), { ms: 1200, frames: size === 'wide' ? 6 : 6, columns: size === 'wide' ? 3 : 6 }));
    });
  }
})();
