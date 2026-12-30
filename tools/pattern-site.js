const { open } = require('./three.js');
const [name = 'site', size = '1440x900'] = process.argv.slice(2), dawn = process.env.DAWN, xs = (process.env.X || (dawn ? '0.1,.2,.3,.4,.5,.6,.7,.8,.9,1' : '0,.08,.15,.22,.3,.45,.6,.75,.85,.92,1,1.08,1.15,1.25,1.35,1.5,1.65,1.75,1.85,1.92,2,2.08,2.15,2.3,2.45,2.6,2.75,2.9,3,3.08,3.15,3.2,3.25,3.3,3.35,3.4,3.5,3.6,3.8,4')).split(',').map(Number), D = +(process.env.DSF || 1);
(async () => {
  const b = await open('chromium'), [w, h] = size.split('x').map(Number), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, isMobile: w < 900, hasTouch: w < 900 })).newPage();
  await p.goto(process.env.URL_ || 'http://127.0.0.1:4820/');
  if (dawn) {
    await p.waitForFunction(() => window.altioraStage, null, { timeout: 90000 });
    await p.evaluate(() => { altioraStage.seek(0, 0, 0.01); });
    await p.waitForFunction(() => document.querySelector('.drawn'), null, { timeout: 90000 });
  } else await p.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  if (!dawn) await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 90000 });
  if (process.env.NOTEXT) await p.addStyleTag({ content: '.words,.pale,.bar,.dock,.byline{visibility:hidden!important}.words *,.pale *{visibility:hidden!important}.page :is(p,h2,h3,a,span,li){color:transparent!important}' });
  await p.waitForTimeout(900);
  const fs = require('fs'), dir = process.env.DIR || '/tmp/claude-0/s/060437587266/scratchpad/pattern';
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.startsWith(`${name}-${w}-`)) fs.unlinkSync(dir + '/' + f);
  for (const x of xs) {
    await p.evaluate(async ([x, dawn]) => { for (let i = 0; i < 6; i++) { if (dawn) altioraStage.seek(0, 0, .12 + 1.2 * x); else altioraStage.seek(x); await new Promise((r) => setTimeout(r, 40)); } }, [x, dawn]);
    await p.waitForTimeout(60);
    await p.screenshot({ path: `${dir}/${name}-${w}-${x}.png` });
  }
  await b.close();
})();
