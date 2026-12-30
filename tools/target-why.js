const { chromium } = require('playwright');
(async () => {
  const [path = '/programmes/global-health-literacy/', w = 390, light = 1, sel = '.crumb>a:last-of-type'] = process.argv.slice(2);
  const b = await chromium.launch(), base = process.env.BASE || require('fs').readFileSync('/tmp/claude-0/s/060437587266/scratchpad/runs/weigh-url.txt', 'utf8').trim();
  const c = await b.newContext({ viewport: { width: +w, height: 900 }, deviceScaleFactor: 2, ...(+light ? { extraHTTPHeaders: { 'Save-Data': 'on' } } : {}) }), p = await c.newPage();
  await p.goto(base + path); await p.waitForTimeout(+process.env.WAIT || 200);
  await p.addScriptTag({ path: '/tmp/claude-0/s/060437587266/scratchpad/npm/node_modules/axe-core/axe.min.js' });
  for (let i = 0; i < (+process.env.TIMES || 4); i++) {
    const r = await p.evaluate(async () => { const r = await axe.run(document, { runOnly: ['target-size'] }); return r.violations.flatMap((v) => v.nodes.map((n) => [n.target.join(' '), JSON.stringify(n.any.map((a) => [a.id, a.message, a.data, (a.relatedNodes || []).map((x) => x.target.join(' '))]))])); });
    console.log(i, r.length ? r.map((x) => x.join('\n   ')).join('\n') : 'fine');
    console.log('  over it:', await p.evaluate((sel) => { const a = document.querySelector(sel), r = a.getBoundingClientRect(); return [.1, .5, .9].map((k) => document.elementsFromPoint(r.x + r.width / 2, r.y + r.height * k).slice(0, 3).map((e) => e.tagName + '.' + e.className).join(' > ')).join(' | '); }, sel));
    await p.waitForTimeout(500);
  }
  await b.close();
})();
