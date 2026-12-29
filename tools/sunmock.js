const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }), p = await c.newPage();
  const base = 'http://127.0.0.1:4802';
  const mock = async (name, path, y, word, dark) => {
    for (const kind of ['A', 'B']) {
      await p.goto(base + path); await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(700);
      await p.evaluate(([kind, word]) => {
        const bar = document.querySelector('.bar'), glass = bar.querySelector('.glass'), link = [...bar.querySelectorAll('.nav a,.brand')].find((a) => a.textContent.trim() === word), r = document.createRange();
        r.selectNodeContents(link); const b = [...r.getClientRects()].pop(), g = glass.getBoundingClientRect(), dark = document.documentElement.dataset.tone === 'dark';
        const s = document.createElement('i'); s.className = 'sunny'; s.style.cssText = kind === 'A'
          ? `position:absolute;left:${b.left + b.width / 2 - g.left - 4.5}px;top:${g.height / 2 + 10}px;width:9px;height:9px;border-radius:50%;background:radial-gradient(circle,${dark ? '#fff3cf 20%,#ffc46b 75%' : '#ffb74a 10%,#e56f1f 85%'});box-shadow:0 0 8px 2px ${dark ? '#ffb85c99' : '#ff9a3d80'};padding:0;mask:none;-webkit-mask:none`
          : `position:absolute;left:${b.left + b.width / 2 - g.left - 60}px;top:${g.height - 34}px;width:120px;height:34px;padding:0;mask:none;-webkit-mask:none;border-radius:0;background:radial-gradient(circle at 50% 100%,${dark ? '#fff6da 0 6px,#ffcf86 7px,#ffae5a70 9px,#ff9a4a33 20px,#ff9a4a00 46px' : '#ffc25c 0 4px,#ee7d25 7px,#ff9a3d70 9px,#ff9a3d38 20px,#ff9a3d00 46px'})`;
        (kind === 'A' ? bar : glass).append(s);
        const st = document.createElement('style'); st.textContent = '.nav a::after{display:none!important}.nav i{opacity:.55!important;box-shadow:none!important}'; document.head.append(st);
      }, [kind, word]);
      await p.waitForTimeout(200);
      await p.screenshot({ path: `${name}-${kind}.png`, clip: { x: 0, y: 0, width: 1440, height: 130 } });
    }
  };
  await mock('day', '/programmes/', 900, 'What we do');
  await mock('team', '/team/', 0, 'Team');
  await mock('health', '/#health', 900, 'Health');
  await mock('night', '/#opportunity', 2700, 'Opportunity');
  await mock('home', '/', 0, 'Project Altiora');
  await b.close();
})();
