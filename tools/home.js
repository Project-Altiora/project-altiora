const { open } = require('./three.js');
const [out, size = '1440x900', xs = '0,1,2,3', scrolls = '', engine = 'chromium', url = 'http://127.0.0.1:4820/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const each = +(process.env.EACH || 700), cols = +(process.env.COLS || 2), K = +(process.env.K || 1);
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }), ...(process.env.CALM ? { reducedMotion: 'reduce' } : {}) }), p = await ctx.newPage(), shots = [];
  p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 600))); p.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|READ-usage/.test(m.text())) console.log('LOG', m.text().slice(0, 500)); });
  await p.goto(url); if (!process.env.CALM && !process.env.WAIT) { await p.waitForFunction(() => !window.altioraStage || altioraStage.ready || altioraStage.signal.aborted, null, { timeout: 60000 }); await p.waitForTimeout(1200); } else await p.waitForTimeout(+(process.env.WAIT || 2600));
  const take = async (name) => shots.push([name, (await p.screenshot(process.env.JPG ? { type: 'jpeg', quality: 90 } : {})).toString('base64')]);
  for (const x of xs.split(',').filter(Boolean)) { await p.evaluate(async (x) => { for (let i = 0; i < 16; i++) { altioraStage.seek(x); await new Promise((r) => setTimeout(r, 40)); } altioraStage.seek(x); }, +x); if (engine === 'webkit') { await p.waitForTimeout(80); await p.evaluate((x) => altioraStage.seek(x), +x); } await p.waitForTimeout(120); await take('x=' + x); }
  if (scrolls) { if (!process.env.CALM) await p.evaluate(() => { altioraStage.seek(4); altioraStage.free(); }); await p.waitForTimeout(200); for (const y of scrolls.split(',')) { await p.evaluate((y) => scrollTo({ top: y.endsWith('v') ? parseFloat(y) * innerHeight : y === 'end' ? 1e7 : +y, behavior: 'instant' }), y); await p.waitForTimeout(+(process.env.REST || 350)); await take('y=' + y); } }
  console.log(JSON.stringify(await p.evaluate(() => ({ tall: document.documentElement.scrollHeight, wide: document.documentElement.scrollWidth, inner: innerWidth, film: document.documentElement.className, at: document.documentElement.dataset.at }))));
  const sheet = await b.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">${t}</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1200)); process.exit(1); });
