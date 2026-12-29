const { open } = require('../tools/three.js'), mount = require('./mount.js');
(async () => {
  const b = await open('chromium'), c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, bypassCSP: true }), p = await c.newPage();
  p.on('framenavigated', (f) => console.log('NAV', f.url()));
  await mount(p, 'http://127.0.0.1:4803', '/about/', {});
  await p.waitForTimeout(500);
  await p.locator('.menu > summary').click({ position: { x: 20, y: 20 } });
  await p.waitForTimeout(900);
  console.log(await p.evaluate(() => { const e = document.elementFromPoint(165, 130); return [e.outerHTML.slice(0, 200), e.closest('a') && e.closest('a').outerHTML.slice(0, 200), document.querySelector('.menu-box').getBoundingClientRect().top, innerWidth, innerHeight]; }));
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  await p.keyboard.press('Enter'); await p.waitForTimeout(900);
  console.log(await p.evaluate(() => [document.querySelector('.menu').open, document.activeElement.outerHTML.slice(0, 100)]));
  await p.mouse.click(165, 130); await p.waitForTimeout(500);
  await p.screenshot({ path: 'dbg.png' });
  await b.close();
})();
