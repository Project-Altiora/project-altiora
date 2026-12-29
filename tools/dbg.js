const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700))); p.on('console', (m) => { if (/warn|error/.test(m.type()) && !/GPU stall|READ-usage/.test(m.text())) console.log(m.text().slice(0, 300)); });
  await p.goto('http://127.0.0.1:4820/'); await p.waitForFunction(() => window.altioraStage && altioraStage.ready && window.altioraHeader, null, { timeout: 60000 });
  await p.evaluate(() => altioraStage.go(1)); await p.waitForFunction(() => altioraStage.motion.x === 1); await p.waitForTimeout(700);
  await p.locator('.langs-bar > summary').click({ position: { x: 20, y: 20 } });
  const shots = [];
  for (let i = 0; i < 8; i++) { shots.push((await p.screenshot({ clip: { x: 980, y: 80, width: 440, height: 340 } })).toString('base64')); console.log(i, await p.evaluate(() => { const g = altioraHeader.glass, L = g.lens.look, t = g.shapes.three; return JSON.stringify([L.heavy, L.second, L.form, L.calmer, L.below, t && [t.x, t.y, t.w, t.h, t.join].map((v) => +v.toFixed(1)), t && t.el.dataset, L.thicker]); })); await p.waitForTimeout(150); }
  const s = await b.newPage({ viewport: { width: 1800, height: 720 } }); await s.setContent('<body style="margin:0;background:#333">' + shots.map((x) => `<img style="margin:3px" src="data:image/png;base64,${x}">`).join('') + '</body>'); await s.waitForTimeout(300); await s.screenshot({ path: '/tmp/claude-0/s/060437587266/scratchpad/dbg.png' }); await b.close();
})();
