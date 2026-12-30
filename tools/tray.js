const { open } = require('./three.js');
const [out, size = '390x664', y = '1100', engine = 'chromium', base = 'http://127.0.0.1:4806', path = '/opportunities/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), K = +(process.env.K || 2);
const TIMES = (process.env.T || '16,60,120,200,300,420,600,900,-40,-100,-180,-260,-400').split(',').map(Number);
(async () => {
  const browser = await open(engine), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700)));
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance); let queue = [], held = false, clock = 0, id = 1e6;
    window.requestAnimationFrame = (f) => (held ? (queue.push(f), id++) : raf(f)); performance.now = () => (held ? clock : now()); window.__hold = () => { clock = now(); held = true; };
    window.__step = (ms) => { for (let left = ms; left > 0; left -= 8) { clock += Math.min(8, left); const q = queue; queue = []; for (const f of q) f(clock); } };
  });
  await page.goto(base + path); await page.waitForTimeout(400);
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +y); await page.waitForTimeout(1500);
  await page.evaluate(() => { __hold(); window.pick = [...document.querySelectorAll('[data-save]')].filter((b) => { const r = b.getBoundingClientRect(); return r.top > 100 && r.top < innerHeight; })[0]; pick.click(); });
  const shots = [], tall = w < 700 ? 230 : 130, clip = { x: 0, y: h - tall, width: w, height: tall }; let at = 0, back = false;
  for (const t of TIMES) {
    if (t < 0 && !back) { back = true; at = 0; await page.evaluate(() => pick.click()); }
    await page.evaluate((ms) => __step(ms), Math.max(0, Math.abs(t) - at)); at = Math.abs(t); if (engine === 'webkit') await page.waitForTimeout(80);
    shots.push([t, (await page.screenshot({ clip })).toString('base64')]);
  }
  console.log(engine, JSON.stringify(await page.evaluate(() => ({ hidden: document.querySelector('#tray').hidden, canvases: document.querySelectorAll('.tray canvas').length, glassy: document.querySelector('#tray').className }))));
  const each = +(process.env.EACH || (w < 700 ? 300 : 700)), cols = +(process.env.COLS || (w < 700 ? 5 : 2)), sheet = await browser.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">${t < 0 ? 'away ' + -t : t} ms</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
