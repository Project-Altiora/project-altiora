const http = require('http'), { chromium } = require('playwright');
const [, , base, cut = '</h1>', late = '420'] = process.argv;
const server = http.createServer(async (ask, answer) => {
  const from = await fetch(base + ask.url), body = Buffer.from(await from.arrayBuffer()), type = from.headers.get('content-type') || '', at = body.indexOf(cut);
  answer.writeHead(from.status, { 'Content-Type': type, 'Cache-Control': from.headers.get('cache-control') || 'no-cache' });
  if (!type.includes('html') || at < 0) return answer.end(body);
  answer.write(body.subarray(0, at));
  setTimeout(() => answer.end(body.subarray(at)), +late);
}).listen(0, '127.0.0.1', async () => {
  const url = 'http://127.0.0.1:' + server.address().port, b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  await c.addInitScript(() => {
    window.log = [];
    const note = (what) => log.push([what, Math.round(performance.now()), document.readyState, document.getElementsByTagName('*').length, !!document.querySelector('#main'), document.querySelectorAll('link[rel=expect]').length, (document.querySelector('#main') || {}).lastElementChild && document.querySelector('#main').lastElementChild.className, document.documentElement.dataset.passage]);
    addEventListener('pagereveal', (e) => { note('reveal ' + !!e.viewTransition); if (e.viewTransition) e.viewTransition.ready.then(() => note('ready'), (x) => note('not ready ' + x)); });
    addEventListener('DOMContentLoaded', () => note('dcl'));
    new PerformanceObserver((l) => l.getEntries().forEach((e) => log.push([e.name, Math.round(e.startTime)]))).observe({ type: 'paint', buffered: true });
    requestAnimationFrame(() => note('first frame'));
  });
  await p.goto(url + '/programmes/'); await p.mouse.move(8, 300); await p.waitForTimeout(300);
  await p.locator('.programme-link').nth(1).click();
  await p.waitForURL('**/mental-health-wellbeing/'); await p.waitForTimeout(1200);
  for (const l of await p.evaluate(() => log)) console.log(l.join(' | '));
  await b.close(); server.close(); server.closeAllConnections();
});
