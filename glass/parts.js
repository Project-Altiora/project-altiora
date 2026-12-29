const fs = require('fs'), { open } = require('../tools/three.js');
const src = fs.readFileSync(__dirname + '/lens.js', 'utf8');
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('missing ' + a); return s.replace(a, b); };
const kinds = {
  full: (s) => s,
  'outside only': (s) => swap(s, 'if (cover <= 0.) return;', 'return;'),
  'no room': (s) => swap(s, 'ROOM = 30', 'ROOM = 1'),
  'middle only': (s) => swap(s, 'if (t > .985)', 'if (t > -1.)'),
  'no split': (s) => swap(s, 'if (u > .42 && calmer < .9)', 'if (u > 2.)'),
  'flat': (s) => swap(s, 'vec3 glass(vec2 p, vec3 f, float night) {', 'vec3 glass(vec2 p, vec3 f, float night) { return vec3(night);'),
  'at 2x': (s) => swap(s, 'most: 3', 'most: 2'),
};
(async () => {
  const browser = await open('chromium');
  for (const [name, f] of Object.entries(kinds)) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, bypassCSP: true, isMobile: true }), page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('ERR', name, String(e).slice(0, 300)));
    await page.goto('http://127.0.0.1:4803/opportunities/'); await page.waitForTimeout(400);
    await page.addStyleTag({ content: fs.readFileSync(__dirname + '/bar.css', 'utf8') });
    await page.addScriptTag({ content: fs.readFileSync(__dirname + '/echo.js', 'utf8') + f(src) + fs.readFileSync(__dirname + '/bar.js', 'utf8') + `;window.bar = createBar({ host: document.querySelector('header.bar'), words: [...document.querySelectorAll('.bar > .brand, .bar > details > summary')] });` });
    await page.evaluate(() => scrollTo(0, 1010)); await page.waitForTimeout(900);
    const r = await page.evaluate(() => { const L = bar.lens, gl = L.canvas.getContext('webgl2'), b = document.querySelector('header.bar').getBoundingClientRect(), box = { x: 0, y: 0, w: b.width, h: b.height, r: 27 }, one = new Uint8Array(4), v = []; for (let i = 0; i < 14; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); const t = performance.now(); L.draw(box); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); v.push(performance.now() - t); } return v.sort((a, b) => a - b)[7].toFixed(1); });
    console.log(name.padEnd(14), r, 'ms');
    await ctx.close();
  }
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
