const three = require('./three.js'), fs = require('fs');
const [engine = 'chromium', size = '390x844', path = '/ar/', out = '/tmp/claude-0/s/060437587266/scratchpad/five/s/stages.png'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), base = process.env.BASE || 'http://127.0.0.1:4820';
(async () => {
  const browser = await three.open(engine), page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...(engine !== 'firefox' && width < 700 ? { hasTouch: true, isMobile: true } : {}) })).newPage();
  await page.goto(base + path, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.altioraStage);
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => altioraStage.ready, null, { timeout: 60000 });
  const shots = [];
  for (const to of [0, 1, 2, 3, 2, 1, 0]) {
    if (process.env.GO) { await page.evaluate((to) => altioraStage.go(to), to); await page.waitForFunction((to) => altioraStage.motion.x === to && altioraStage.motion.v === 0, to, { timeout: 60000 }); await page.waitForTimeout(2600); }
    else { await page.evaluate(async (x) => { for (let i = 0; i < 8; i++) { altioraStage.seek(x); await new Promise((ok) => setTimeout(ok, 50)); } }, to); await page.waitForTimeout(900); }
    const s = (await page.screenshot({ clip: width < 700 ? { x: 0, y: height - 150, width, height: 150 } : { x: 0, y: 0, width, height: 110 } })).toString('base64');
    shots.push([to, s, await page.evaluate(() => [...document.querySelectorAll('[data-night]')].map((e) => e.className).join())]);
  }
  await page.setViewportSize({ width: width + 260, height: 160 * shots.length }); await page.setContent('<body style="margin:0;font:14px sans-serif">' + shots.map(([to, s, n]) => `<div style="display:flex;height:158px"><img src="data:image/png;base64,${s}"><p>stage ${to}<br>${n}</p></div>`).join(''));
  await page.waitForTimeout(300); await page.screenshot({ path: out }); console.log(shots.map((s) => s[0] + ':' + s[2]).join(' | '));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
