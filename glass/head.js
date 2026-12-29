const fs = require('fs'), { open } = require('../tools/three.js');
const [out, size = '1440x900', path = '/team/', engine = 'chromium', to = '140', base = 'http://127.0.0.1:4803'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), K = +(process.env.K || 1);
const TIMES = (process.env.T || '0,60,120,180,260,360,520,900,-60,-140,-240,-360,-800').split(',').map(Number);
(async () => {
  const browser = await open(engine), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700)));
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance);
    let queue = [], held = false, clock = 0, id = 1e6;
    window.requestAnimationFrame = (f) => (held ? (queue.push(f), id++) : raf(f));
    performance.now = () => (held ? clock : now());
    window.__hold = () => { clock = now(); held = true; };
    window.__step = (ms) => { for (let left = ms; left > 0; left -= 8) { clock += Math.min(8, left); const q = queue; queue = []; for (const f of q) f(clock); } };
  });
  await page.route(/\/glass\.[0-9a-f]+\.js/, (r) => r.abort());
  await page.goto(base + path); await page.waitForTimeout(500);
  await page.addStyleTag({ content: fs.readFileSync(__dirname + '/bar.css', 'utf8') + (process.env.CSS || '') });
  await page.evaluate(() => { const s = document.querySelector('.menu > summary'), w = document.createElement('span'), p = document.createElement('span'), here = document.querySelector('.menu-box > a[aria-current="page"]'); w.className = 'word'; w.append(...s.childNodes); p.className = 'place'; p.textContent = here ? here.textContent : 'Project Altiora'; s.append(p, w); const m = document.querySelector('.menu'), dock = document.createElement('div'); dock.className = 'dock'; m.replaceWith(dock); dock.append(m); });
  await page.addScriptTag({ content: ['echo', 'lens', 'glass', 'header'].map((f) => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n') + `;window.head = createHeader(document.querySelector('header.bar'));` });
  if (process.env.FROM) await page.evaluate((y) => scrollTo(0, y), +process.env.FROM);
  await page.waitForTimeout(1200);
  await page.evaluate(() => __hold());
  const clip = process.env.CLIP ? (([x, y, width, height]) => ({ x, y, width, height }))(process.env.CLIP.split(',').map(Number)) : { x: 0, y: 0, width: w, height: 130 }, shots = [];
  let at = 0, back = false;
  if (process.env.OPEN) await page.evaluate(() => head.open()); else await page.evaluate((y) => scrollTo(0, y), +to); await page.waitForTimeout(150);
  for (const t of TIMES) {
    if (t < 0 && !back) { back = true; at = 0; await page.evaluate((o) => (o ? head.close() : scrollTo(0, 0)), !!process.env.OPEN); await page.waitForTimeout(150); }
    await page.evaluate((ms) => __step(ms), Math.max(0, Math.abs(t) - at)); at = Math.abs(t);
    if (engine === 'webkit') await page.waitForTimeout(80);
    shots.push([t, (await page.screenshot({ clip })).toString('base64')]);
  }
  const each = +(process.env.EACH || 900), cols = +(process.env.COLS || 2), sheet = await browser.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">${t < 0 ? 'back ' + -t : t} ms</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 });
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
