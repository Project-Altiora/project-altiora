const { visit, board } = require('./cam.js');
const OUT = '/tmp/claude-0/s/060437587266/scratchpad/lab-shots/';
const at = (id, path = '') => 'http://localhost:4870/x/' + id + '/' + path;
(async () => {
  await visit({ url: at('thumb-film'), size: 'tall' }, async ({ page, cdp, film, browser }) => {
    await film();
    await page.waitForTimeout(3000);
    const shots = [];
    const shot = async (label) => shots.push([label, (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 72 })).data]);
    const touch = (type, y, x = 180) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y }] });
    const where = () => page.evaluate(() => (scrollY / document.querySelector('.stage').offsetHeight).toFixed(3));
    await shot('rest');
    await touch('touchStart', 700);
    for (const y of [690, 670, 640, 600, 560, 520, 480, 440, 400]) { await touch('touchMove', y); await page.waitForTimeout(60); if ([640, 560, 480, 400].includes(y)) await shot('finger ' + (700 - y) + ' px up, at ' + await where()); }
    await touch('touchEnd');
    for (const ms of [150, 300, 500]) { await page.waitForTimeout(ms); await shot('+' + ms + ' ms, at ' + await where()); }
    await page.waitForTimeout(1200);
    await shot('later, at ' + await where());
    const before = await where();
    await touch('touchStart', 700);
    for (const y of [690, 680, 670, 660, 650, 640]) { await touch('touchMove', y); await page.waitForTimeout(40); }
    await page.waitForTimeout(250);
    await touch('touchEnd');
    await page.waitForTimeout(1500);
    console.log('short slow 60 px swipe: from', before, 'to', await where());
    await shot('after a short slow swipe, at ' + await where());
    await board(browser, OUT + 'thumb-film.jpg', shots, 5, 1440);
  });
})();
