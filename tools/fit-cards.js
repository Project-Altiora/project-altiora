const { open } = require('./three.js');
(async () => {
  const b = await open(process.argv[2] || 'chromium');
  for (const w of [320, 340, 360, 375, 390, 430, 600, 768, 1024, 1280, 1440, 1920]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 800 }, reducedMotion: 'reduce' })).newPage();
    await p.goto('http://127.0.0.1:4820/'); await p.waitForTimeout(300); await p.evaluate(() => document.fonts.ready);
    console.log(w, await p.evaluate(() => [...document.querySelectorAll('.print')].map((c) => { const h = c.querySelector('h3'), r = document.createRange(); r.selectNodeContents(h); const box = h.getBoundingClientRect(), t = [...r.getClientRects()].reduce((m, q) => Math.max(m, q.width), 0); return `${Math.round(t)}/${Math.round(box.width)} ${getComputedStyle(h).fontSize} ${Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight))}z`; }).join(' | ')));
    await p.context().close();
  }
  await b.close();
})();
