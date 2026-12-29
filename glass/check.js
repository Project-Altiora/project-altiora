const fs = require('fs'), { open } = require('../tools/three.js');
const [out, size, paths, base = 'http://127.0.0.1:4803', engine = 'chromium'] = process.argv.slice(2);
const [w, h] = size.split('x').map(Number), K = 2;
(async () => {
  const browser = await open(engine), rows = [];
  for (const spec of paths.split(',')) {
    const [path, ys = '0'] = spec.split('@');
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 500)));
    await page.goto(base + path); await page.waitForTimeout(700);
    await page.addStyleTag({ content: 'header{visibility:hidden!important}*{animation:none!important;transition:none!important}' });
    await page.addScriptTag({ content: fs.readFileSync(__dirname + '/echo.js', 'utf8') + ';window.echo = createEcho({});' });
    for (const y of ys.split('/').map(Number)) {
      await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(250);
      const tall = 140;
      await page.evaluate(([w, t, k]) => { echo.paint(0, 0, w, t, k); }, [w, tall, K]); await page.waitForTimeout(350);
      const r = await page.evaluate(([w, t, k]) => { const a = performance.now(); echo.paint(0, 0, w, t, k); const ms = performance.now() - a; return { ms, src: echo.canvas.toDataURL('image/png') }; }, [w, tall, K]);
      const real = (await page.screenshot({ clip: { x: 0, y: 0, width: w, height: tall } })).toString('base64');
      const diff = await page.evaluate(async ([a, b]) => { const load = async (s) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height); }; const A = await load(a), B = await load(b); let s = 0, big = 0; for (let i = 0; i < A.data.length; i += 4) { const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]); s += d / 3; if (d > 150) big++; } const n = A.data.length / 4; return [s / n, big / n * 100]; }, [r.src, 'data:image/png;base64,' + real]);
      rows.push({ label: `${path} @${y}  ${r.ms.toFixed(1)} ms  mean ${diff[0].toFixed(2)}  far off ${diff[1].toFixed(2)} %`, a: 'data:image/png;base64,' + real, b: r.src });
      console.log(engine, rows[rows.length - 1].label);
    }
    await ctx.close();
  }
  const page = await browser.newPage({ viewport: { width: Math.min(w, 1500) + 20, height: 200 } });
  await page.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial">' + rows.map((r) => `<p style="margin:8px 0 2px">${r.label}</p><img src="${r.a}" style="width:100%;display:block;margin-bottom:3px"><img src="${r.b}" style="width:100%;display:block">`).join('') + '</body>');
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
