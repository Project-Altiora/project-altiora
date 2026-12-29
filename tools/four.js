const { open } = require('./three.js'), out = process.argv[2];
const list = [['burin-show', 'The engraving'], ['letterform', 'The right place to stand'], ['onetake', 'One take'], ['paperweight', 'The paperweight']];
(async () => {
  const b = await open('chromium');
  for (const [w, h, d, cell, label] of [[390, 844, 2, 390, 'phone'], [1440, 900, 1, 720, 'computer']]) {
    const rows = [];
    for (const [name, title] of list) {
      const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: d })).newPage(), shots = [];
      await p.goto(`http://127.0.0.1:4900/designs/${name}/`);
      await p.waitForFunction(() => window.__ready === true && !!window.__seek, null, { timeout: 90000 });
      for (const x of [0, 1, 2, 3]) {
        await p.evaluate((x) => window.__seek(x, 0, 60), x);
        await p.waitForTimeout(150);
        shots.push((await p.screenshot({ type: 'jpeg', quality: 90 })).toString('base64'));
      }
      await p.context().close();
      rows.push([title, shots]);
    }
    const p = await (await b.newContext({ viewport: { width: 4 * cell + 5 * 20, height: 400 }, deviceScaleFactor: label === 'phone' ? 1.25 : 1 })).newPage();
    await p.setContent(`<body style="margin:0;padding:20px;background:#0b0a2a;color:#f6ecdc;font:600 24px Arial"><div style="display:grid;gap:12px 20px;grid-template-columns:repeat(4,${cell}px)">${['Opening', 'Health', 'Knowledge', 'Opportunity'].map((t) => `<div style="font-size:18px;opacity:.8">${t}</div>`).join('')}${rows.map(([t, s]) => `<div style="grid-column:1/-1;padding-top:14px">${t}</div>` + s.map((i) => `<img style="width:100%;border-radius:10px" src="data:image/jpeg;base64,${i}">`).join('')).join('')}</div>`);
    await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await p.screenshot({ path: `${out}/four-directions-${label}.jpg`, fullPage: true, type: 'jpeg', quality: 86 });
    await p.context().close();
  }
  await b.close();
})();
