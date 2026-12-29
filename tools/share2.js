const { chromium } = require('playwright');
const WIDE = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';
(async () => {
  const b = await chromium.launch(), bad = [];
  await Promise.all(['', 'zh/', 'hi/', 'es/', 'ar/', 'fr/', 'bn/', 'pt/', 'id/', 'ur/', 'ru/'].map(async (l) => {
    for (const js of [true, false]) {
      const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled: js })).newPage();
      await p.goto('http://127.0.0.1:4802/' + l + 'about/');
      await p.waitForTimeout(400);
      for (const wide of [false, true]) {
        if (wide) await p.evaluate((css) => { const s = document.createElement('style'); s.textContent = css; document.head.append(s); }, WIDE);
        for (let w = wide ? 1180 : 1021; w <= 1930; w += 13) {
          await p.setViewportSize({ width: w, height: 900 });
          const d = await p.evaluate(() => { const t = document.createRange(), n = document.querySelector('.brand .name'); t.selectNodeContents(n); return { over: document.documentElement.scrollWidth - document.documentElement.clientWidth, rows: Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(n).fontSize)) }; });
          if (d.over > 0 || (!wide && d.rows > 1)) bad.push([l || 'en/', js ? 'js' : 'no js', wide ? 'wide letters' : '', w, JSON.stringify(d)].join(' '));
        }
      }
      await p.close();
    }
  }));
  console.log(bad.length, bad.slice(0, 30).join('\n'));
  await b.close();
})();
