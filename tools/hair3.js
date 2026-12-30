const { open } = require('./three.js'), { execFileSync } = require('child_process'), fs = require('fs');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(700, 500); await p.mouse.move(705, 505);
  await p.waitForFunction(() => document.getElementById("cards").tide); await p.waitForTimeout(2700);
  await p.evaluate(() => document.querySelector('input[value=scholarship]').click()); await p.waitForTimeout(1700);
  await p.evaluate(() => scrollTo({ top: 700, behavior: 'instant' })); await p.waitForTimeout(900);
  await p.screenshot({ type: 'jpeg', quality: 90 });
  await p.evaluate(() => { document.querySelector('input[value=scholarship]').click(); window.__a = document.getAnimations(); for (const a of __a) { a.pause(); a.currentTime = 0; } }); await p.waitForTimeout(120);
  const q = await (await b.newContext()).newPage();
  const dark = async () => { const s = (await p.screenshot({ clip: { x: 900, y: 505, width: 290, height: 50 } })).toString('base64'); return q.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, i.width, i.height).data, rows = []; for (let y = 0; y < i.height; y++) { let m = 0; for (let x = 0; x < i.width; x++) m += d[(y * i.width + x) * 4]; m /= i.width; if (m < 243) rows.push((505 + y) + ':' + m.toFixed(0)); } return rows.join(' '); }, s); };
  let bad = 0; const G = process.env.GROUND; if (G) await p.addStyleTag({ content: '.afloat{background:' + G + '!important}' });
  for (let k = 0; k < 24; k++) { await p.evaluate(() => { document.querySelector('.shelf').style.visibility = 'hidden'; }); await p.waitForTimeout(20); await p.evaluate(() => { document.querySelector('.shelf').style.visibility = ''; }); await p.waitForTimeout(50); if (await dark()) bad++; }
  console.log(G || 'as it is', 'stray rows in', bad, 'of 24');
  await b.close();
})();
