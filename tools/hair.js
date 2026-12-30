const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(700, 500); await p.mouse.move(705, 505);
  await p.waitForFunction(() => document.getElementById("cards").tide); await p.waitForTimeout(2700);
  await p.evaluate(() => document.querySelector('input[value=scholarship]').click()); await p.waitForTimeout(1700);
  await p.evaluate(() => scrollTo({ top: 700, behavior: 'instant' })); await p.waitForTimeout(500);
  await p.evaluate(() => { document.querySelector('input[value=scholarship]').click(); window.__a = document.getAnimations(); for (const a of __a) { a.pause(); a.currentTime = 0; } }); await p.waitForTimeout(150);
  const clip = { x: 860, y: 524, width: 330, height: 5 }, base = (await p.screenshot({ clip })).toString('base64');
  const n = await p.evaluate(() => { window.__all = [...document.querySelectorAll('main .opp, main .opp-in, main .swell, main .deep, main #found, main .shelf, main #empty, main form, main .chart, .bar, canvas')]; return __all.length; });
  for (let i = 0; i < n; i++) { await p.evaluate((i) => { __all[i].style.setProperty('visibility', 'hidden', 'important'); }, i); await p.waitForTimeout(40); const s = (await p.screenshot({ clip })).toString('base64'); if (s !== base) console.log(await p.evaluate((i) => { const e = __all[i], r = e.getBoundingClientRect(); return [e.className, e.id, e.parentNode.id, r.left, r.top, r.width, r.height].join(' '); }, i)); await p.evaluate((i) => { __all[i].style.removeProperty('visibility'); }, i); }
  await b.close();
})();
