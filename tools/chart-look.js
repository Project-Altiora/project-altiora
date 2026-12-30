const three = require('./three.js');
(async () => {
  const [out, size, query = '', engine = 'chromium', path = 'opportunities/', wait = '1500', K = '1'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), touch = width < 900 && engine !== 'firefox';
  const b = await three.open(engine), page = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: +K, ...(touch ? { isMobile: true, hasTouch: true } : {}) })).newPage(), close = () => b.close();
  page.on('pageerror', (e) => console.log('ERROR', e.message));
  await page.goto((process.env.BASE || 'http://127.0.0.1:4806/') + path); await page.waitForTimeout(700);
  await page.mouse.move(300, 300); await page.mouse.move(309, 305); await page.waitForTimeout(1400);
  if (query) await page.fill('#q', query);
  if (process.env.AT) { for (const t of process.env.AT.split(',')) { await page.waitForTimeout(+t); await page.screenshot({ path: out.replace('.png', `-${t}.png`) }); } }
  await page.waitForTimeout(+wait);
  if (process.env.SCROLL) await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +process.env.SCROLL);
  await page.waitForTimeout(200);
  await page.screenshot({ path: out });
  console.log(await page.evaluate(() => JSON.stringify({ iw: innerWidth, sw: document.documentElement.scrollWidth, r: Math.round(document.querySelector('.chart')?.getBoundingClientRect().width / 2), head: Math.round(document.querySelector('.page-head').getBoundingClientRect().height), named: document.querySelectorAll('.star.named').length })));
  await close();
})();
