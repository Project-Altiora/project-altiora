const { open } = require('./three.js');
const [path, x, y, sy = '0', size = '1440x900', base = 'http://127.0.0.1:4806'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  await p.goto(base + path); await p.waitForTimeout(1500); await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +sy); await p.waitForTimeout(300);
  console.log(await p.evaluate(([x, y]) => document.elementsFromPoint(x, y).map((e) => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return `${e.tagName}.${e.className} [${[b.x, b.y, b.width, b.height].map(Math.round)}] bg ${s.backgroundColor} ${s.backgroundImage.slice(0, 80)} pos ${s.position}`; }).join('\n'), [+x, +y]));
  await b.close();
})();
