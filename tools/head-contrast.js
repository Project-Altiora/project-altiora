const { open } = require('./three.js');
const [engine = 'chromium', size = '1440x900', paths = '/', step = '143', mode = ''] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700, base = process.env.BASE || 'http://127.0.0.1:4820';
(async () => {
  const b = await open(engine), all = {};
  let looks = 0;
  for (const path of paths.split(',')) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, ...(mode === 'still' ? { reducedMotion: 'reduce' } : {}), ...(phone && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) })).newPage();
    await p.goto(base + path); await p.mouse.move(w / 2, h / 2); await p.mouse.move(w / 2 + 9, h / 2);
    await p.waitForFunction(() => document.querySelector('.glassy'), null, { timeout: 60000 }).catch(() => console.log('no glass', path));
    if (mode === 'film') await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 90000 });
    await p.waitForTimeout(900);
    await p.evaluate(() => { const s = document.createElement('style'); s.id = 'hide'; s.textContent = '.hush :is(.bar,.dock) *{color:#0000!important;stroke:#0000!important;-webkit-mask-image:none;text-decoration-color:#0000!important}.hush .logo{background:none!important}.hush .nav a::after{opacity:0}'; document.head.append(s); });
    const spots = mode === 'film' ? [0, 1, 2, 3] : await p.evaluate((step) => { const a = []; for (let y = 0; y <= document.documentElement.scrollHeight - innerHeight; y += step) a.push(y); return a; }, +step);
    for (const y of spots) {
      if (mode === 'film') await p.evaluate(async (x) => { for (let i = 0; i < 8; i++) { altioraStage.seek(x); await new Promise((r) => setTimeout(r, 50)); } }, y);
      else await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      await p.waitForTimeout(mode === 'film' ? 900 : 420);
      const words = await p.evaluate(() => {
        const out = [];
        for (const e of document.querySelectorAll('.bar .name, .bar .byline, .nav a, .langs-bar summary > *, .dock .place, .dock .word')) {
          const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(), s = getComputedStyle(e);
          if (e.matches('.sr-only') || (parseFloat((s.clipPath.match(/([\d.]+)px\)$|0(?:px)? ([\d.]+)px/) || []).slice(1).find(Boolean)) || 0) > r.width * .4 || !r.width || s.visibility === 'hidden' || +s.opacity < .5 || r.bottom < 0 || r.top > innerHeight) continue;
          out.push({ t: e.className && typeof e.className === 'string' ? e.className.split(' ')[0] || e.textContent : e.textContent.trim(), c: s.color, x: r.x, y: r.y + r.height * .18, w: r.width, h: r.height * .64, big: parseFloat(s.fontSize) >= 24 });
        }
        document.documentElement.classList.add('hush'); return out;
      });
      if (!words.length) { await p.evaluate(() => document.documentElement.classList.remove('hush')); continue; }
      await p.waitForTimeout(260);
      const top = Math.max(0, Math.floor(Math.min(...words.map((o) => o.y)) - 4)), low = Math.min(h, Math.ceil(Math.max(...words.map((o) => o.y + o.h)) + 4));
      const shot = (await p.screenshot({ clip: { x: 0, y: top, width: w, height: low - top } })).toString('base64');
      await p.evaluate(() => document.documentElement.classList.remove('hush'));
      const seen = await p.evaluate(async ([src, words, top]) => {
        const i = new Image(); i.src = 'data:image/png;base64,' + src; await i.decode();
        const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
        const lin = (v) => (v /= 255, v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), L = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
        return words.map((o) => {
          const m = o.c.match(/[\d.]+/g).map(Number), ink = L(m[0], m[1], m[2]), d = g.getImageData(Math.max(0, Math.round(o.x)), Math.max(0, Math.round(o.y - top)), Math.max(1, Math.round(o.w)), Math.max(1, Math.round(o.h))).data, list = [];
          for (let n = 0; n < d.length; n += 4) { const v = L(d[n], d[n + 1], d[n + 2]); list.push(v > ink ? (v + .05) / (ink + .05) : (ink + .05) / (v + .05)); }
          list.sort((a, b) => a - b); return { t: o.t, min: list[0], p5: list[Math.floor(list.length * .05)], mid: list[list.length >> 1], under: list.filter((v) => v < (o.big ? 3 : 4.5)).length / list.length };
        });
      }, [shot, words, top]);
      looks++;
      for (const s of seen) { const k = all[s.t] || (all[s.t] = { min: 99, p5: 99, under: 0, at: '' }); if (s.p5 < k.p5) Object.assign(k, { p5: s.p5, at: `${path}@${y}` }); k.min = Math.min(k.min, s.min); k.under = Math.max(k.under, s.under); }
    }
    await p.context().close();
  }
  console.log(engine, size, mode || 'pages', looks, 'looks');
  for (const [t, k] of Object.entries(all).sort((a, b) => a[1].p5 - b[1].p5).slice(0, 12)) console.log(`  ${k.p5.toFixed(2)} (lowest point ${k.min.toFixed(2)}, at most ${(100 * k.under).toFixed(0)} % of the box too weak) ${t} ${k.at}`);
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
