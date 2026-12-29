const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  p.on('console', (m) => !/GL Driver/.test(m.text()) && console.log(m.text()));
  await p.goto('http://127.0.0.1:4802/'); await p.waitForTimeout(2500);
  await p.evaluate(() => { const t0 = performance.now(); const say = (n) => console.log(n, Math.round(performance.now() - t0), [...document.querySelectorAll('.words')].map((w) => getComputedStyle(w).opacity + ' ' + w.style.opacity).join(' | '), document.getAnimations().map((a) => (a.effect.pseudoElement || a.effect.target.className) + ':' + (a.animationName || a.transitionProperty)).slice(0, 12).join()); addEventListener('click', () => say('click')); addEventListener('pageswap', () => { say('swap'); }); const f = () => { say('frame'); requestAnimationFrame(f); }; addEventListener('click', f); });
  if (process.argv[2]) { const cdp = await c.newCDPSession(p); await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: +process.argv[2] }); }
  await p.click('.nav a[href$="team/"]', { noWaitAfter: true });
  await p.waitForTimeout(1500);
  await b.close();
})();
