const { chromium } = require('playwright');
const [path = '/pt/about/', w = '1440'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: +w, height: 900 }, reducedMotion: 'reduce' })).newPage();
  await p.goto('http://127.0.0.1:4802' + path);
  await p.waitForLoadState('networkidle');
  await p.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' });
  for (const t of [30, 100, 300, 900]) {
    await p.waitForTimeout(t);
    console.log(t, JSON.stringify(await p.evaluate(() => { const bar = document.querySelector('.bar'), W = document.documentElement.clientWidth; return { over: document.documentElement.scrollWidth - W, tight: bar.hasAttribute('data-tight'), cols: getComputedStyle(bar).gridTemplateColumns, bar: [bar.clientWidth, bar.scrollWidth], out: [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > W + 1).map((e) => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().right)).slice(0, 8) }; })));
  }
  await b.close();
})();
