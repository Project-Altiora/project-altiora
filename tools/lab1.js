const { visit } = require('./cam.js');
const OUT = '/tmp/claude-0/s/060437587266/scratchpad/lab-shots/';
const at = (id, path = '') => 'http://localhost:4870/x/' + id + '/' + path;
(async () => {
  for (const size of ['wide', 'tall']) {
    await visit({ url: at('first-light'), size }, async ({ page, sheet, film }) => {
      await page.waitForTimeout(2500);
      await sheet(OUT + 'first-light-' + size + '.jpg', (p) => p.evaluate(() => { LAB.replay(); }), { step: 200, frames: size === 'wide' ? 9 : 10, columns: size === 'wide' ? 3 : 5 });
    });
  }
})();
