const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(700, 500); await p.mouse.move(705, 505);
  await p.waitForFunction(() => document.getElementById("cards").tide); await p.evaluate(() => scrollTo({ top: 700, behavior: 'instant' })); await p.waitForTimeout(500);
  console.log(await p.evaluate(() => { document.querySelector('input[value=scholarship]').click(); const d = document.querySelector('.deep'), g = d.firstElementChild, s = (e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return [e.className, c.position, c.left, c.right, c.width, c.display, r.left, r.top, r.width, r.height].join(' '); }; return [s(d.parentNode), s(d), s(g), s(g.firstElementChild), s(g.querySelector('h3')), g.outerHTML.slice(0, 400)].join('\n'); }));
  await b.close();
})();
