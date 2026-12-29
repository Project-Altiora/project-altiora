const fs = require('fs'), { open } = require('../tools/three.js');
const [engine = 'chromium', size = '390x844', path = '/opportunities/', rate = '4', tile = '256'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
(async () => {
  const browser = await open(engine), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 600)));
  await page.goto('http://127.0.0.1:4803' + path); await page.waitForTimeout(500);
  await page.addScriptTag({ content: fs.readFileSync(__dirname + '/echo.js', 'utf8') + `;window.echo = createEcho({ tile: ${tile} });` });
  if (engine === 'chromium' && +rate > 1) { const c = await ctx.newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: +rate }); }
  const r = await page.evaluate(async (tile) => {
    const n = Math.min(24, Math.floor(document.documentElement.scrollHeight / tile)), wide = document.querySelector('header.bar').getBoundingClientRect(), t = { gather: [], first: [], again: [], up: [], mip: [] };
    const gl = document.createElement('canvas').getContext('webgl2'), x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA8, Math.round(wide.width * 2), tile * 6);
    const run = async (k, f) => { for (let i = 0; i < n; i++) { const a = performance.now(); f(i); t[k].push(performance.now() - a); if (i % 4 === 3) await new Promise((r) => setTimeout(r, 20)); } };
    await run('gather', (i) => echo.gather(i));
    await run('first', (i) => echo.paint(i, wide.left, wide.width, 2));
    await run('again', (i) => echo.paint(i, wide.left, wide.width, 2));
    await run('up', (i) => { echo.paint(i, wide.left, wide.width, 2); const a = performance.now(); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, echo.canvas); t.mip.push(performance.now() - a); });
    const s = (v) => { v = v.sort((a, b) => a - b); return `${v[v.length >> 1].toFixed(1)}/${v[Math.floor(v.length * .95)].toFixed(1)}/${v[v.length - 1].toFixed(1)}`; };
    return Object.fromEntries(Object.entries({ gather: t.gather, first: t.first, again: t.again, upload: t.mip }).map(([k, v]) => [k, s(v)]));
  }, +tile);
  console.log(engine, size, path, 'x' + rate, 'tile', tile, JSON.stringify(r));
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
