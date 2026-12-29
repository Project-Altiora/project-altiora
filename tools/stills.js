const { open } = require('./three.js');
(async () => {
  const b = await open('chromium');
  for (const [name, file, x, tx] of [['burin-show', 'engraving', 0, .5], ['letterform', 'letters', 0, 0], ['onetake', 'one-take', 0, 2], ['paperweight', 'paperweight', 0, 3]]) for (const [w, h, d, k, at] of [[1440, 900, 1, 'wide', x], [390, 844, 2, 'tall', x], [390, 844, 2, 'best', tx]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d })).newPage();
    await p.goto(`http://127.0.0.1:4900/designs/${name}/`);
    await p.waitForFunction(() => window.__ready === true && !!window.__seek, null, { timeout: 90000 });
    await p.evaluate((x) => window.__seek(x, 0, 60), at);
    await p.waitForTimeout(120);
    await p.screenshot({ path: `${process.argv[2]}/${file}-${k}.jpg`, type: 'jpeg', quality: 82 });
    await p.context().close();
  }
  await b.close();
})();
