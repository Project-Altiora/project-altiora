const { open } = require('./three.js');
const [name, size = '1440x900', out = ''] = process.argv.slice(2), xs = (process.env.X || '0,.15,.3,.45,.6,.75,.9,1,1.1,1.2,1.3,1.4,1.5,1.6,1.7,1.8,1.9,2,2.15,2.3,2.45,2.6,2.75,2.9,3').split(',').map(Number), D = +(process.env.DSF || 1);
(async () => {
  const b = await open('chromium'), [w, h] = size.split('x').map(Number), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D })).newPage();
  await p.goto(`http://127.0.0.1:4900/designs/${name}/`);
  await p.waitForFunction(() => window.__ready === true && !!window.__seek, null, { timeout: 90000 });
  const fs = require('fs'), dir = process.env.DIR || '/tmp/claude-0/s/060437587266/scratchpad/pattern';
  fs.mkdirSync(dir, { recursive: true });
  for (const x of xs) {
    await p.evaluate((x) => window.__seek(x, 0, 60), x);
    await p.waitForTimeout(60);
    await p.screenshot({ path: `${dir}/${name}-${w}-${x}.png` });
  }
  await b.close();
})();
