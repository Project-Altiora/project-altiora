const { open } = require('./three.js');
const fs = require('fs'), dir = '/home/user/project-altiora/src/media/home/film/';
(async () => {
  const b = await open('chromium'), p = await b.newPage({ viewport: { width: 1840, height: 700 }, deviceScaleFactor: 1 });
  const paper = { person: '#ffd9c6', wave: '#ffc49c', mountain: '#cfd9fb', earth: '#0b0a2a', three: '#fff', stamp: '#0b0a2a' };
  await p.setContent('<body style="margin:8px;background:#667;display:flex;gap:8px;align-items:flex-start">' + ['person', 'wave', 'mountain', 'earth', 'stamp'].map((n) => `<img style="width:${n === 'stamp' ? 200 : 390}px;background:${paper[n]}" src="data:image/svg+xml;base64,${fs.readFileSync(dir + 'print-' + n + '.svg').toString('base64')}">`).join('') + '</body>');
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await p.screenshot({ path: process.argv[2], fullPage: true }); await b.close();
})();
