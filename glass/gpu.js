const fs = require('fs'), { open } = require('../tools/three.js');
const [size = '390x844', path = '/opportunities/@1010', K = '3'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), [p, y = '0'] = path.split('@');
(async () => {
  const browser = await open('chromium'), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +K, bypassCSP: true, isMobile: w < 700 }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 600)));
  await page.route(/\/glass\.[0-9a-f]+\.js/, (r) => r.abort()); await page.goto('http://127.0.0.1:4803' + p); await page.waitForTimeout(500);
  await page.addStyleTag({ content: fs.readFileSync(__dirname + '/bar.css', 'utf8') });
  await page.addScriptTag({ content: ['echo', 'lens', 'glass'].map((f) => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n') + `;window.bar = createGlass(document.querySelector('header.bar'), { words: [...document.querySelectorAll('.bar > .brand, .bar > .nav > a, .bar > details > summary')] });` });
  await page.evaluate((y) => scrollTo(0, y), +y); await page.waitForTimeout(1200);
  const r = await page.evaluate(async () => {
    const L = bar.lens, gl = L.canvas.getContext('webgl2'), b = document.querySelector('header.bar').getBoundingClientRect(), box = { x: 0, y: 0, w: b.width, h: b.height, r: Math.min(b.height / 2, 34) }, one = new Uint8Array(4);
    const time = (n, f) => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); const t = performance.now(); for (let i = 0; i < n; i++) { f(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); } return +((performance.now() - t) / n).toFixed(2); };
    const out = { canvas: [L.canvas.width, L.canvas.height], whole: time(12, () => L.draw(box)) };
    const calls = []; const real = gl.drawArrays.bind(gl); let k = 0;
    for (const only of [0, 1, 2, 3]) { gl.drawArrays = (...a) => { if (k++ % 4 === only) real(...a); }; k = 0; calls.push(time(8, () => { k = 0; L.draw(box); })); }
    gl.drawArrays = real;
    return { ...out, passes: calls };
  });
  console.log(size, path, JSON.stringify(r));
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
