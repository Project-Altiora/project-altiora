const { open } = require('./three.js'), fs = require('fs');
(async () => {
  const b = await open('chromium'), p = await b.newPage({ viewport: { width: 1500, height: 900 } });
  const u = (f) => 'data:image/svg+xml;base64,' + fs.readFileSync('/home/user/project-altiora/src/media/home/film/' + f).toString('base64');
  await p.setContent(`<body style="margin:0;background:#0b0a2a;display:flex;gap:20px"><img src="${u('print-earth.svg')}" style="height:900px"><img src="${u('print-stamp.svg')}" style="height:600px;background:#0b0a2a"></body>`);
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await p.screenshot({ path: process.argv[2] });
  await b.close();
})();
