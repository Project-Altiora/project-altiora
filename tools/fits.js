const { open } = require('./three.js');
const [engine = 'chromium', sizes = '667x331', langs = 'en,ar,bn,es,fr,hi,id,pt,ru,ur,zh'] = process.argv.slice(2);
(async () => {
  const b = await open(engine);
  await Promise.all(langs.split(',').map(async (lang) => {
    for (const size of sizes.split(',')) {
      const [w, h] = size.split('x').map(Number), c = await b.newContext({ viewport: { width: w, height: h }, ...(w < 1000 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await c.newPage();
      await p.route(/assets\/film\./, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
      await p.goto('http://127.0.0.1:4820/' + (lang === 'en' ? '' : lang + '/'), { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400);
      const r = await p.evaluate(() => { const dock = document.querySelector('.dock').getBoundingClientRect(), name = document.querySelector('.byline').getBoundingClientRect(); return [document.documentElement.classList.contains('film'), ...[...document.querySelectorAll('.words')].map((el) => { const parts = [...el.children].map((k) => k.getBoundingClientRect()), top = parts[0].top, end = parts[parts.length - 1].bottom, right = Math.max(...parts.map((q) => q.right)), left = Math.min(...parts.map((q) => q.left)); return [el.style.getPropertyValue('--s'), Math.round(top), Math.round(end), end > innerHeight - 8 ? 'LOW' : '', top < name.bottom ? 'HEAD' : '', dock.height && end > dock.top && right > dock.left && left < dock.right ? 'DOCK' : ''].filter((x) => x !== '').join(' '); })]; });
      console.log(engine.padEnd(9), size.padEnd(9), lang, r[0] ? 'film ' : 'STILL', r.slice(1).join(' | ')); await c.close();
    }
  }));
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 400)); process.exit(1); });
