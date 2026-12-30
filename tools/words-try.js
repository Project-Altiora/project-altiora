const { open } = require('./three.js');
const [prefix, size, xs, ...pairs] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700;
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true } : {}) })).newPage();
  p.on('pageerror', (e) => console.log('error', String(e).slice(0, 300)));
  await p.addInitScript((pairs) => document.addEventListener('readystatechange', () => { if (document.readyState !== 'interactive') return; const walk = document.createTreeWalker(document.body, 4); while (walk.nextNode()) for (const x of pairs) { const [a, c] = x.split('=>'); if (walk.currentNode.data.includes(a)) walk.currentNode.data = walk.currentNode.data.replace(a, c); } }), pairs);
  await p.goto('http://127.0.0.1:4806/'); await p.mouse.move(w / 2, h * .6); await p.mouse.move(w / 2 + 6, h * .6);
  await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 90000 }); await p.waitForTimeout(2500);
  for (const x of xs.split(',').map(Number)) { await p.evaluate(async (x) => { for (let i = 0; i < 8; i++) { altioraStage.seek(x); await new Promise((r) => setTimeout(r, 50)); } }, x); await p.waitForTimeout(900); await p.screenshot({ path: `${prefix}-${w}-${x}.jpg`, type: 'jpeg', quality: 88 }); }
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 500)); process.exit(1); });
