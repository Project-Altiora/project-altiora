const { visit } = require('./cam.js');
const OUT = '/tmp/claude-0/s/060437587266/scratchpad/lab-shots/';
const at = (id, path = '') => 'http://localhost:4870/x/' + id + '/' + path;
(async () => {
  await visit({ url: at('quiet-header', 'programmes/'), size: 'wide' }, async ({ page, cast, still }) => {
    await page.waitForTimeout(600);
    await still(OUT + 'quiet-header-rest.jpg');
    console.log('shrink', await cast(OUT + 'quiet-header-shrink.jpg', async (p) => { await p.mouse.move(700, 500); for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, 60); await p.waitForTimeout(60); } }, { ms: 900, frames: 9, columns: 3 }));
    await still(OUT + 'quiet-header-small.jpg');
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(500);
    console.log('go', await cast(OUT + 'quiet-header-go.jpg', (p) => p.evaluate(() => [...document.querySelectorAll('.top .nav a[href*="team/"], header a[href*="team/"]')][0].click()), { ms: 1200, frames: 9, columns: 3 }));
    await page.hover('.top a[href*="opportunit"]').catch(() => {});
    await page.waitForTimeout(300);
    await still(OUT + 'quiet-header-hover.jpg');
  });
  await visit({ url: at('pocket-sheet', 'programmes/'), size: 'tall' }, async ({ page, cast, still }) => {
    await page.waitForTimeout(700);
    await still(OUT + 'pocket-sheet-rest.jpg');
    const sun = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => getComputedStyle(e).position === 'fixed').map((e) => e.className + ' ' + JSON.stringify(e.getBoundingClientRect())));
    console.log(sun.join('\n').slice(0, 1500));
    console.log('open', await cast(OUT + 'pocket-sheet-open.jpg', async (p) => { await p.touchscreen.tap(195, 815); }, { ms: 1000, frames: 10, columns: 5 }));
    await still(OUT + 'pocket-sheet-opened.jpg');
  });
})();
