const { open } = require('./three.js');
const [out, size = '1440x900', engine = 'chromium', langs = 'ar/,ur/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), shots = [];
  for (const l of langs.split(',')) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', ...(w < 700 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) })).newPage();
    await p.goto('http://127.0.0.1:4820/' + l); await p.waitForTimeout(800);
    for (const y of ['.hero', '#health', '#knowledge', '#opportunity']) {
      await p.evaluate((y) => scrollTo({ top: document.querySelector(y).getBoundingClientRect().top + scrollY, behavior: 'instant' }), y);
      await p.waitForFunction((y) => { const i = document.querySelector(y + ' .still img'); return i.complete && i.naturalWidth; }, y); await p.waitForTimeout(700);
      shots.push(await p.screenshot({ type: 'jpeg', quality: 90 }));
    }
    await p.context().close();
  }
  const k = w < 700 ? .5 : .33, q = await b.newPage({ viewport: { width: Math.round(4 * (w * k + 6)), height: Math.round(shots.length / 4 * (h * k + 6)) } });
  await q.setContent('<body style="margin:0;background:#444;display:grid;grid-template-columns:repeat(4,auto);gap:6px">' + shots.map((s) => `<img style="width:${w * k}px;height:${h * k}px" src="data:image/jpeg;base64,${s.toString('base64')}">`).join('')); await q.waitForTimeout(500);
  await q.screenshot({ path: out, type: 'jpeg', quality: 90 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 500)); process.exit(1); });
