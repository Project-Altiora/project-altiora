const fs = require('fs'), { open } = require('../tools/three.js');
const [out, size, paths, engines = 'chromium', base = 'http://127.0.0.1:4803', look = '{}'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), K = +(process.env.K || 2), tall = +(process.env.TALL || 130);
(async () => {
  const rows = [];
  for (const engine of engines.split(',')) {
    const browser = await open(engine);
    for (const spec of paths.split(',')) {
      const [path, ys = '0'] = spec.split('@'), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
      page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 900)));
      await page.goto(base + path); await page.waitForTimeout(600);
      await page.addStyleTag({ content: 'header .edge,header .glass{display:none!important}header.bar{box-shadow:0 10px 34px rgb(50 20 34/.16),0 1px 3px rgb(50 20 34/.10)!important;border-radius:99px}' });
      await page.addScriptTag({ content: fs.readFileSync(__dirname + '/echo.js', 'utf8') + fs.readFileSync(__dirname + '/lens.js', 'utf8') + `;window.echo = createEcho({ ready: () => { lens && lens.forget(); lens && lens.draw(); } }); window.lens = null; window.lens = createLens({ host: document.querySelector('header.bar'), echo, look: ${look} });` });
      for (const y of ys.split('/').map(Number)) {
        await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(200);
        const ms = await page.evaluate(() => { lens.forget(); lens.draw(); const a = performance.now(); lens.draw(); return performance.now() - a; }); await page.waitForTimeout(250);
        await page.evaluate(() => lens.draw());
        rows.push({ label: `${engine} ${path} @${y} ${ms.toFixed(2)} ms`, src: 'data:image/png;base64,' + (await page.screenshot({ clip: { x: 0, y: 0, width: w, height: tall } })).toString('base64') });
      }
      await ctx.close();
    }
    await browser.close();
  }
  const b = await open('chromium'), page = await b.newPage({ viewport: { width: Math.min(1500, w * 2) + 20, height: 200 } });
  await page.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial">' + rows.map((r) => `<p style="margin:8px 0 2px">${r.label}</p><img src="${r.src}" style="width:100%;display:block">`).join('') + '</body>');
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 90 }); await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
