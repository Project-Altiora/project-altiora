const { chromium } = require('playwright');
const [base, path = 'about/', pick = '.menu-box a[href*="team"]', w = '390', h = '664'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: true, isMobile: true }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.addInitScript(() => {
    window.log = [];
    addEventListener('pagereveal', (e) => {
      const t0 = performance.now(), tick = () => { const bar = document.querySelector('.bar'), g = bar.querySelector('.hold>.glass'), s = g.querySelector('.sun'); log.push([Math.round(performance.now() - t0), document.documentElement.dataset.passage || '-', getComputedStyle(bar).getPropertyValue('--slim'), Math.round(g.offsetWidth), s ? s.style.opacity : '-', s ? s.style.transform : '-', document.documentElement.dataset.tone || 'light']); if (performance.now() - t0 < 1600) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  });
  await p.goto(base + path); await p.waitForTimeout(900);
  await p.tap('.menu>summary'); await p.waitForTimeout(600);
  await p.tap(pick);
  await p.waitForTimeout(2600);
  const log = await p.evaluate(() => log);
  let was = ''; for (const r of log) { const k = r.slice(1).join(' '); if (k !== was) console.log(r.join('  ')); was = k; }
  await b.close();
})();
