const { visit } = require('./cam.js');
const [,, base, size = 'wide', label = 'new', only = '', step = 48, frames = 16] = process.argv;
const NAMES = ['hero', 'health', 'knowledge', 'opportunity', 'letter'];
(async () => {
  await visit({ url: base, size }, async ({ page, film, sheet, errors, wait, cdp }) => {
    await film();
    await page.evaluate(() => { dispatchEvent(new PointerEvent('pointerdown')); });
    let quiet = 0, n = -1;
    for (let i = 0; i < 80 && quiet < 6; i++) { await wait(250); const m = await page.evaluate(() => performance.getEntriesByType('resource').length); quiet = m === n ? quiet + 1 : 0; n = m; }
    const x = size === 'wide' ? 600 : 200, y = 500;
    const push = async (d) => cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: d * 100 }).catch(() => {});
    const go = async (i) => page.evaluate((i) => { const a = [...document.querySelectorAll('a[data-scene]')].find((a) => a.dataset.scene === ['hero', 'health', 'knowledge', 'opportunity'][i]); a.click(); }, i);
    for (const leg of (only || '01,12,23,34,43,32,21,10').split(',')) {
      const [a, b] = leg.split('').map(Number);
      if (a === 4) { await go(3); await wait(2500); await page.mouse.move(x, y); await push(1); } else await go(a);
      await wait(4000);
      await sheet(`/tmp/claude-0/s/060437587266/scratchpad/shots/${label}-${size}-${leg}.jpg`, async () => { push(Math.sign(b - a)); await wait(30); }, { step: +step, frames: +frames, columns: size === 'wide' ? 4 : 8, before: false });
      await wait(1500);
      console.log(leg, JSON.stringify(await page.evaluate(() => ({ cls: document.documentElement.className, on: [...document.querySelectorAll('.scene')].map((s) => s.querySelector('.words').style.opacity), y: scrollY, hash: location.hash }))));
    }
  });
})().catch((e) => { console.error(e); process.exit(1); });
