const fs = require('fs'), { open } = require('../tools/three.js');
const [out, size = '390x844', path = '/team/', engine = 'chromium', from = '0', base = 'http://127.0.0.1:4803'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), K = +(process.env.K || 2);
(async () => {
  const browser = await open(engine), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }) }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700)));
  await page.route(/\/glass\.[0-9a-f]+\.js/, (r) => r.abort());
  await page.goto(base + path); await page.waitForTimeout(500);
  await page.addStyleTag({ content: fs.readFileSync(__dirname + '/bar.css', 'utf8') });
  await page.evaluate(() => { const s = document.querySelector('.menu > summary'), w = document.createElement('span'), p = document.createElement('span'), here = document.querySelector('.menu-box > a[aria-current="page"]'); w.className = 'word'; w.append(...s.childNodes); p.className = 'place'; p.textContent = here ? here.textContent : 'Project Altiora'; s.append(p, w); const m = document.querySelector('.menu'), dock = document.createElement('div'); dock.className = 'dock'; m.replaceWith(dock); dock.append(m); });
  await page.addScriptTag({ content: ['echo', 'lens', 'glass', 'header'].map((f) => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n') + `;window.went = []; window.head = createHeader(document.querySelector('header.bar'), { go: (i, a) => (went.push(a.textContent.trim()), true) });` });
  await page.evaluate((y) => scrollTo(0, y), +from); await page.waitForTimeout(1200);
  const shots = [], clip = w < 700 ? { x: 0, y: h - 130, width: w, height: 130 } : { x: w * .3, y: 0, width: w * .7, height: 120 }, snap = async (t) => shots.push([t, (await page.screenshot({ clip })).toString('base64')]);
  const s = await page.evaluate(() => { const r = (document.querySelector('.dock') && innerWidth <= 700 ? document.querySelector('.dock') : document.querySelector('header.bar')).getBoundingClientRect(); return { ...head.state, left: r.left, bottom: r.bottom }; });
  await snap('rest at ' + s.goal);
  const y = s.bottom - 16, x0 = s.left + s.at, to = s.left + (w < 700 ? 60 : s.stops[1]);
  await page.mouse.move(x0, y); await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(x0 + (to - x0) * i / 12, y); await page.waitForTimeout(30); if (i % 4 === 0) await snap('drag ' + i); }
  await page.waitForTimeout(250); await snap('held'); await page.mouse.up(); await page.waitForTimeout(700); await snap('let go: ' + (await page.evaluate(() => went.join())));
  const open1 = await page.evaluate(() => document.querySelector('.menu').open); console.log(engine, 'went', await page.evaluate(() => went.join()), '| menu opened by the drag:', open1);
  if (w < 700) { await page.touchscreen.tap(w - 60, h - 40); await page.waitForTimeout(300); console.log('a tap opens the menu:', await page.evaluate(() => document.querySelector('.menu').open)); }
  const each = +(process.env.EACH || (w < 700 ? 390 : 800)), cols = +(process.env.COLS || (w < 700 ? 3 : 2)), sheet = await browser.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">${t}</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 });
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
