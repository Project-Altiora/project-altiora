const { chromium } = require('playwright');
const [, , base, route = 'opportunities/', langs = ',ar/,ru/,fr/,ur/,hi/,bn/,es/,pt/,id/,zh/', width = '390'] = process.argv;
(async () => {
  const b = await chromium.launch(); const rows = [];
  await Promise.all(langs.split(',').map(async (l) => {
    const c = await b.newContext({ viewport: { width: +width, height: 844 } }), p = await c.newPage(), cdp = await c.newCDPSession(p); await cdp.send('Network.enable');
    let sum = 0; const each = {}, url = {};
    cdp.on('Network.requestWillBeSent', (e) => { url[e.requestId] = e.request.url; });
    cdp.on('Network.loadingFinished', (e) => { sum += e.encodedDataLength; each[(url[e.requestId] || '').split('/').pop().replace(/\.[0-9a-f]{10}/, '') || 'document'] = Math.round(e.encodedDataLength / 100) / 10; });
    await p.goto(base + '/' + l + route); let was = -1; while (was !== sum) { was = sum; await p.waitForTimeout(1500); }
    rows.push([(sum / 1000).toFixed(1), l || 'en', JSON.stringify(each).slice(0, 420)]); await c.close();
  }));
  rows.sort((x, y) => y[0] - x[0]).forEach((r, i) => console.log(r[0], r[1], i < 1 ? r[2] : '')); await b.close();
})();
