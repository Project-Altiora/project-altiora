const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
  const cdp = await p.context().newCDPSession(p);
  await p.goto('http://127.0.0.1:4900/designs/burin-2/');
  await p.waitForFunction(() => window.__ready === true && !!window.__seek, null, { timeout: 90000 });
  await p.waitForTimeout(2500);
  console.log(await p.evaluate(() => [fields.person.at(656, seam(656)), fields.mountain.at(548, ridgeline(548)), seam(656), ridgeline(548)]));
  for (const rate of [1, 4]) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });
    console.log('slowed', rate, await p.evaluate(() => {
      const time = (n, f) => { const t = performance.now(); for (let i = 0; i < n; i++) f(); return +((performance.now() - t) / n).toFixed(1); };
      const data = new Float32Array(240 * 240).map((_, i) => Math.sin(i));
      const out = {};
      for (const k of [.6, .975, 1.6, 2.4]) out['billow ' + k] = time(3, () => { const c = billow(k); c.getContext('2d').getImageData(0, 0, 1, 1); });
      out.blur = time(3, () => blur(blur(data, 240, 240, 1, 240), 240, 240, 240, 1));
      out.speck = time(3, speck);
      out.hush = time(3, () => hush(innerWidth, innerHeight));
      out.layout = time(3, () => layout(innerWidth, innerHeight));
      out.measure = time(3, () => measure(innerWidth, innerHeight, '', 1));
      book.key = '';
      return out;
    }));
  }
  await b.close();
})();
