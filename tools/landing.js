const { open } = require('./three.js');
const [engine = 'chromium', size = '1440x900', dsf = '2', path = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const b = await open(engine), p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +dsf, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }) })).newPage();
  await p.goto('http://127.0.0.1:4820/' + path); await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 90000 }); await p.waitForTimeout(700);
  const at = async (x) => { await p.evaluate(async (x) => { for (let i = 0; i < 10; i++) { altioraStage.seek(x); await new Promise((r) => setTimeout(r, 40)); } altioraStage.seek(x); }, x); await p.waitForTimeout(90); if (engine === 'webkit') { await p.evaluate((x) => altioraStage.seek(x), x); await p.waitForTimeout(90); } };
  const css = await p.addStyleTag({ content: '.stamp{animation:none!important}.stamp svg{display:none!important}' });
  await at(3.99999);
  const box = await p.evaluate(() => { const r = document.querySelector('.stamp').getBoundingClientRect(); return { x: Math.floor(r.left - 8), y: Math.floor(r.top - 8), width: Math.ceil(r.width + 16), height: Math.ceil(r.height + 16) }; });
  const one = await p.screenshot({ clip: box }); await at(4); await p.waitForTimeout(700); const two = await p.screenshot({ clip: box });
  require('fs').writeFileSync('land-a.png', one); require('fs').writeFileSync('land-b.png', two);
  await b.close();
})();
