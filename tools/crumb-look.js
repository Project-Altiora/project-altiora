const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), base = require('fs').readFileSync('/tmp/claude-0/s/060437587266/scratchpad/runs/weigh-url.txt', 'utf8').trim();
  for (const light of [0, 1]) for (const w of [390, 320, 1440]) {
    const c = await b.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 2, ...(light ? { extraHTTPHeaders: { 'Save-Data': 'on' } } : {}) }), p = await c.newPage();
    await p.goto(base + '/programmes/global-health-literacy/'); await p.waitForTimeout(500);
    console.log(light ? 'light' : 'full', w, JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.crumb a, .prog-hero a')].map((a) => { const r = a.getBoundingClientRect(); return [a.textContent.trim().slice(0, 18), Math.round(r.x), +r.y.toFixed(1), Math.round(r.width), +r.height.toFixed(1)]; }))));
    if (w === 390) await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/runs/crumb-${light}.png` });
    await c.close();
  }
  await b.close();
})();
