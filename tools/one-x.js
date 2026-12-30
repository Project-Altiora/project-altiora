const { open } = require('./three.js');
const [out, x, engine, ...list] = process.argv.slice(2);
(async () => {
  const b = await open(engine), pics = await Promise.all(list.map(async (item) => {
    const [size, path] = item.split('|'), [w, h] = size.split('x').map(Number), c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1), ...(w < 1000 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await c.newPage();
    p.on('pageerror', (e) => console.log('error', item, String(e).slice(0, 200)));
    await p.goto('http://127.0.0.1:4820' + path); await p.mouse.move(3, 3); await p.mouse.move(5, 5);
    await p.waitForFunction(() => window.altioraStage && (altioraStage.ready || altioraStage.signal.aborted), null, { timeout: 150000 }); await p.waitForTimeout(1500);
    await p.evaluate(async (x) => { for (let i = 0; i < 8; i++) { altioraStage.seek(x); await new Promise((r) => setTimeout(r, 50)); } }, +x); await p.waitForTimeout(1200);
    const f = `${out}.${list.indexOf(item)}.png`; await p.screenshot({ path: f }); await c.close(); return f;
  }));
  await b.close(); console.log(pics.join(' '));
})().catch((e) => { console.log('FAILED', e.message.slice(0, 400)); process.exit(1); });
