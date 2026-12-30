const { open } = require('./three.js');
const [engine, size, path = '/'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, ...(w < 1000 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) })).newPage();
  p.on('pageerror', (e) => console.log('error', String(e).slice(0, 300))); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text().slice(0, 200)));
  await p.goto('http://127.0.0.1:4820' + path); await p.mouse.move(100, 100); await p.mouse.move(120, 120);
  for (let i = 0; i < 12; i++) { await p.waitForTimeout(1000); const s = await p.evaluate(() => ({ cls: document.documentElement.className, ended: window.altioraStage && altioraStage.signal.aborted, ready: window.altioraStage && altioraStage.ready })); if (s.ready || s.ended || i === 11) { console.log(engine, size, path, JSON.stringify(s)); break; } }
  console.log(JSON.stringify(await p.evaluate(() => { const film = document.documentElement.classList.contains('film'); return [innerWidth, innerHeight, film, ...[...document.querySelectorAll('.words')].map((el) => { const parts = [...el.children], a = parts[0].getBoundingClientRect(), z = parts[parts.length - 1].getBoundingClientRect(); return [el.style.getPropertyValue('--s'), Math.round(z.bottom - a.top), Math.round(a.top), Math.round(z.bottom), el.clientWidth, el.scrollWidth]; })]; })));
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 400)); process.exit(1); });
