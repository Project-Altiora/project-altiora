const { open } = require('./three.js');
(async () => {
  const b = await open('chromium');
  for (const [w, h] of [[1440, 900], [1440, 789], [1366, 641], [1024, 768]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    await p.goto('http://127.0.0.1:4806/opportunities/'); await p.waitForTimeout(600);
    console.log(w, h, await p.evaluate(() => { const f = document.querySelector('.filters'), r = f.getBoundingClientRect(); return JSON.stringify({ height: Math.round(r.height), top: Math.round(r.top), pos: getComputedStyle(f).position, stick: getComputedStyle(f).top }); }));
    await p.context().close();
  }
  await b.close();
})();
