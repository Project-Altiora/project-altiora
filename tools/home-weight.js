const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const base of process.argv.slice(2)) for (const [width, height] of [[390, 844], [1440, 900]]) {
    const c = await b.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700 }), p = await c.newPage(), cdp = await c.newCDPSession(p);
    await cdp.send('Network.enable'); const url = {}, each = []; let sum = 0;
    cdp.on('Network.requestWillBeSent', (e) => { url[e.requestId] = e.request.url; });
    cdp.on('Network.loadingFinished', (e) => { sum += e.encodedDataLength; each.push([Math.round(e.encodedDataLength / 100) / 10, (url[e.requestId] || '').split('/').pop().replace(/\.[0-9a-f]{10}/, '') || 'document']); });
    const quiet = async () => { let was = -1; while (was !== sum) { was = sum; await p.waitForTimeout(2500); } };
    await p.goto(base); await quiet(); const first = sum, list = each.slice();
    await p.mouse.move(200, 300); await p.mouse.move(230, 320); await quiet(); const hand = sum;
    for (let i = 0; i < 4; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(3500); } await quiet();
    console.log(base, width, 'untouched', (first / 1000).toFixed(0), 'KB; a hand', (hand / 1000).toFixed(0), 'KB; whole film', (sum / 1000).toFixed(0), 'KB');
    console.log('   ' + list.sort((a, b) => b[0] - a[0]).slice(0, 24).map((x) => x.join(' ')).join(', '));
    await c.close();
  }
  await b.close();
})();
