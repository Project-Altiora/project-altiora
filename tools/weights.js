const { chromium } = require('playwright');
const [, , base, langs = ',', widths = '1440,390'] = process.argv;
const PATHS = (process.env.PATHS || 'start/,programmes/,programmes/global-health-literacy/,programmes/mental-health-wellbeing/,programmes/financial-digital-literacy/,programmes/youth-innovation-entrepreneurship/,opportunities/,volunteer/,team/,about/,help/,contact/,accessibility/,privacy/,terms/,cookies/,corrections/,account/').split(',');
(async () => {
  const b = await chromium.launch(), rows = [];
  for (const width of widths.split(',')) for (const l of langs.split(',').filter((v, i, a) => a.indexOf(v) === i)) for (const path of PATHS) {
    const c = await b.newContext({ viewport: { width: +width, height: +width < 700 ? 844 : 900 } }), p = await c.newPage(), cdp = await c.newCDPSession(p);
    await cdp.send('Network.enable'); let sum = 0, last = Date.now(); const each = {}, url = {};
    cdp.on('Network.requestWillBeSent', (e) => { url[e.requestId] = e.request.url; last = Date.now(); });
    cdp.on('Network.loadingFinished', (e) => { sum += e.encodedDataLength; last = Date.now(); const n = (url[e.requestId] || '').split('/').pop().replace(/\.[0-9a-f]{10}/, '').slice(0, 40) || 'document'; each[n] = Math.round(e.encodedDataLength / 100) / 10; });
    await p.goto(base + '/' + l + path).catch(() => {}); if (process.env.GLASS) { await p.mouse.move(700, 600); await p.mouse.move(709, 605); } while (Date.now() - last < 600) await p.waitForTimeout(100);
    rows.push([sum / 1000, width, l + path, each]); await c.close();
  }
  rows.sort((x, y) => y[0] - x[0]).forEach((r, i) => console.log(r[0].toFixed(1), r[1], r[2], i < +(process.env.TOP || 4) ? Object.entries(r[3]).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', ') : '')); await b.close();
})();
