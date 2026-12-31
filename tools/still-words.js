const { open } = require('./three.js');
const [sizes = '1040x700,1280x800,1440x900,1600x1000,1920x1080,2560x1440', unit = '1600'] = process.argv.slice(2);
(async () => {
  const b = await open('chromium'), rows = { hero: {}, health: {}, knowledge: {}, opportunity: {} };
  for (const lang of ['', 'zh/', 'hi/', 'es/', 'ar/', 'fr/', 'bn/', 'pt/', 'id/', 'ur/', 'ru/']) {
    const ctx = await b.newContext({ viewport: { width: 1600, height: 1000 }, reducedMotion: 'reduce' }), p = await ctx.newPage();
    await p.goto('http://127.0.0.1:4820/' + lang, { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => document.fonts.ready);
    for (const size of sizes.split(',')) {
      const [w, h] = size.split('x').map(Number); await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(200);
      const got = await p.evaluate((unit) => Object.fromEntries(['hero', 'health', 'knowledge', 'opportunity'].map((n) => {
        const s = document.querySelector('.scene.' + n), still = s.querySelector('.still').getBoundingClientRect(), k = unit / innerWidth, rtl = document.dir === 'rtl', out = [];
        const walk = document.createTreeWalker(s.querySelector('.words'), NodeFilter.SHOW_TEXT);
        const add = (r) => { if (r.width > 1) out.push([rtl ? innerWidth - r.right : r.left, r.top - still.top, rtl ? innerWidth - r.left : r.right, r.bottom - still.top].map((v) => Math.round(v * k))); };
        for (let t = walk.nextNode(); t; t = walk.nextNode()) { if (!t.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(t); [...r.getClientRects()].forEach(add); }
        s.querySelectorAll('.solid').forEach((e) => add(e.getBoundingClientRect()));
        return [n, out];
      })), +unit);
      for (const n in got) for (const [x0, y0, x1, y1] of got[n]) for (let y = Math.floor(y0 / 20) * 20; y < y1; y += 20) { const r = rows[n][y] || (rows[n][y] = [1e9, 0, '']); r[0] = Math.min(r[0], x0); if (x1 > r[1]) { r[1] = x1; r[2] = (lang || 'en') + '@' + w; } }
    }
    await ctx.close();
  }
  for (const n in rows) { console.log(n); console.log('  ' + Object.keys(rows[n]).map(Number).sort((a, b) => a - b).map((y) => `${y}:${rows[n][y][0]}-${rows[n][y][1]}(${rows[n][y][2]})`).join('  ')); }
  await b.close();
})();
