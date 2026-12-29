const { open } = require('./three.js'), fs = require('fs'), path = require('path');
const [out, cols, ...files] = process.argv.slice(2), each = +(process.env.EACH || 380);
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: +cols * (each + 8) + 12, height: 300 } })).newPage();
  await p.setContent('<body style="margin:8px;background:#181818;color:#ddd;font:12px Arial"><div style="display:grid;gap:8px;grid-template-columns:repeat(' + cols + ',' + each + 'px);align-items:start">' + files.map((f) => `<div>${path.basename(f).replace(/\.\w+$/, '')}<img style="display:block;width:100%" src="data:image/${path.extname(f).slice(1).replace('jpg', 'jpeg')};base64,${fs.readFileSync(f).toString('base64')}"></div>`).join('') + '</div>');
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await p.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 85 });
  await b.close();
})();
