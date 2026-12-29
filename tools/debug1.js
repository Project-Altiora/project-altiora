const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), base = 'http://127.0.0.1:4802';
  for (const js of [false]) {
    const c = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, javaScriptEnabled: js, deviceScaleFactor: 2 }), p = await c.newPage();
    await p.goto(base + '/about/');
    console.log(await p.evaluate(() => { const s = document.querySelector('.menu>summary'), r = s.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return JSON.stringify({ r, e: e && e.outerHTML.slice(0, 120), w: innerWidth, h: innerHeight, vv: [visualViewport.width, visualViewport.height, visualViewport.offsetTop, visualViewport.scale], pe: getComputedStyle(s).pointerEvents, pass: document.documentElement.dataset.passage }); }));
    await p.waitForTimeout(700);
    console.log(await p.evaluate(() => { const s = document.querySelector('.menu>summary'), r = s.getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && e.outerHTML.slice(0, 120); }));
    await p.locator('.menu>summary').click({ timeout: 3000 }).then(() => console.log('clicked'), (e) => console.log(e.message.slice(0, 300)));
    await c.close();
  }
  const c = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  for (const [i, path] of ['/404.html', '/account/', '/#health'].entries()) { const p = await c.newPage(); await p.goto(base + path); await p.waitForTimeout(1500); await p.screenshot({ path: `${process.argv[2]}/top${i}.png`, clip: { x: 0, y: 0, width: 390, height: 130 } }); console.log(path, await p.evaluate(() => JSON.stringify([getComputedStyle(document.querySelector('.brand')).color, document.documentElement.dataset, document.querySelector('.brand .name').getBoundingClientRect()]))); }
  await b.close();
})();
