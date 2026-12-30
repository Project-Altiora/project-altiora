const { open } = require('./three.js');
const [out, size = '1440x900', ts = '0.05,0.2,0.35,0.5,0.65,0.8,0.95,1.1,1.25,1.4', engine = 'chromium', url = 'http://127.0.0.1:4820/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const each = +(process.env.EACH || 500), cols = +(process.env.COLS || 4), K = +(process.env.K || 1);
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }) }), p = await ctx.newPage(), shots = [];
  p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 600)));
  const take = async (name) => shots.push([name, (await p.screenshot()).toString('base64')]);
  await p.addInitScript(() => { const wait = () => { if (window.altioraStage && document.querySelector('.pale')) { altioraStage.seek(0, 0, .05); window.held = true; } else setTimeout(wait, 1); }; wait(); });
  if (process.env.SLOW) await p.route(/film\.[0-9a-f]+\.js/, async (r) => { await new Promise((go) => setTimeout(go, +process.env.SLOW)); r.continue(); });
  await p.goto(url, { waitUntil: 'commit' });
  if (process.env.SLOW) { await p.waitForTimeout(700); await take('before the film'); }
  await p.waitForFunction(() => window.held, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  for (const t of ts.split(',')) {
    await p.evaluate(async (t) => { for (let i = 0; i < 6; i++) { altioraStage.seek(0, 0, t); await new Promise((r) => setTimeout(r, 40)); } }, +t);
    if (engine === 'webkit') { await p.waitForTimeout(80); await p.evaluate((t) => altioraStage.seek(0, 0, t), +t); }
    await p.waitForTimeout(100);
    await take('t=' + t);
  }
  const sheet = await b.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">${t}</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1200)); process.exit(1); });
