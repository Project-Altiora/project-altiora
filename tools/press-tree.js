const { open } = require('./three.js');
const [size = '390x844', at = '1000', press = '[name=cost][value=noappfee]', cpu = '4'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700, base = process.env.BASE || 'http://127.0.0.1:4806', MIN = +(process.env.MIN || 1.5);
(async () => {
  const b = await open('chromium'), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  await p.goto(base + (process.env.PATH_ || '/opportunities/')); await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5); await p.waitForTimeout(3200);
  await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +at); await p.waitForTimeout(500);
  for (const s of (process.env.BEFORE || '').split('|').filter(Boolean)) { await p.evaluate((s) => document.querySelector(s).click(), s); await p.waitForTimeout(1400); }
  for (let i = 0; i < +(process.env.WARM || 2); i++) { await p.evaluate((s) => document.querySelector(s).click(), press); await p.waitForTimeout(1500); }
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu }); await p.waitForTimeout(500);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 }); await cdp.send('Profiler.start');
  await p.evaluate((s) => { const e = document.querySelector(s); e.click(); }, press); await p.waitForTimeout(200);
  const { profile } = await cdp.send('Profiler.stop'); await b.close();
  const by = new Map(profile.nodes.map((n) => [n.id, { ...n, self: 0, kids: [] }])); for (const n of by.values()) for (const c of n.children || []) { by.get(c).up = n; n.kids.push(by.get(c)); }
  profile.samples.forEach((id, i) => { by.get(id).self += profile.timeDeltas[i] / 1000; });
  const total = (n) => n.self + n.kids.reduce((s, k) => s + total(k), 0);
  const name = (n) => `${n.callFrame.functionName || '(anonymous)'} ${n.callFrame.url.split('/').pop().split('.')[0]}:${n.callFrame.lineNumber + 1}`;
  const show = (n, deep) => { const t = total(n); if (t < MIN || deep > +(process.env.DEEP || 14)) return; console.log(t.toFixed(1).padStart(7), n.self.toFixed(1).padStart(6), ' '.repeat(deep * 2) + name(n)); for (const k of [...n.kids].sort((a, b) => total(b) - total(a))) show(k, deep + 1); };
  show(profile.nodes.map((n) => by.get(n.id)).find((n) => n.callFrame.functionName === '(root)'), 0);
})();
