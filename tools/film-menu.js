const { open } = require('./three.js');
const [out, size = '390x664', engine = 'chromium', K = 2] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +K, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }) }), p = await ctx.newPage(), shots = [];
  p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700)));
  await p.goto('http://127.0.0.1:4820/' + (process.env.LANG_ || '')); await p.waitForFunction(() => window.altioraStage && altioraStage.ready && window.altioraHeader, null, { timeout: 60000 });
  const take = async (n) => shots.push([n, (await p.screenshot()).toString('base64')]);
  const sel = w <= 1020 || h <= 500 ? '.menu' : '.langs-bar';
  for (const n of (process.env.AT || '1,3').split(',').map(Number)) {
    await p.evaluate((n) => altioraStage.go(n), n); await p.waitForFunction((n) => altioraStage.motion.x === n, n, { timeout: 30000 }); await p.waitForTimeout(700);
    await take('stage ' + n);
    await p.locator(sel + ' > summary').click({ position: { x: 20, y: 20 } }); await p.waitForTimeout(130); await take('opening');
    await p.waitForTimeout(1500); await take('open'); console.log(await p.evaluate((sel) => { const d = document.querySelector(sel), q = d.querySelector('.menu-box, ul'); return JSON.stringify([d.open, getComputedStyle(q).opacity, q.style.clipPath, document.querySelector('.stage').style.cssText]); }, sel));
    await p.locator(sel + ' > summary').click({ position: { x: 20, y: 20 } }); await p.waitForTimeout(110); await take('closing'); await p.waitForTimeout(1200);
  }
  const each = +(process.env.EACH || 390), cols = +(process.env.COLS || 4), sheet = await b.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">${t}</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1200)); process.exit(1); });
