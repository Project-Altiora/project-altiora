const three = require('./three.js'), fs = require('fs');
const base = process.env.BASE || 'http://127.0.0.1:4806';
(async () => {
  const kinds = { now: '', whole: '.prog-hero .art img{inset:auto!important;left:0!important;bottom:0!important;width:627px!important;height:836px!important;object-fit:fill!important}', high: '.prog-hero{min-height:0!important;height:815px!important}.prog-hero .art img{inset:auto!important;left:0!important;bottom:0!important;width:627px!important;height:836px!important;object-fit:fill!important}', art: '.prog-hero{min-height:0!important;height:812px!important;grid-template-columns:627px minmax(0,1fr)!important}' };
  for (const engine of ['chromium', 'webkit', 'firefox']) {
    const browser = await three.open(engine), page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    for (const k in kinds) {
      await page.goto(base + '/programmes/youth-innovation-entrepreneurship/');
      if (kinds[k]) await page.addStyleTag({ content: kinds[k] });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/runs/box-${engine}-${k}.png`, clip: { x: 0, y: 117, width: 600, height: 640 } });
    }
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
