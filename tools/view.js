const { open } = require('./three.js');
const [out, size = '1440x900', scroll = '0', engine = 'chromium', path = '/team/', dsf = '1'] = process.argv.slice(2), base = process.env.BASE || 'http://127.0.0.1:4807', [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +dsf, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }), ...(process.env.CALM ? { reducedMotion: 'reduce' } : {}) }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('ERR', String(e.stack || e).slice(0, 700)));
  await p.goto(base + path); await p.waitForTimeout(700);
  await p.mouse.move(4, 4);
  await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), scroll);
  await p.waitForTimeout(+(process.env.WAIT || 1800));
  if (process.env.DO) { await p.evaluate(process.env.DO); await p.waitForTimeout(+(process.env.REST || 1400)); }
  await p.screenshot({ path: out, ...(process.env.CLIP ? { clip: (([x, y, width, height]) => ({ x, y, width, height }))(process.env.CLIP.split(',').map(Number)) } : {}) });
  await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
