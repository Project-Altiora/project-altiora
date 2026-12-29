const { open } = require('./three.js');
(async () => {
  const b = await open(process.argv[2] || 'chromium');
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(process.argv[2] === 'firefox' ? {} : { hasTouch: w < 700, isMobile: w < 700 }) })).newPage(), bad = [];
    p.on('pageerror', (e) => bad.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
    await p.goto('http://127.0.0.1:4910/preview/index.html');
    await p.waitForTimeout(1200);
    await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/preview-shots/page-${w}.jpg`, fullPage: true, type: 'jpeg', quality: 75 });
    const wide = await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
    await p.locator('[data-try="engraving"]').scrollIntoViewIfNeeded();
    await p.waitForTimeout(900);
    const plays = await p.evaluate(() => [...document.querySelectorAll('video')].filter((v) => !v.paused).length);
    await p.locator('[data-try="engraving"]').click();
    const f = p.frameLocator('iframe');
    await p.waitForFunction(() => { const w = document.querySelector('iframe').contentWindow; return w && w.__ready === true; }, null, { timeout: 60000 });
    await p.waitForTimeout(500);
    await p.keyboard.press('ArrowDown');
    await p.waitForTimeout(5000);
    await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/preview-shots/try-${w}.jpg`, type: 'jpeg', quality: 80 });
    await p.locator('#close').click();
    await p.waitForTimeout(300);
    console.log(w, 'window/content', wide, 'playing', plays, 'closed', await p.evaluate(() => document.querySelector('.try').hidden && document.activeElement.dataset.try), bad);
  }
  await b.close();
})();
