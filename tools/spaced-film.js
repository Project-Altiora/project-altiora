const { open } = require('./three.js');
(async () => {
  const [w, h] = (process.argv[2] || '1440x900').split('x').map(Number);
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage();
  await p.goto(process.argv[4] || 'http://127.0.0.1:4820/');
  await p.waitForFunction(() => window.altioraStage && altioraStage.ready && document.documentElement.dataset.at === 'hero', null, { timeout: 45000 });
  await p.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' });
  await p.waitForTimeout(900);
  console.log(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.scene.hero .words, .scene.hero .words > *, .sectors a')].map((e) => { const r = e.getBoundingClientRect(); return [e.className || e.tagName, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)].join(' '); }).concat([innerHeight, document.documentElement.className]))));
  await p.screenshot({ path: process.argv[3] });
  await b.close();
})();
