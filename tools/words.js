const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  const cdp = await c.newCDPSession(p);
  await p.goto('http://127.0.0.1:4802/'); await p.waitForTimeout(2500);
  await p.screenshot({ path: 'w0.png' });
  const words = () => p.evaluate(() => [...document.querySelectorAll('.words')].map((w) => getComputedStyle(w).opacity + '/' + w.style.cssText + '/' + w.closest('.scene').className));
  console.log(await words());
  await p.evaluate(() => { addEventListener('pageswap', () => { window.at = [...document.querySelectorAll('.words')].map((w) => getComputedStyle(w).opacity); console.log('swap ' + at.join() + ' ' + document.documentElement.className); }); });
  p.on('console', (m) => console.log(m.text()));
  await cdp.send('Animation.enable'); 
  if (process.argv[2]) await cdp.send('Animation.setPlaybackRate', { playbackRate: +process.argv[2] });
  await p.click('.nav a[href$="team/"]', { noWaitAfter: true });
  await p.waitForTimeout(100);
  for (let i = 0; i < 4; i++) { await p.screenshot({ path: `w${i + 1}.png` }); }
  await b.close();
})();
