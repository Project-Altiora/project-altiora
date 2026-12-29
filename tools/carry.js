const { chromium } = require('playwright');
const [, , base, path, y, press, hover = '300'] = process.argv;
(async () => {
  const b = await chromium.launch({ channel: 'chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage();
  await c.addInitScript(() => {
    const read = (n) => { const bar = document.querySelector('.bar'), sun = bar && bar.querySelector('.sun'); if (!sun) return console.log('@', n, 'no sun'); const r = sun.getBoundingClientRect(), g = bar.querySelector('.glass').getBoundingClientRect(), l = document.querySelector('.nav a:nth-child(5)').getBoundingClientRect(); console.log('@', (performance.timeOrigin + performance.now()).toFixed(0), location.pathname, n, 'slim', (+bar.style.getPropertyValue('--slim')).toFixed(3), 'sun', (r.x + r.width / 2).toFixed(1), 'lit', sun.style.opacity, 'up', sun.style.getPropertyValue('--up'), 'glass', g.x.toFixed(1), g.width.toFixed(1), g.height.toFixed(1), 'word', l.x.toFixed(1), l.y.toFixed(1), document.documentElement.dataset.tone || 'light', document.documentElement.dataset.passage || ''); };
    let until = 0; const tick = () => { read('frame'); if (performance.now() < until) requestAnimationFrame(tick); };
    addEventListener('pointerdown', () => { until = performance.now() + 700; read('down'); requestAnimationFrame(tick); }, true);
    addEventListener('pageswap', () => read('swap'));
    addEventListener('pagereveal', () => { until = performance.now() + 700; setTimeout(() => read('after reveal')); requestAnimationFrame(tick); });
  });
  const lines = []; let on = false;
  p.on('console', (m) => on && m.text().startsWith('@') && lines.push(m.text().slice(2)));
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await p.goto(base + path); await p.waitForTimeout(1000); await p.evaluate((v) => scrollTo(0, v), +y); await p.waitForTimeout(900);
  for (const s of press.split('|')) {
    on = true;
    if (s === 'BACK') p.evaluate(() => history.back()).catch(() => {});
    else { const r = await p.locator(s).first().boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(+hover); await p.mouse.down(); await p.mouse.up(); }
    await p.waitForTimeout(1500);
    const t0 = parseInt(lines[0]); lines.forEach((l, i) => (i < 6 || /swap|reveal/.test(l) || i % 4 === 0 || /swap|reveal/.test(lines[i - 1] || '')) && console.log(l.replace(/^\d+/, (v) => String(+v - t0).padStart(5)))); lines.length = 0; console.log('---');
  }
  await b.close();
})();
