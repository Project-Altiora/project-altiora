const { open } = require('./three.js'), fs = require('fs');
const [path = '/opportunities/', press = '[name=cost][value=noappfee]', size = '390x844', at = '1000'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700, base = process.env.BASE || 'http://127.0.0.1:4806', file = __dirname + '/../runs/restyle.json';
(async () => {
  const b = await open('chromium'), ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  await p.goto(base + path); await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5); await p.waitForTimeout(3200);
  await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +at); await p.waitForTimeout(700);
  for (const s of (process.env.BEFORE || '').split('|').filter(Boolean)) { await p.evaluate((s) => document.querySelector(s).click(), s); await p.waitForTimeout(1600); }
  await b.startTracing(p, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-devtools.timeline.invalidationTracking', 'blink.user_timing', 'disabled-by-default-blink.debug', 'blink.debug'], path: file });
  await p.evaluate((s) => { performance.mark('press'); const [sel, v] = s.split('@'), e = document.querySelector(sel); if (v !== undefined) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } else e.click(); performance.mark('done'); }, press);
  await p.waitForTimeout(300); await b.stopTracing(); await b.close();
  const { traceEvents: ev } = JSON.parse(fs.readFileSync(file)), t0 = ev.find((e) => e.name === 'press').ts, t1 = ev.find((e) => e.name === 'done').ts, pid = ev.find((e) => e.name === 'press').pid;
  const mine = ev.filter((e) => e.pid === pid && e.ts >= t0 && e.ts <= t1 + 30000).sort((a, b) => a.ts - b.ts);
  let sums = new Map();
  for (const e of mine) {
    if (/StyleRecalcInvalidationTracking|StyleInvalidatorInvalidationTracking|ScheduleStyleInvalidationTracking/.test(e.name)) { const d = e.args.data, k = `${e.name.replace(/InvalidationTracking|Style/g, '')} ${d.reason || ''} ${d.changedClass || d.changedAttribute || d.changedPseudo || d.changedId || ''} ${d.extraData || ''} @ ${(d.nodeName || '').slice(0, 60)} ${(d.stackTrace && d.stackTrace[0] ? d.stackTrace[0].functionName + ':' + d.stackTrace[0].lineNumber : '')}`; sums.set(k, (sums.get(k) || 0) + 1); }
    if (e.name === 'UpdateLayoutTree' || e.name === 'Layout') { console.log(((e.ts - t0) / 1000).toFixed(1), e.name, ((e.dur || 0) / 1000).toFixed(1), 'ms', 'elements', e.args.elementCount ?? '', JSON.stringify((e.args.beginData || {}).stackTrace?.slice(0, 2).map((s) => s.functionName + ':' + s.lineNumber) || '')); for (const [k, n] of [...sums].sort((a, b) => b[1] - a[1]).slice(0, +(process.env.TOP || 6))) console.log('      ', n, k); sums = new Map(); }
  }
})();
