const three = require('./three.js');
(async () => {
  const [out, name = 'chromium', size = '390x844', path = '/about/', y = '0'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), wide = w > 1020;
  const b = await three.open(name), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }), p = await c.newPage();
  await p.route(/\/glass\.[^/]*js/, async (r) => { await new Promise((x) => setTimeout(x, 500)); r.continue(); });
  await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + path); await p.waitForTimeout(500);
  if (+y) { await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +y); }
  await p.evaluate(() => { window.t = {}; const look = () => { const g = document.querySelector('.glassy'); if (g && !t.glassy) t.glassy = performance.now(); if (!t.glassy) requestAnimationFrame(look); }; look(); });
  const t0 = Date.now(); await p.locator(wide ? '.langs-bar > summary' : '.menu > summary').click();
  const shots = []; await p.waitForTimeout(400); while (Date.now() - t0 < 1900) { const at = Date.now() - t0; shots.push([at, (await p.screenshot(wide ? { clip: { x: w - 620, y: 0, width: 620, height: 460 } } : {})).toString('base64')]); }
  console.log('glass after', await p.evaluate(() => t.glassy && Math.round(performance.now() - t.glassy)) , 'ms ago; frames', shots.length, 'open', await p.evaluate(() => [...document.querySelectorAll('.menu,.langs-bar')].map((d) => d.open)));
  await p.locator(wide ? '.langs-bar > summary' : '.menu > summary').click(); await p.waitForTimeout(700);
  console.log('after a second press open:', await p.evaluate(() => [...document.querySelectorAll('.menu,.langs-bar')].map((d) => d.open + ' ' + d.className)));
  const v = await (await require('playwright').chromium.launch()).newPage({ viewport: { width: 1500, height: 600 } });
  await v.setContent('<body style="margin:0;background:#444;color:#fff;font:14px sans-serif;display:flex;flex-wrap:wrap;gap:6px">' + shots.map(([t, d]) => `<div>${t} ms<br><img style="height:${wide ? 230 : 420}px" src="data:image/png;base64,${d}"></div>`).join(''));
  await v.waitForTimeout(400); await v.screenshot({ path: out, type: 'jpeg', quality: 85, fullPage: true });
  await b.close(); process.exit();
})();
