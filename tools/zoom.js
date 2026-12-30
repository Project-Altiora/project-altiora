const { open } = require('./three.js');
const [out, size, x, clip, engine = 'chromium', dsf = '1', url = 'http://127.0.0.1:4820/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), [cx, cy, cw, ch] = clip.split(',').map(Number);
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +dsf, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }) }), p = await ctx.newPage();
  await p.goto(url); await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 90000 }); await p.waitForTimeout(900);
  await p.evaluate(async (x) => { for (let i = 0; i < 14; i++) { altioraStage.seek(x); await new Promise((r) => setTimeout(r, 40)); } altioraStage.seek(x); }, +x);
  await p.waitForTimeout(200);
  if (engine === 'webkit') { await p.evaluate((x) => altioraStage.seek(x), +x); await p.waitForTimeout(90); }
  await p.screenshot({ path: out, clip: { x: cx, y: cy, width: cw, height: ch } });
  await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
