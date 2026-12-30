const { open } = require('./three.js');
(async () => {
  for (const engine of (process.argv[2] || 'chromium,webkit,firefox').split(',')) for (const [from, link] of [['/', '.nav a[href*="team"]'], ['/team/', '.brand'], ['/team/', '.nav a[href*="programmes"]']]) {
    const b = await open(engine), ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }), p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 400)));
    const asked = []; p.on('request', (r) => { if (/woff2/.test(r.url())) asked.push(r.url().split('/').pop()); });
    await p.goto('http://127.0.0.1:4820' + from); await p.mouse.move(700, 600); await p.mouse.move(709, 605);
    await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 60000 });
    if (from === '/') await p.waitForFunction(() => document.querySelector('.drawn') && altioraStage.ready, null, { timeout: 90000 });
    await p.waitForTimeout(500); const n = asked.length;
    const out = await p.evaluate(async (s) => {
      const span = document.createElement('span'); span.dataset.stay = ''; span.textContent = 'Opportunity What we do'; span.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;font:600 40px Text;white-space:nowrap'; document.body.append(span);
      const head = span.cloneNode(true); head.style.font = '600 40px Display'; document.body.append(head);
      const wide = () => Math.round(span.getBoundingClientRect().width) + '/' + Math.round(head.getBoundingClientRect().width), first = wide(), log = [];
      let loads = 0; document.fonts.addEventListener('loading', () => loads++);
      document.querySelector(s).click();
      const t0 = performance.now(); let last = first;
      while (performance.now() - t0 < 2600) { await new Promise((r) => requestAnimationFrame(r)); const w = wide(); if (w !== last) { log.push(Math.round(performance.now() - t0) + ':' + w); last = w; } }
      return { first, log, loads, path: location.pathname };
    }, link);
    console.log(engine, from, '->', out.path, JSON.stringify(out), 'asked again', asked.slice(n).join(' ')); await b.close();
  }
})();
