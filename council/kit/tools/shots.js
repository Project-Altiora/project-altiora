const { open } = require('/tmp/claude-0/s/060437587266/scratchpad/tools/three.js');
const [name, out, ...rest] = process.argv.slice(2), o = Object.fromEntries(rest.map((a) => a.split('=')));
const sizes = (o.sizes || '1440x900,390x844').split(','), xs = (o.x || '0,1,2,3').split(',').map(Number), D = +(o.dsf || 1), cols = +(o.cols || 0), base = o.base || 'http://127.0.0.1:4900';
(async () => {
  const browser = await open(o.browser || 'chromium'), rows = [];
  for (const s of sizes) {
    const [w, h] = s.split('x').map(Number), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, hasTouch: w < 700, ...(o.browser === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('PAGE ERROR', String(e).slice(0, 1800)));
    page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 1800)); });
    await page.goto(`${base}/designs/${name}/${o.page || ''}`);
    await page.waitForFunction(() => window.__ready === true && !!window.__seek, null, { timeout: 90000 });
    const row = [];
    for (const x of xs) {
      const t0 = Date.now();
      await page.evaluate(([x, v, t]) => window.__seek(x, v, t), [x, +(o.v || 0), +(o.t || 60)]);
      await page.waitForTimeout(60);
      row.push({ x, src: 'data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 92 })).toString('base64'), ms: Date.now() - t0 });
    }
    rows.push({ s, w, h, row });
    await ctx.close();
  }
  const page = await (await browser.newContext({ viewport: { width: 1640, height: 200 } })).newPage(), wide = +(o.width || 1600);
  await page.setContent('<body style="margin:10px;background:#1b1b1b;color:#ddd;font:12px Arial">' + rows.map(({ s, w, h, row }) => { const n = cols || (w > h ? Math.min(2, row.length) : Math.min(row.length, 6)), each = Math.min(w, Math.floor((wide - (n - 1) * 8) / n)); return `<p>${s}</p><div style="display:flex;flex-wrap:wrap;gap:8px;width:${wide}px">` + row.map((r) => `<div style="width:${each}px">${xs.length > 1 ? r.x : ''}<img src="${r.src}" style="display:block;width:100%"></div>`).join('') + '</div>'; }).join('') + '</body>');
  await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 });
  await browser.close();
  console.log(out);
})().catch((e) => { console.log('FAILED', String(e).slice(0, 2000)); process.exit(1); });
