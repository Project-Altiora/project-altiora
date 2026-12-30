const { open } = require('./three.js');
const [size = '1024x768', path = '/team/', base = 'http://127.0.0.1:4807'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open('chromium'), p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(base + path); await p.waitForTimeout(700); const at = async (n) => console.log(n, JSON.stringify(await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, who: [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 && r.width && getComputedStyle(e).visibility !== 'hidden'; }).slice(0, 8).map((e) => e.localName + '.' + String(e.className.baseVal ?? e.className).slice(0, 30) + ' ' + Math.round(e.getBoundingClientRect().right)) }))));
  await at('before'); await p.mouse.move(400, 300); await p.evaluate(() => scrollTo({ top: 300, behavior: 'instant' })); await p.waitForTimeout(1500); await at('after');
  await b.close();
})();
