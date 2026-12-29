const { open } = require('./three.js');
const [url, out, size = '1440x900', dsf = '1', engine = 'chromium', full = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => { const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +dsf, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }) })).newPage();
  p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 600))); p.on('console', (m) => { if (m.type() === 'error') console.log('LOG', m.text().slice(0, 400)); });
  await p.goto(url); await p.waitForTimeout(+(process.env.WAIT || 600)); if (process.env.DO) console.log(await p.evaluate(process.env.DO)); if (process.env.WAIT2) await p.waitForTimeout(+process.env.WAIT2);
  await p.screenshot({ path: out, fullPage: !!full, type: 'jpeg', quality: 88 }); await b.close(); })().catch((e) => { console.log('FAILED', String(e).slice(0, 600)); process.exit(1); });
