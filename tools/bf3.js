const { chromium } = require('playwright');
(async () => {
  for (const path of ['/programmes/', '/help/', '/opportunities/', '/about/', '/']) {
    const b = await chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'], args: ['--disable-features=PaintHolding'] });
    const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    const cdp = await p.context().newCDPSession(p);
    await cdp.send('Page.enable');
    cdp.on('Page.backForwardCacheNotUsed', (e) => console.log(path, JSON.stringify(e.notRestoredExplanations.map((x) => x.reason + ':' + x.type))));
    await p.goto(process.argv[2] + path); await p.waitForTimeout(600);
    await p.evaluate(() => { window.mine = 7; });
    await p.goto(process.argv[2] + '/terms/'); await p.waitForTimeout(1000);
    await p.goBack(); await p.waitForTimeout(1000);
    console.log(path, await p.evaluate(() => [window.mine, scrollY].join(' ')).catch((e) => e.message.slice(0, 200)));
    await b.close();
  }
})();
