const { open } = require('./three.js');
const [engine = 'chromium', sizes = '1021x700,1100x720,1280x720,1280x800,1366x641,1366x768,1440x789,1440x900,1536x730,1536x864,1680x1050,1920x937,1920x1080,2560x1307,2560x1440,3440x1440', lang = ''] = process.argv.slice(2);
(async () => {
  const b = await open(engine);
  for (const size of sizes.split(',')) {
    const [w, h] = size.split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto((process.env.BASE || 'http://127.0.0.1:4820') + (lang ? '/' + lang : '') + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
    const lines = await p.evaluate(() => [...document.querySelectorAll('.words')].map((el) => {
      const h = el.querySelector('h1,h2'), out = []; let last = null;
      const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (n.parentElement.tagName === 'SMALL') continue; for (const m of n.data.matchAll(/\S+/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const y = Math.round(r.getBoundingClientRect().top); if (last === null || Math.abs(y - last) > 8) out.push(m[0]); else out[out.length - 1] += ' ' + m[0]; last = y; } }
      return out.join(' / ');
    }));
    console.log(size.padEnd(10), lines.join('   |   '));
    await p.close();
  }
  await b.close();
})();
