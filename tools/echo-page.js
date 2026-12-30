const fs = require('fs'), { open } = require('./three.js');
const [out, engine, size, paths, base = 'http://127.0.0.1:4803', worst = '6'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), K = 1, T = 256;
(async () => {
  const browser = await open(engine), rows = [];
  for (const path of paths.split(',')) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('ERR', path, String(e).slice(0, 500)));
    await page.goto(base + path); await page.waitForTimeout(2800); if (process.env.Q) { await page.fill('#q', process.env.Q); await page.waitForTimeout(2200); }
    await page.addStyleTag({ content: 'header,.tray{visibility:hidden!important}*,*::before,*::after{animation:none!important;transition:none!important}.filters{position:static!important}' });
    await page.addScriptTag({ content: fs.readFileSync(process.env.ECHO || '/home/user/project-altiora/src/header/echo.js', 'utf8') + ';window.echo = createEcho({ tile: 256 });' });
    const total = await page.evaluate(() => document.documentElement.scrollHeight), all = [];
    for (let y = 0; y < total; y += h) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(40); }
    for (let i = 0; (i + 1) * T <= total - Math.max(0, h - T) || i === 0; i++) {
      await page.evaluate((y) => scrollTo(0, y), i * T); await page.waitForTimeout(60);
      const ok = await page.evaluate((y) => Math.abs(scrollY - y) < 1, i * T); if (!ok) break;
      const paint = () => page.evaluate(([i, w, k]) => { const a = performance.now(); echo.paint(i, 0, w, k); return [performance.now() - a, echo.canvas.toDataURL('image/png')]; }, [i, w, K]);
      await paint(); await page.waitForTimeout(80); await page.evaluate(() => echo.forget()); const [ms, src] = await paint();
      const real = 'data:image/png;base64,' + (await page.screenshot({ clip: { x: 0, y: 0, width: w, height: T } })).toString('base64');
      const [mean, far] = await page.evaluate(async ([a, b]) => { const load = async (s) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height); }; const A = await load(a), B = await load(b); let s = 0, big = 0; for (let i = 0; i < A.data.length; i += 4) { const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]); s += d / 3; if (d > 150) big++; } const n = A.data.length / 4; return [s / n, big / n * 100]; }, [src, real]);
      all.push({ path, i, ms, mean, far, real, src });
    }
    const m = (k) => all.map((r) => r[k]).sort((a, b) => a - b);
    console.log(engine, size, path, 'tiles', all.length, 'ms', m('ms')[all.length >> 1].toFixed(1), 'most', m('ms').pop().toFixed(1), '| mean', m('mean')[all.length >> 1].toFixed(2), 'most', m('mean').pop().toFixed(2), '| far off %', m('far')[all.length >> 1].toFixed(2), 'most', m('far').pop().toFixed(2));
    rows.push(...all); await ctx.close();
  }
  rows.sort((a, b) => b.mean - a.mean);
  const page = await browser.newPage({ viewport: { width: Math.min(w, 1500) * (w < 700 ? 2 : 1) + 30, height: 200 } });
  await page.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial">' + rows.slice(0, +worst).map((r) => `<p style="margin:8px 0 2px">${r.path} tile ${r.i} mean ${r.mean.toFixed(2)} far ${r.far.toFixed(2)} %</p><div style="display:flex;gap:6px;flex-direction:${w < 700 ? 'row' : 'column'}"><img src="${r.real}" style="width:${w < 700 ? w : Math.min(w, 1500)}px"><img src="${r.src}" style="width:${w < 700 ? w : Math.min(w, 1500)}px"></div>`).join('') + '</body>');
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
