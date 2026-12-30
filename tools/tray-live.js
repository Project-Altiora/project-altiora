const { open } = require('./three.js');
(async () => {
  for (const engine of (process.argv[3] || 'chromium,webkit,firefox').split(',')) {
    const b = await open(engine), ctx = await b.newContext({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 2, ...(engine === 'firefox' ? {} : { isMobile: true, hasTouch: true }) }), p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700)));
    await p.goto('http://127.0.0.1:4806/opportunities/'); await p.waitForTimeout(400);
    await p.evaluate(() => scrollTo({ top: 900, behavior: 'instant' })); await p.waitForTimeout(1500);
    const press = () => p.evaluate(() => { window.pick ||= [...document.querySelectorAll('[data-save]')].filter((b) => { const r = b.getBoundingClientRect(); return r.top > 100 && r.top < innerHeight; })[0]; pick.click(); });
    await press(); await p.waitForTimeout(1800); await p.screenshot({ path: `${process.argv[2]}-${engine}-1.png`, clip: { x: 0, y: 434, width: 390, height: 230 } });
    await p.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' })); await p.waitForTimeout(900); await p.screenshot({ path: `${process.argv[2]}-${engine}-2.png`, clip: { x: 0, y: 434, width: 390, height: 230 } });
    await press(); await p.waitForTimeout(120); await press(); await p.waitForTimeout(900); await p.screenshot({ path: `${process.argv[2]}-${engine}-3.png`, clip: { x: 0, y: 434, width: 390, height: 230 } });
    await press(); await p.waitForTimeout(700);
    const gone = await p.evaluate(() => ({ hidden: document.querySelector('#tray').hidden, canvases: document.querySelectorAll('.tray canvas').length }));
    await press(); await p.waitForTimeout(900); await p.screenshot({ path: `${process.argv[2]}-${engine}-4.png`, clip: { x: 0, y: 434, width: 390, height: 230 } });
    await p.reload(); await p.waitForTimeout(700); const early = await p.evaluate(() => ({ hidden: document.querySelector('#tray').hidden, cls: document.querySelector('#tray').className }));
    await p.evaluate(() => scrollTo({ top: 1000, behavior: 'instant' })); await p.waitForTimeout(1500); await p.screenshot({ path: `${process.argv[2]}-${engine}-5.png`, clip: { x: 0, y: 434, width: 390, height: 230 } });
    console.log(engine, JSON.stringify({ gone, early, late: await p.evaluate(() => document.querySelector('#tray').className), wide: await p.evaluate(() => [innerWidth, document.documentElement.scrollWidth]) }));
    await b.close();
  }
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
