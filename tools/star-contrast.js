const { open } = require('./three.js'), fs = require('fs');
const [url = 'http://127.0.0.1:4806/opportunities/', q = 'scholarships in Turkey', size = '1440x900'] = process.argv.slice(2);
(async () => {
  const [w, h] = size.split('x').map(Number), b = await open('chromium'), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 })).newPage();
  await p.goto(url); await p.waitForTimeout(2600);
  await p.fill('#q', q); await p.waitForTimeout(2200);
  await p.addScriptTag({ path: __dirname + '/../npm/node_modules/axe-core/axe.min.js' });
  const r = await p.evaluate(async () => {
    const r = await axe.run(document, { runOnly: ['color-contrast'] });
    const say = (list) => list.flatMap((v) => v.nodes.map((n) => ({ t: n.target.join(' '), d: n.any.map((a) => [a.message, a.data && [a.data.fgColor, a.data.bgColor, a.data.contrastRatio, a.data.messageKey], a.relatedNodes.map((x) => x.target.join(' '))]) })));
    return { bad: say(r.violations), unsure: say(r.incomplete).filter((x) => /star/.test(x.t)).slice(0, 12) };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
