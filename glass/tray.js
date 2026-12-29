const fs = require('fs'), { open } = require('../tools/three.js');
const [out, size = '390x844', y = '1100', engine = 'chromium', base = 'http://127.0.0.1:4803'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), K = +(process.env.K || 2);
const TIMES = (process.env.T || '16,60,120,200,300,420,600,900,-40,-100,-180,-260,-400').split(',').map(Number);
(async () => {
  const browser = await open(engine), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700)));
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance); let queue = [], held = false, clock = 0, id = 1e6;
    window.requestAnimationFrame = (f) => (held ? (queue.push(f), id++) : raf(f)); performance.now = () => (held ? clock : now()); window.__hold = () => { clock = now(); held = true; };
    window.__step = (ms) => { for (let left = ms; left > 0; left -= 8) { clock += Math.min(8, left); const q = queue; queue = []; for (const f of q) f(clock); } };
  });
  await page.route(/\/glass\.[0-9a-f]+\.js/, (r) => r.abort());
  await page.goto(base + '/opportunities/'); await page.waitForTimeout(500);
  await page.addStyleTag({ content: fs.readFileSync(__dirname + '/bar.css', 'utf8') });
  await page.evaluate((y) => scrollTo(0, y), +y);
  await page.addScriptTag({ content: ['echo', 'lens', 'glass'].map((f) => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n') + `;
    const tray = document.querySelector('.tray'); let glass = null;
    const plan = () => { const { width: w, height: h } = tray.getBoundingClientRect(), full = { x: 0, y: 0, w, h }; return { full, parts: [full], from: { x: w / 2 - 34, y: h / 2 - 17, w: 68, h: 34 } }; };
    window.rise = () => { [...document.querySelectorAll('[data-save]')].filter((b) => { const r = b.getBoundingClientRect(); return r.top > 100 && r.top < innerHeight; })[0].click(); glass = createGlass(tray, { lazy: true, plan, words: [document.querySelector('#tray-text'), ...tray.querySelectorAll('button')], step: () => { tray.style.setProperty('--shown', Math.max(0, glass.shown * 1.6 - .6).toFixed(3)); } }); glass.set(0); glass.begin(); glass.form(true); };
    window.sink = () => glass.form(false, () => { tray.hidden = true; });` });
  await page.waitForTimeout(600); await page.evaluate(() => { __hold(); rise(); });
  const shots = [], clip = { x: 0, y: h - (w < 700 ? 230 : 130), width: w, height: w < 700 ? 230 : 130 }; let at = 0, back = false;
  for (const t of TIMES) {
    if (t < 0 && !back) { back = true; at = 0; await page.evaluate(() => sink()); }
    await page.evaluate((ms) => __step(ms), Math.max(0, Math.abs(t) - at)); at = Math.abs(t); if (engine === 'webkit') await page.waitForTimeout(80);
    shots.push([t, (await page.screenshot({ clip })).toString('base64')]);
  }
  const each = +(process.env.EACH || (w < 700 ? 300 : 700)), cols = +(process.env.COLS || (w < 700 ? 5 : 2)), sheet = await browser.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">${t < 0 ? 'away ' + -t : t} ms</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
