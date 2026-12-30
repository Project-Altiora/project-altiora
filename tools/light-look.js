const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), base = require('fs').readFileSync('/tmp/claude-0/s/060437587266/scratchpad/runs/weigh-url.txt', 'utf8').trim(), shots = [];
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const at of process.argv.slice(3)) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, extraHTTPHeaders: { 'Save-Data': 'on' } }), p = await c.newPage();
    await p.goto(base + at); await p.mouse.move(200, 300); await p.waitForTimeout(1500);
    shots.push([w, h, (await p.screenshot()).toString('base64')]); await c.close();
  }
  const p = await b.newPage({ viewport: { width: 2400, height: 1000 } });
  await p.setContent('<body style="margin:0;background:#444;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([w, h, d]) => `<img style="height:${w < 500 ? 640 : 480}px" src="data:image/png;base64,${d}">`).join(''));
  await p.waitForTimeout(500); await p.screenshot({ path: process.argv[2], type: 'jpeg', quality: 85, fullPage: true });
  await b.close();
})();
