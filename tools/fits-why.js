const { open } = require('./three.js');
const [size, langs, s = '0.6'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open('chromium');
  for (const lang of langs.split(',')) {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true }), p = await c.newPage();
    await p.route(/assets\/film\./, (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
    await p.goto('http://127.0.0.1:4820/' + (lang === 'en' ? '' : lang + '/')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    console.log(lang, size, JSON.stringify(await p.evaluate((s) => { document.documentElement.classList.add('film'); return [...document.querySelectorAll('.words')].map((el) => { el.style.setProperty('--s', s); const parts = [...el.children]; return parts.map((k) => { const q = k.getBoundingClientRect(), f = getComputedStyle(k.querySelector('span:last-of-type') || k); return [k.tagName + (k.className ? '.' + k.className : ''), Math.round(q.height), Math.round(q.top), f.fontSize, k.innerText.replace(/\n/g, ' / ').slice(0, 120)].join(' '); }); }); }, s), null, 1)); await c.close();
  }
  await b.close();
})();
