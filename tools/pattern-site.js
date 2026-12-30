const { open } = require('./three.js');
const [name = 'site', size = '1440x900'] = process.argv.slice(2), xs = (process.env.X || '0,.15,.3,.45,.6,.75,.9,1,1.1,1.2,1.3,1.4,1.5,1.6,1.7,1.8,1.9,2,2.15,2.3,2.45,2.6,2.75,2.9,3,3.1,3.2,3.3,3.4,3.5,3.6,3.8,4').split(',').map(Number), D = +(process.env.DSF || 1);
(async () => {
  const b = await open('chromium'), [w, h] = size.split('x').map(Number), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, isMobile: w < 700, hasTouch: w < 700 })).newPage();
  await p.goto(process.env.URL_ || 'http://127.0.0.1:4820/');
  await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 90000 });
  await p.waitForTimeout(900);
  const fs = require('fs'), dir = process.env.DIR || '/tmp/claude-0/s/060437587266/scratchpad/pattern';
  fs.mkdirSync(dir, { recursive: true });
  for (const x of xs) {
    await p.evaluate(async (x) => { for (let i = 0; i < 8; i++) { altioraStage.seek(x); await new Promise((r) => setTimeout(r, 40)); } }, x);
    await p.waitForTimeout(60);
    await p.screenshot({ path: `${dir}/${name}-${w}-${x}.png` });
  }
  await b.close();
})();
