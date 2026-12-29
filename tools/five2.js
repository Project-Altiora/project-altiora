const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  for (const [name, css] of [['as it is', null], ['no animation', 'main > :first-child{animation:none!important}'], ['opacity', '@keyframes arrive{from{opacity:.4}to{opacity:1}}'], ['anchor none', 'main > :first-child{overflow-anchor:none}'], ['clip', '@keyframes arrive{from{clip-path:inset(0 0 5% 0)}to{clip-path:inset(0)}}']]) {
    const b = await chromium.launch();
    const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
    if (css) await c.route('**/site.*.css', async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()) + '\n' + css }); });
    const p = await c.newPage();
    const out = [];
    for (const path of ['/programmes/', '/help/', '/about/', '/team/', '/volunteer/']) {
      await p.goto(process.argv[2] + path); await p.waitForTimeout(500);
      await p.goto(process.argv[2] + '/terms/'); await p.waitForTimeout(500);
      await p.goBack(); await p.waitForTimeout(500);
      out.push(path + ' ' + await p.evaluate(() => scrollY));
    }
    console.log(name.padEnd(14), out.join('  '));
    await b.close();
  }
})();
