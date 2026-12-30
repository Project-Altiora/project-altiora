const { open } = require('./three.js');
const [out, size = '1440x900', engine = 'chromium', lang = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })).newPage(), shots = [];
  await p.goto('http://127.0.0.1:4820/' + lang); await p.mouse.move(400, 500); await p.mouse.move(420, 500); await p.waitForTimeout(1500);
  for (const y of ['health', 'knowledge', 'opportunity', 'letter', 'after']) {
    await p.evaluate((y) => { const s = y === 'after' ? document.querySelector('.cards') : document.querySelector(y === 'letter' ? '.letter' : '#' + y); scrollTo({ top: s.getBoundingClientRect().top + scrollY - 60, behavior: 'instant' }); }, y);
    await p.waitForTimeout(1300); shots.push(await p.screenshot({ clip: { x: 0, y: 0, width: w, height: Math.min(h, 330) } }));
    console.log(y, await p.evaluate(() => [scrollY, getComputedStyle(document.querySelector('.byline')).visibility, document.querySelector('.nav .here')?.textContent]));
  }
  const q = await b.newPage({ viewport: { width: w, height: 336 * 5 } });
  await q.setContent('<body style="margin:0;background:#444">' + shots.map((s) => `<img style="display:block;margin-bottom:6px" src="data:image/png;base64,${s.toString('base64')}">`).join('')); await q.waitForTimeout(300);
  await q.screenshot({ path: out, type: 'jpeg', quality: 88 }); await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 500)); process.exit(1); });
