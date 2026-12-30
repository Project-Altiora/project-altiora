const { open } = require('./three.js'), fs = require('fs');
const [path = '/opportunities/', press = '[name=cost][value=noappfee]', size = '390x844', cpu = '4', at = '0'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700, base = process.env.BASE || 'http://127.0.0.1:4806', file = __dirname + '/../runs/cost.json';
const LEN = +(process.env.LEN || 1500), MIN = +(process.env.MIN || 14);
(async () => {
  const b = await open('chromium'), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DSF || 1), ...(phone ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 400)));
  await p.goto(base + path); await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5);
  await p.waitForTimeout(3200);
  await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +at); await p.waitForTimeout(700);
  for (const s of (process.env.BEFORE || '').split('|').filter(Boolean)) { await p.evaluate((s) => document.querySelector(s).click(), s); await p.waitForTimeout(1600); }
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu }); await p.waitForTimeout(600);
  if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 300 }); await cdp.send('Profiler.start'); }
  else await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'toplevel'], path: file });
  await p.evaluate((s) => { performance.mark('press'); const [sel, v] = s.split('@'), e = document.querySelector(sel); if (v !== undefined) { e.value = v; e.dispatchEvent(new Event(e.matches('select') ? 'change' : 'input', { bubbles: true })); } else e.click(); }, press);
  await p.waitForTimeout(LEN * (+cpu > 1 ? 1.6 : 1));
  if (process.env.PROFILE) {
    const { profile } = await cdp.send('Profiler.stop'), self = new Map(), by = new Map(profile.nodes.map((n) => [n.id, n]));
    profile.samples.forEach((id, i) => { const n = by.get(id), k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop().split('.')[0] + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + profile.timeDeltas[i] / 1000); });
    console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, v]) => v.toFixed(1).padStart(7) + ' ' + k).join('\n')); await b.close(); return;
  }
  await b.stopTracing(); await b.close();
  const { traceEvents: ev } = JSON.parse(fs.readFileSync(file)), mark = ev.find((e) => e.name === 'press'), t0 = mark.ts, main = ev.filter((e) => e.pid === mark.pid && e.tid === mark.tid && e.ph === 'X' && e.ts + e.dur >= t0 && e.ts < t0 + LEN * 1600);
  const show = (list) => list.map((e) => `${((e.ts - t0) / 1000).toFixed(0)}:${e.name}${e.args && e.args.data && e.args.data.functionName ? '(' + e.args.data.functionName + ')' : ''} ${(e.dur / 1000).toFixed(1)}`).join('  ');
  const all = main.filter((e) => e.name === (main.some((x) => x.name === 'RunTask') ? 'RunTask' : 'ThreadControllerImpl::RunTask')), tops = all.filter((e) => e.dur > MIN * 1000);
  console.log(size, 'cpu', cpu, press, '| tasks over 16.7 ms:', all.filter((e) => e.dur > 16700).length, '| over 50 ms:', all.filter((e) => e.dur > 50000).length, '| all main thread work', (all.reduce((s, e) => s + e.dur, 0) / 1000).toFixed(0), 'ms');
  for (const t of tops) console.log('  ', ((t.ts - t0) / 1000).toFixed(0), 'ms: task', (t.dur / 1000).toFixed(0), '|', show(main.filter((e) => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && e.dur > (process.env.FINE || 3000) && !/RunTask|Receive|SimpleWatcher/.test(e.name))).slice(0, 900));
})();
