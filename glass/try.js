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
      await page.addStyleTag({ content: fs.readFileSync(__dirname + '/bar.css', 'utf8') });
      await page.addScriptTag({ content: ['echo', 'lens', 'bar'].map((f) => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n') + `;window.bar = createBar({ host: document.querySelector('header.bar'), words: [...document.querySelectorAll('.bar > .brand, .bar > .nav > a, .bar > details > summary')] }); Object.assign(bar.lens.look, ${look});` });
      for (const y of ys.split('/').map(Number)) {
        await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(200);
        await page.waitForTimeout(900);
        const ms = await page.evaluate(() => { const a = performance.now(); bar.lens.forget(); bar.lens.fill(); return performance.now() - a; });
        await page.evaluate(() => bar.wake()); await page.waitForTimeout(200);
        rows.push({ label: `${engine} ${path} @${y} ${ms.toFixed(2)} ms`, src: 'data:image/png;base64,' + (await page.screenshot({ clip: process.env.CLIP ? (([x, y, width, height]) => ({ x, y, width, height }))(process.env.CLIP.split(',').map(Number)) : { x: 0, y: 0, width: w, height: tall } })).toString('base64') });
      }
      await ctx.close();
    }
    await browser.close();
  }
  const b = await open('chromium'), page = await b.newPage({ viewport: { width: +(process.env.SHEET || Math.min(1500, w * 2) + 20), height: 200 } });
  await page.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial">' + rows.map((r) => `<p style="margin:8px 0 2px">${r.label}</p><img src="${r.src}" style="width:100%;display:block">`).join('') + '</body>');
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 90 }); await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
