const { open } = require('../tools/three.js'), mount = require('./mount.js');
const [out, engine = 'chromium', path = '/programmes/', ...list] = process.argv.slice(2);
(async () => {
  const browser = await open(engine), shots = [];
  for (const one of list) {
    const [size, y, act] = one.split('@'), [w, h] = size.split('x').map(Number), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.K || 1), bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 500)));
    await mount(page, 'http://127.0.0.1:4803', path);
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +y); await page.waitForTimeout(900);
    if (act === 'open') { await page.locator(w > 1020 && h > 500 ? '.langs-bar > summary' : '.menu > summary').click({ position: { x: 10, y: 20 } }); await page.waitForTimeout(1500); }
    shots.push([one, w, (await page.screenshot()).toString('base64')]); await ctx.close();
  }
  const sheet = await browser.newPage({ viewport: { width: +(process.env.W || 1900), height: 300 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px;align-items:start">' + shots.map(([t, w, s]) => `<div><p style="margin:0 0 2px">${t}</p><img src="data:image/png;base64,${s}" style="width:${w > 1000 ? 920 : w > 700 ? 600 : 300}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
