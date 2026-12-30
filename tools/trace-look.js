const { open } = require('./three.js');
(async () => {
  const b = await open(process.argv[3] || 'chromium'), p = await b.newPage({ viewport: { width: 1660, height: 1120 }, deviceScaleFactor: 1 });
  await p.goto('http://127.0.0.1:4910/kit/lid.html').catch(() => {});
  await p.setContent('<base href="http://127.0.0.1:4910/trace/"><body style="margin:0;background:#223;display:grid;grid-template-columns:repeat(4,410px);gap:5px">' + ['person', 'wave', 'mountain', 'earth'].flatMap((n) => [`<div style="height:540px;overflow:hidden"><img src="${n}.svg" style="width:410px"></div>`]).join('') + ['person', 'wave', 'mountain', 'earth'].map((n) => `<div style="height:560px;overflow:hidden;position:relative"><img src="${n}.svg" style="width:1400px;position:absolute;left:-460px;top:-900px"></div>`).join('') + '</body>');
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await p.waitForTimeout(300);
  await p.screenshot({ path: process.argv[2] }); await b.close();
})().catch((e) => console.log(String(e).slice(0, 500)));
