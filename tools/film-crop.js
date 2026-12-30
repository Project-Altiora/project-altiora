const { open } = require('./three.js');
const [out, list] = process.argv.slice(2);
(async () => {
  const b = await open('chromium'), shots = [];
  for (const item of list.split(';')) {
    const [size, xs] = item.split('@'), [w, h] = size.split('x').map(Number), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5 })).newPage();
    await p.goto('http://127.0.0.1:4820/', { referer: 'http://127.0.0.1:4820/' }); await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 60000 });
    await p.addStyleTag({ content: '.bar{display:none!important}.words{visibility:hidden}' });
    for (const x of xs.split(',')) { await p.evaluate(async (x) => { altioraStage.state.talk = [1, 0, 0, 0]; for (let i = 0; i < 8; i++) { altioraStage.seek(x); await new Promise((r) => setTimeout(r, 40)); } }, +x); await p.waitForTimeout(80); shots.push([size + ' x=' + x, (await p.screenshot()).toString('base64'), w / h]); }
    await p.close();
  }
  const s = await b.newPage({ viewport: { width: 1900, height: 200 } });
  await s.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, d, a]) => `<div><p style="margin:0">${t}</p><img style="height:440px;width:${440 * a}px;display:block" src="data:image/png;base64,${d}"></div>`).join(''));
  await s.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await s.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 }); await b.close();
})();
