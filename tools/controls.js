const { open } = require('./three.js'), fs = require('fs');
const [out, path = '/opportunities/', sel = '.filters', base = 'http://127.0.0.1:4806', size = '1440x900', press = '1'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const shots = [];
  for (const e of ['chromium', 'webkit', 'firefox']) {
    const b = await open(e), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage();
    await p.goto(base + path); await p.waitForTimeout(700);
    if (press === '1') await p.evaluate(() => { const a = document.querySelectorAll('.check input'); for (const i of [1, 4, 6, 9]) if (a[i]) a[i].click(); });
    await p.waitForTimeout(900);
    const el = await p.$(sel); shots.push((await el.screenshot()).toString('base64')); await b.close();
  }
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 })).newPage();
  await p.setContent(`<body style="margin:0;background:#445;display:flex;gap:14px;align-items:flex-start">${shots.map((s) => `<img style="width:calc(33% - 10px)" src="data:image/png;base64,${s}">`).join('')}</body>`);
  await p.waitForTimeout(400); await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await b.close();
})();
