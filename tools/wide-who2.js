const { open } = require('./three.js');
const [engine, ...list] = process.argv.slice(2);
(async () => {
  const b = await open(engine);
  for (const item of list) {
    const [size, path] = item.split('|'), [w, h] = size.split('x').map(Number), c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage();
    await p.goto((process.env.BASE || 'http://127.0.0.1:4820') + path); await p.waitForTimeout(1500);
    console.log(item, JSON.stringify(await p.evaluate(() => { const W = document.documentElement.clientWidth, out = []; for (const el of document.body.querySelectorAll('*')) { if (el.closest('.dock,.cover,svg,.bar') || getComputedStyle(el).position === 'fixed') continue; const r = el.getBoundingClientRect(), line = document.createRange(); line.selectNodeContents(el); const t = line.getBoundingClientRect(); if (r.width && (r.right > W + 1 || r.left < -1 || t.right > W + 1 || t.left < -1)) out.push([el.tagName + '.' + (el.className.baseVal ?? el.className), Math.round(r.left), Math.round(r.right), Math.round(t.right), el.children.length ? '' : el.textContent.trim().slice(0, 60)].join(' ')); } return { client: W, scroll: document.documentElement.scrollWidth, out: out.slice(0, 14) }; }))); await c.close();
  }
  await b.close();
})();
