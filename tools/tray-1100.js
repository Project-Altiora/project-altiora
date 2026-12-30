const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1100, height: 800 }, bypassCSP: true })).newPage();
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(300, 300); await p.mouse.move(310, 300); await p.waitForTimeout(1200);
  const s = p.locator('.opp button[data-save]').first(); await s.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(400); await s.click(); await p.waitForTimeout(1200);
  await p.addScriptTag({ path: S + '/npm/node_modules/axe-core/axe.min.js' });
  const r = await p.evaluate(async () => { const e = document.querySelector('input[name=open]'); e.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise((ok) => setTimeout(ok, 300)); const x = await axe.run(e, { runOnly: ['target-size'] }), b = e.getBoundingClientRect(), l = e.closest('label').getBoundingClientRect(), t = document.querySelector('.tray').getBoundingClientRect(); return { v: x.violations.map((v) => v.nodes.map((n) => [n.failureSummary, n.any.concat(n.all, n.none).map((c) => [c.id, c.data, c.relatedNodes.map((q) => q.html.slice(0, 120))])])), box: [b.x, b.y, b.width, b.height], label: [l.x, l.y, l.width, l.height], tray: [t.x, t.y, t.width, t.height], scrollY }; });
  console.log(JSON.stringify(r, null, 1)); await p.screenshot({ path: process.argv[2] }); await b.close();
})();
var S = '/tmp/claude-0/s/060437587266/scratchpad';
