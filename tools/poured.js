const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ channel: 'chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 700, isMobile: w < 700 }), p = await c.newPage();
    await c.addInitScript(() => addEventListener('pagereveal', (e) => console.log('@', location.pathname, 'poured', document.documentElement.classList.contains('poured'), document.readyState, 'vt', !!e.viewTransition, 'foot', !!document.querySelector('footer'))));
    p.on('console', (m) => m.text().startsWith('@') && console.log(w, m.text()));
    await p.goto(process.argv[2]); await p.waitForTimeout(1500);
    for (const s of ['programmes/', 'team/', 'start/', 'opportunities/', 'about/', '', 'help/', 'programmes/global-health-literacy/']) {
      await p.evaluate((u) => { const a = document.createElement('a'); a.href = u; a.textContent = 'x'; a.id = 'go'; a.style.cssText = 'position:fixed;left:200px;top:300px;z-index:99;padding:20px;background:#fff'; document.body.append(a); }, process.argv[2] + s);
      if (w > 700) await p.mouse.move(190 + Math.random() * 40, 330); await p.waitForTimeout(500);
      await p.mouse.click(225, 330); await p.waitForTimeout(1300);
    }
    await c.close();
  }
  await b.close();
})();
