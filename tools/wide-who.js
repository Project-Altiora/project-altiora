const { open } = require('./three.js');
const [engine, ...list] = process.argv.slice(2);
(async () => {
  const b = await open(engine);
  for (const item of list) {
    const [size, path] = item.split('|'), [w, h] = size.split('x').map(Number), c = await b.newContext({ viewport: { width: w, height: h }, ...(w < 1000 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await c.newPage();
    await p.goto('http://127.0.0.1:4820' + path); await p.waitForTimeout(2500);
    console.log(item, JSON.stringify(await p.evaluate(() => { const d = document.querySelector('.dock').getBoundingClientRect(), W = document.documentElement.clientWidth, out = []; for (const el of document.body.querySelectorAll('*')) { const r = el.getBoundingClientRect(); if (r.width && r.right > W + 1 && !el.closest('.dock,.cover,svg') && getComputedStyle(el).position !== 'fixed') out.push(el.tagName + '.' + (el.className.baseVal ?? el.className) + ' ' + Math.round(r.right)); } return { inner: [innerWidth, innerHeight], client: W, scroll: document.documentElement.scrollWidth, dock: [d.left, d.top, d.width, d.height].map(Math.round), out: out.slice(0, 8) }; }))); await c.close();
  }
  await b.close();
})();
