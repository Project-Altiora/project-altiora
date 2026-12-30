const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), counts = [10, 20, 30, 39, 45, 50, 55, 60, 65, 70, 75, 83];
  console.log('size'.padEnd(12), counts.map((n) => String(n).padStart(4)).join(''));
  for (const size of ['1440x900', '1366x641', '1280x720', '1920x1080', '768x1024', '390x844', '360x640']) {
    const [w, h] = size.split('x').map(Number), got = [];
    for (const n of counts) {
      const p = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
      await p.route(/\/chart\.[0-9a-f]+\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: `document.querySelectorAll('.star').forEach((s, i) => { if (i >= ${n}) s.remove(); });\n` + fs.readFileSync('/home/user/project-altiora/static/chart.js', 'utf8') }));
      await p.goto('http://127.0.0.1:4834/opportunities/'); await p.waitForTimeout(500);
      got.push(await p.evaluate(() => document.querySelectorAll('.star.named').length)); await p.close();
    }
    console.log(size.padEnd(12), got.map((n) => String(n).padStart(4)).join(''));
  }
  await b.close();
})();
