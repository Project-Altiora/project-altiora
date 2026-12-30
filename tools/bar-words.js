const { open } = require('./three.js');
const [out, engine = 'chromium', path = '/opportunities/cern-beamline-for-schools-2027/', ys = '0,40,80,120,160,200,260,320,420,520', size = '390x664'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...(w < 700 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) })).newPage();
  await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + path); await p.mouse.move(200, 400); await p.mouse.move(209, 406);
  await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide); await p.waitForTimeout(700);
  const shots = [];
  for (const y of ys.split(',')) {
    await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), y); await p.waitForTimeout(900);
    shots.push([y, (await p.screenshot({ clip: { x: 0, y: h - 110, width: w, height: 110 } })).toString('base64')]);
  }
  const q = await (await b.newContext({ viewport: { width: 2 * w + 18, height: 100 }, deviceScaleFactor: 1.6 })).newPage();
  await q.setContent(`<body style="margin:6px;background:#333;display:grid;grid-template-columns:1fr 1fr;gap:6px;color:#fff;font:12px sans-serif">${shots.map(([y, d]) => `<div>${y}<br><img style="width:${w}px;display:block" src="data:image/png;base64,${d}"></div>`).join('')}`);
  await q.waitForTimeout(200); await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 92 }); await b.close();
})();
