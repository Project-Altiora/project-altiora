const { open } = require('./three.js');
const SIZES = (process.env.SIZES || '360x640,390x844,768x1024,844x390,1040x700,1440x900,1920x1080').split(','), LANGS = (process.env.LANGS || ',zh,hi,es,ar,fr,bn,pt,id,ur,ru').split(','), LOW = +(process.env.LOW || 4.5);
(async () => {
  const b = await open(process.env.ENGINE || 'chromium'); let n = 0, bad = 0, worst = 99;
  for (const lang of LANGS) for (const size of SIZES) {
    const [w, h] = size.split('x').map(Number), ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }), p = await ctx.newPage();
    await p.goto((process.env.BASE || 'http://127.0.0.1:4820') + '/' + (lang ? lang + '/' : ''), { waitUntil: 'domcontentloaded' });
    await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.querySelectorAll('.still img')].map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); })); });
    await p.addStyleTag({ content: '.bar,.dock,.skip,.lens{visibility:hidden!important}' });
    for (const scene of ['hero', 'health', 'knowledge', 'opportunity']) {
      const lines = await p.evaluate((scene) => { const s = document.querySelector('.scene.' + scene), top = s.getBoundingClientRect().top + scrollY; return { top, high: s.offsetHeight, list: [...s.querySelectorAll('h1 span,h2 small,h2 span,.plain,.answer,.sectors a,.way')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().width > 2).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { text: e.textContent.trim().slice(0, 30), color: getComputedStyle(e).color, boxes: [...r.getClientRects()].map((q) => [q.x, q.y + scrollY - top, q.width, q.height]) }; }) }; }, scene);
      await p.addStyleTag({ content: '.words{visibility:hidden!important}' });
      const shot = (await p.locator('.scene.' + scene).screenshot()).toString('base64');
      const found = await p.evaluate(async ([data, lines]) => {
        const image = new Image(), sheet = document.createElement('canvas'); image.src = 'data:image/png;base64,' + data; await image.decode(); [sheet.width, sheet.height] = [image.width, image.height];
        const pen = sheet.getContext('2d', { willReadFrequently: true }); pen.drawImage(image, 0, 0);
        const light = (r, g, b) => [r, g, b].map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((s, v, k) => s + v * [.2126, .7152, .0722][k], 0);
        return lines.map(({ text, color, boxes }) => { const ink = light(...color.match(/[\d.]+/g).map(Number)), seen = []; for (const [x, y, w, h] of boxes) { if (w < 2) continue; const d = pen.getImageData(x, y, w, h).data; for (let k = 0; k < d.length; k += 4) { const back = light(d[k], d[k + 1], d[k + 2]); seen.push((Math.max(back, ink) + .05) / (Math.min(back, ink) + .05)); } } return [text, +seen.sort((a, b) => a - b)[Math.floor(seen.length / 100)].toFixed(2), +(seen.filter((v) => v < 4.5).length / seen.length * 100).toFixed(1)]; });
      }, [shot, lines.list]);
      for (const [text, c, share] of found) { n++; worst = Math.min(worst, c); if (c < LOW) { bad++; console.log((lang || 'en').padEnd(3), size.padEnd(9), scene.padEnd(12), String(c).padEnd(6), share + ' %', text); } }
      await p.evaluate(() => document.head.lastElementChild.remove());
    }
    await ctx.close();
  }
  console.log('texts', n, 'below', LOW, ':', bad, 'worst', worst); await b.close();
})();
