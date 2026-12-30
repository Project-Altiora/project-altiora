const fs = require('fs'), { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, bypassCSP: true })).newPage();
  await p.goto('http://127.0.0.1:4806/'); await p.waitForTimeout(1500);
  await p.addScriptTag({ content: fs.readFileSync('/home/user/project-altiora/src/header/echo.js', 'utf8') + ';window.echo = createEcho({ tile: 256 });' });
  await p.evaluate(() => scrollTo({ top: 3500, behavior: 'instant' })); await p.waitForTimeout(500);
  const row = async (css) => { await p.evaluate((c) => { let e = document.getElementById('zz'); if (!e) { e = document.createElement('style'); e.id = 'zz'; document.head.append(e); } e.textContent = c; }, css); await p.waitForTimeout(200); await p.evaluate(() => { echo.forget(); echo.paint(15, 0, 390, 1); }); await p.waitForTimeout(400); return p.evaluate(() => { echo.forget(); echo.paint(15, 0, 390, 1); const g = echo.canvas.getContext('2d'), y0 = 3918 - 3840; return [-2, -1, 0, 1, 2].map((d) => [...g.getImageData(20, y0 + d, 1, 1).data].slice(0, 3).join(',')).join(' | '); }); };
  console.log('as is      ', await row(''));
  console.log('no sea bg  ', await row('.sea{background:none!important}'));
  console.log('only grad  ', await row('.sea{background:linear-gradient(var(--peach) 80%,var(--ink) 80%)!important}'));
  console.log('grad 0     ', await row('.sea{background:linear-gradient(var(--peach) 0,var(--peach) 80%,var(--ink) 80%)!important}'));
  console.log('no foot    ', await row('.foot{background:none!important;border:0!important}'));
  await b.close();
})();
