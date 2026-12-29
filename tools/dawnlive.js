const { chromium } = require('playwright');
const [size = '1440x900', path = '/', act = '', at = '0'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: w < 1000, ...(process.env.CTX ? JSON.parse(process.env.CTX) : {}) }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERR', String(e)));
  await p.addInitScript(() => {
    window.log = [];
    let last = '';
    const tick = (t) => {
      const root = document.documentElement, d = document.querySelector('.dawn');
      const now = [root.className, root.dataset.tone || '-', root.dataset.top || '-', d ? d.className : 'none', window.dawn ? +dawn.sky + '' + +dawn.sea : ''].join(' | ');
      if (now !== last) log.push([Math.round(performance.now()), now]);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await p.goto((process.env.BASE || 'http://127.0.0.1:4808') + path, { waitUntil: 'commit' });
  if (act) {
    await p.waitForSelector('.dawn.on', { state: 'attached', timeout: 4000 }).catch(() => console.log('no dawn'));
    await p.waitForTimeout(+at);
    if (act === 'wheel') { await p.mouse.move(400, 300); await p.mouse.wheel(0, 100); } else if (act === 'key') await p.keyboard.press('ArrowDown'); else if (act === 'press') await p.mouse.click(400, 300); else if (act === 'move') await p.mouse.move(400, 300); else if (act === 'tab') await p.keyboard.press('Tab');
    await p.evaluate(() => log.push([Math.round(performance.now()), 'ACT']));
  }
  await p.waitForTimeout(2500);
  for (const [t, s] of await p.evaluate(() => log)) console.log(t, s);
  console.log('paint', JSON.stringify(await p.evaluate(() => performance.getEntriesByType('paint').map((e) => [e.name, Math.round(e.startTime)]))));
  await b.close();
})();
