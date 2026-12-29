const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [path, ctx] of [['/#knowledge', {}], ['/programmes/', {}], ['/#knowledge', { reducedMotion: 'reduce' }], ['/programmes/', { javaScriptEnabled: false }], ['/team/', { javaScriptEnabled: false }]]) {
    const t = Date.now(), c = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, ...ctx }), p = await c.newPage(), log = [];
    const mark = (w) => log.push(w + ' ' + (Date.now() - t));
    await p.goto(process.argv[2] + path); mark('goto');
    await p.waitForTimeout(500); mark('wait');
    await p.screenshot({ clip: { x: 0, y: 60, width: 1440, height: 18 } }); mark('shot');
    await p.addStyleTag({ content: '.sun{visibility:hidden}' }).catch((e) => mark('ERR ' + e.message.slice(0, 80))); mark('style');
    await p.screenshot({ clip: { x: 0, y: 60, width: 1440, height: 18 } }); mark('shot');
    await c.close(); mark('close');
    console.log(path, JSON.stringify(ctx), log.join(', '));
  }
  await b.close();
})();
