global.fsx = 1;
let src = require('fs').readFileSync('/home/user/project-altiora/tools/stills.js', 'utf8').replace("path.join(__dirname, '..')", "'/home/user/project-altiora'").replace(/if \(require\.main === module\) \{[\s\S]*$/, '');
const [out, tries] = process.argv.slice(2);
eval(src + `
(async () => {
  const { shoot, folder, close } = await studio(), list = JSON.parse(tries), { chromium } = require('playwright');
  for (const [i, t] of list.entries()) await shoot('p' + i, t.x, { ...t, sharp: 2 }, t.calm);
  const b = await chromium.launch(), s = await b.newPage({ viewport: { width: 1900, height: 200 } });
  await s.setContent('<body style="margin:8px;background:#445;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + list.map((t, i) => '<div><p style="margin:0">' + JSON.stringify([t.x, t.view, t.cut]) + '</p><img style="height:480px;display:block" src="data:image/png;base64,' + fs.readFileSync(path.join(folder, 'p' + i + '.png')).toString('base64') + '"></div>').join(''));
  await s.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await s.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 }); await b.close(); await close();
})().catch((e) => { console.error(e); process.exit(1); });`);
