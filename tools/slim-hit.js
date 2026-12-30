const three = require('./three.js');
(async () => {
  const base = process.env.BASE || 'http://127.0.0.1:4806';
  for (const name of (process.argv[2] || 'chromium').split(',')) {
    const b = await three.open(name);
    for (const at of ['/about/', '/ar/about/', '/ur/start/', '/ru/start/', '/']) for (const [w, h] of [[390, 844], [320, 568], [844, 390]]) for (const plain of [0, 1]) {
      const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...(plain ? { contrast: 'more' } : {}) }), p = await c.newPage(), errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(base + at); await p.mouse.move(200, 200); await p.mouse.move(210, 210); await p.waitForTimeout(at === '/' ? 1800 : 700);
      const see = () => p.evaluate(() => { const r = (s) => { const x = document.querySelector(s).getBoundingClientRect(); return [x.left, x.top, x.width, x.height].map((v) => +v.toFixed(1)); }, s = r('.menu > summary'), hit = document.elementFromPoint(s[0] + s[2] / 2, s[1] + s[3] / 2); return { summary: s, place: r('.place'), word: r('.word'), middle: !!(hit && hit.closest('.menu > summary')), left: !!(document.elementFromPoint(s[0] + 6, s[1] + s[3] / 2) || document.body).closest('.menu > summary'), slim: document.querySelector('.dock').classList.contains('slim'), glassy: document.querySelector('.dock').classList.contains('glassy'), at: document.querySelector('.dock').style.cssText }; });
      const top = await see();
      if (at === '/') await p.evaluate(() => { if (window.altioraStage && altioraStage.lift) altioraStage.lift(); }); 
      await p.evaluate(() => scrollTo({ top: 700, behavior: 'instant' })); await p.waitForTimeout(900);
      const low = await see(), same = Math.max(...['place', 'word'].flatMap((k) => top[k].map((v, i) => Math.abs(v - low[k][i]))));
      const rtl = /ar|ur/.test(at.slice(1, 3)), far = rtl ? low.word[0] + low.word[2] + 22 - low.summary[0] - low.summary[2] : low.word[0] - 22 - low.summary[0];
      const good = low.slim && low.middle && top.middle && same < 1.1 && Math.abs(far) < 1.1 && !errors.length && low.glassy === !plain;
      console.log(good ? 'fine' : 'BAD ', name, at.padEnd(11), w + 'x' + h, plain ? 'plain' : 'glass', 'pill', low.summary.slice(2).join('x'), good ? '' : JSON.stringify({ top, low, same, far, errors }));
      await c.close();
    }
    await b.close();
  }
})();
