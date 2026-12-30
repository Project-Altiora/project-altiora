const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), clear = process.env.CLEAR;
  for (const size of (process.env.SIZES || '1440x900,1440x789,1366x641,1280x720,1920x1080,768x1024,390x844,390x664').split(',')) {
    const [w, h] = size.split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } });
    await p.route(/\/chart\.[0-9a-f]+\.js$/, (r) => { let t = fs.readFileSync('/home/user/project-altiora/static/chart.js', 'utf8'); t = t.replace("return best && best.cost < NIL ? best : null;", "(window.seats ||= {})[s.id] = [s.n, best ? +best.cost.toFixed(1) : null, Math.round(w), Math.round(h)]; return best && best.cost < NIL ? best : null;"); if (clear) t = t.replace('CLEAR = 8', 'CLEAR = ' + clear); r.fulfill({ contentType: 'text/javascript', body: t }); });
    await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + '/' + (process.env.LANG_ || '') + 'opportunities/'); await p.waitForTimeout(2800);
    console.log(size, 'named', await p.evaluate(() => [...document.querySelectorAll('.star.named')].length), JSON.stringify(Object.values(await p.evaluate(() => window.seats || {}))));
    if (process.env.OUT) await p.screenshot({ path: `${process.env.OUT}-${w}x${h}.png` });
    await p.close();
  }
  await b.close();
})();
