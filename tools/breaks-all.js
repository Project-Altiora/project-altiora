const { open } = require('./three.js');
const SIZES = (process.env.SIZES || '360x640,360x800,390x664,390x844,430x932,768x1024,844x390,1024x768,1280x720,1366x641,1440x789,1440x900,1536x864,1920x937,1920x1080,2560x1440').split(','), LANGS = (process.argv[2] || ',zh,hi,es,ar,fr,bn,pt,id,ur,ru').split(',');
(async () => {
  const b = await open('chromium');
  for (const lang of LANGS) {
    const seen = [new Map(), new Map(), new Map(), new Map()];
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    await p.goto((process.env.BASE || 'http://127.0.0.1:4820') + (lang ? '/' + lang : '') + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => document.fonts.ready);
    for (const size of SIZES) {
      const [w, h] = size.split('x').map(Number);
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(350);
      const r = await p.evaluate(() => [document.documentElement.classList.contains('film'), ...[...document.querySelectorAll('.scene .words[data-stage]:not(.pale)')].map((el) => {
        const h = el.querySelector('h1,h2'), out = []; let last = null;
        const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
        for (let n = walk.nextNode(); n; n = walk.nextNode()) { if (n.parentElement.closest('small')) continue; for (const m of n.data.matchAll(/[^\s]+/g)) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const y = Math.round(r.getBoundingClientRect().top); if (last === null || Math.abs(y - last) > 8) out.push(m[0]); else out[out.length - 1] += ' ' + m[0]; last = y; } }
        return out.join(' / ') + '  ·' + (+el.style.getPropertyValue('--s') || 1);
      })]);
      const film = r.shift();
      r.forEach((t, i) => { const [k, s] = t.split('  ·'); if (!seen[i].has(k)) seen[i].set(k, []); seen[i].get(k).push(size + (s === '1' ? '' : '@' + s) + (film ? '' : '!')); });
    }
    console.log('\n=== ' + (lang || 'en'));
    seen.forEach((m, i) => { console.log(['opening', 'health', 'knowledge', 'opportunity'][i]); for (const [k, v] of m) console.log('   ' + k + '\n        ' + v.join(' ')); });
    await p.close();
  }
  await b.close();
})();
