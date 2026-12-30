const { open } = require('./three.js');
const [out, size = '390x844', x = '3', engine = 'chromium'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, ...(w < 1000 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) })).newPage();
  await p.goto(process.env.URL_ || 'http://127.0.0.1:4820/'); await p.waitForFunction(() => window.altioraStage && altioraStage.motion, null, { timeout: 30000 });
  await p.mouse.move(5, 5); await p.mouse.move(9, 9); await p.evaluate((x) => altioraStage.go(+x), x); await p.waitForFunction(() => altioraStage.ready && altioraStage.motion.x === altioraStage.motion.to, null, { timeout: 90000 }); await p.waitForTimeout(2500);
  await p.click(w > 1020 && h > 500 ? '.bar .menu > summary' : '.dock .menu > summary'); await p.waitForTimeout(1800); await p.screenshot({ path: out }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 400)); process.exit(1); });
