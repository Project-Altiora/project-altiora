const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage();
  await p.addInitScript(() => { window.seen = []; for (const t of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'focusin', 'scroll', 'popstate']) addEventListener(t, (e) => seen.push([t, e.pointerType, e.clientX, e.clientY, e.movementX, e.isTrusted, Math.round(performance.now())]), true); });
  await p.goto('http://127.0.0.1:4820/'); await p.waitForTimeout(6000); console.log(JSON.stringify(await p.evaluate(() => [seen, document.documentElement.className]))); await b.close();
})();
