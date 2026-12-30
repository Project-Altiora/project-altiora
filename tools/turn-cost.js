const { open } = require('./three.js');
const [from = '/team/', link = '.menu-box > a[href*="programmes"]', size = '390x844', cpu = '4'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700;
(async () => {
  const b = await open('chromium'), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1), ...(phone ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 400)));
  await p.goto('http://127.0.0.1:4820' + from);
  await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5);
  await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 30000 });
  if (await p.evaluate(() => !!document.querySelector('.film .stage'))) await p.waitForFunction(() => document.querySelector('.drawn') && altioraStage.ready, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu });
  await p.evaluate((link) => {
    window.__log = []; const t = () => Math.round(performance.now() - window.__t0);
    new PerformanceObserver((l) => { for (const e of l.getEntries()) __log.push(['long', Math.round(e.startTime - __t0), Math.round(e.duration)]); }).observe({ type: 'longtask' });
    const c = altioraPassage.cloud, g = altioraGuide; let was = 'off';
    const loop = () => { if (c.state !== was) __log.push([was = c.state, t(), 0]); requestAnimationFrame(loop); }; loop();
    document.addEventListener('page', () => __log.push(['swapped', t(), 0]));
  }, link);
  await p.evaluate((link) => document.querySelector(link).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), link); await p.waitForTimeout(500); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 400 }); await cdp.send('Profiler.start');
  await p.evaluate((link) => { window.__t0 = performance.now(); document.querySelector(link).click(); __log.push(['click done', Math.round(performance.now() - __t0), 0]); }, link);
  await p.waitForFunction(() => __log.some((l) => l[0] === 'out') && altioraPassage.cloud.state === 'off', null, { timeout: 30000 });
  const { profile } = await cdp.send('Profiler.stop');
  console.log(JSON.stringify(await p.evaluate(() => __log)));
  const self = new Map(), by = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => { const n = by.get(id), k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop().split('.')[0] + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + profile.timeDeltas[i] / 1000); });
  console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 26).map(([k, v]) => v.toFixed(1).padStart(7) + ' ' + k).join('\n'));
  await b.close();
})();
