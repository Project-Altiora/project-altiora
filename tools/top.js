const { chromium } = require('playwright');
const { studio } = require('/home/user/project-altiora/tools/stills.js');
const base = process.argv[2], sizes = (process.argv[3] || '390x664,390x844,360x640,430x740').split(',');
(async () => {
  const browser = await chromium.launch();
  const { page, close } = await studio();
  const rows = {};
  for (const size of sizes) {
    const [w, h] = size.split('x').map(Number), ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await ctx.newPage();
    await p.goto(base); await p.waitForTimeout(500);
    const got = await p.evaluate(() => {
      const u = 1080 / innerHeight, clear = {}, blocks = {};
      for (const n of ['health', 'knowledge', 'opportunity']) {
        const s = document.querySelector('.scene.' + n), b = s.querySelector('.words'), top = s.getBoundingClientRect().top;
        clear[n] = (b.offsetTop + b.offsetHeight) * u;
        blocks[n] = [...s.querySelectorAll('.words>:not(.ways),.ways>*')].map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.top - top, r.right, r.bottom - top].map((v) => v * u));
      }
      return { clear, low: { floor: 1080 - (innerHeight - document.querySelector('.hold').getBoundingClientRect().top) * u, blocks } };
    });
    rows[size] = await page.evaluate(([w, h, clear, low]) => {
      canvas.width = Math.round(w / 2); canvas.height = Math.round(h / 2);
      const pose = studio.direct(w * 1080 / h, clear, low), out = [], gl = film.gl;
      for (let p = 2; p <= 2.6; p += .02) {
        film.draw(pose(Math.min(3, p)), { width: w, height: h }, null);
        const W = canvas.width, H = canvas.height, hh = 20, d = new Uint8Array(W * hh * 4);
        gl.readPixels(0, H - 25, W, hh, gl.RGBA, gl.UNSIGNED_BYTE, d);
        const part = (from, to) => { let low = 9, high = 0; for (let j = 0; j < hh; j++) for (let i = from; i < to; i++) { const o = (j * W + i) * 4, y = [d[o], d[o + 1], d[o + 2]].map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((s, v, k) => s + v * [.2126, .7152, .0722][k], 0); low = Math.min(low, y); high = Math.max(high, y); } return [(.98 / (high + .05)).toFixed(1), ((low + .05) / .0667).toFixed(1)]; };
        out.push([p.toFixed(3), part(8, 104).join('|'), part(W - 104, W - 8).join('|')]);
      }
      return out;
    }, [w, h, got.clear, got.low]);
    await ctx.close();
  }
  for (let i = 0; i < rows[sizes[0]].length; i++) console.log(rows[sizes[0]][i][0], sizes.map((s) => rows[s][i].slice(1).join('/')).join('   '));
  await close(); await browser.close();
})();
