const { open } = require('./three.js');
(async () => {
  for (const engine of ['chromium', 'webkit', 'firefox']) {
    const b = await open(engine), p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })).newPage();
    await p.goto('http://127.0.0.1:4820/programmes/'); await p.waitForTimeout(500);
    const out = await p.evaluate(async () => {
      const res = {};
      const home = await (await fetch('/')).text(), srcs = [...new Set([...home.matchAll(/assets\/print-[a-z]+\.[0-9a-f]+\.svg/g)].map((m) => '/' + m[0]))];
      for (const src of srcs) {
        const img = new Image(); img.src = src; let t = performance.now(); await img.decode(); const dec = performance.now() - t, row = [Math.round(dec)];
        for (const w of [260, 627, 1254]) {
          const c = document.createElement('canvas'); c.width = w; c.height = w * 4 / 3; const g = c.getContext('2d', { willReadFrequently: true }); t = performance.now(); g.drawImage(img, 0, 0, c.width, c.height); g.getImageData(0, 0, 1, 1); row.push(Math.round(performance.now() - t));
        }
        t = performance.now(); try { const bm = await createImageBitmap(img, { resizeWidth: 1254, resizeHeight: 1672 }); row.push('bitmap ' + Math.round(performance.now() - t)); } catch (e) { row.push(String(e).slice(0, 60)); }
        res[src.replace(/.*print-|\..*/g, '')] = row.join(' ');
      }
      return res;
    });
    console.log(engine, JSON.stringify(out));
    await b.close();
  }
})();
