const { open } = require('./three.js');
const [size = '390x844', at = '1000', press = '[name=cost][value=noappfee]', cpu = '4', n = '8'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700, base = process.env.BASE || 'http://127.0.0.1:4806';
const TRY = {
  none: () => {},
  has: () => { for (const s of document.styleSheets) for (let i = s.cssRules.length - 1; i >= 0; i--) { const walk = (g) => { for (let k = g.cssRules.length - 1; k >= 0; k--) { const r = g.cssRules[k]; if (r.selectorText && /^html[^,]*:has/.test(r.selectorText)) g.deleteRule(k); else if (r.cssRules && r.cssRules.length && !r.selectorText) walk(r); } }; walk(s); break; } },
  allhas: () => { for (const s of document.styleSheets) { const walk = (g) => { for (let k = g.cssRules.length - 1; k >= 0; k--) { const r = g.cssRules[k]; if (r.selectorText && /:has/.test(r.selectorText)) g.deleteRule(k); else if (r.cssRules && r.cssRules.length && !r.selectorText) walk(r); } }; walk(s); } },
  noglass: () => { window.altioraHeader && altioraHeader.glass && altioraHeader.glass.rest(); },
};
(async () => {
  const b = await open('chromium');
  for (const name of (process.env.TRY || 'none,has,allhas').split(',')) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(phone ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 300)));
    await p.goto(base + (process.env.PATH_ || '/opportunities/')); await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5); await p.waitForTimeout(3200);
    await p.evaluate(TRY[name]);
    await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), +at); await p.waitForTimeout(500);
    for (const s of (process.env.BEFORE || '').split('|').filter(Boolean)) { await p.evaluate((s) => document.querySelector(s).click(), s); await p.waitForTimeout(1400); }
    const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +cpu }); await p.waitForTimeout(500);
    const out = [];
    for (let i = 0; i < +n; i++) {
      out.push(await p.evaluate((s) => new Promise((ok) => requestAnimationFrame(() => setTimeout(() => {
        const e = document.querySelector(s), t0 = performance.now(); e.click(); const t1 = performance.now();
        requestAnimationFrame(() => { const t2 = performance.now(); setTimeout(() => ok([t1 - t0, t2 - t0, performance.now() - t0]), 0); });
      }, 5))), press));
      await p.waitForTimeout(2600);
    }
    const mid = (k) => { const a = out.map((o) => o[k]).sort((x, y) => x - y); return a[a.length >> 1].toFixed(0); };
    console.log(name.padEnd(8), size, 'press handler', mid(0), 'ms | next frame begins', mid(1), '| first frame handed over', mid(2), '|', out.map((o) => o[0].toFixed(0)).join(' '));
    await ctx.close();
  }
  await b.close();
})();
