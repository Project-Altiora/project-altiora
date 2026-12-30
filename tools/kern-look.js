const { open } = require('./three.js'), fs = require('fs');
const S = '/tmp/claude-0/s/060437587266/scratchpad/', b64 = (f) => fs.readFileSync(f).toString('base64');
const lines = ['Programmes, scholarships, competitions, internships, courses and volunteering.', 'To Yale: A free physics competition for high school teams worldwide.', 'Where you live. Age limits not stated. WAVE, Türkiye, Télécharger la version', 'Avaliação, você não precisa pagar taxas. ¿Qué cuesta? “Why, Yes.”', 'Tyler Kowalski (Warszawa), P. Fyodor, Vaughn & Wójcik, L’Avenir', 'Go to the official application 12 March 2027, 23:59 (Zurich time)'];
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 2 })).newPage();
  await p.setContent(`<style>@font-face{font-family:A;src:url(data:font/woff2;base64,${b64(S + 'fontwork/before/instrument-sans-variable.woff2')});font-weight:400 700}@font-face{font-family:B;src:url(data:font/woff2;base64,${b64('/home/user/project-altiora/src/media/fonts/instrument-sans-variable.woff2')});font-weight:400 700}body{margin:14px;background:#f6ecdc;color:#1d155c;font-size:17px}p{margin:0 0 3px;white-space:nowrap}span{display:inline-block}div{margin-bottom:12px}</style><main></main>`);
  const out = await p.evaluate(async (lines) => {
    const rows = [];
    await document.fonts.load('400 17px A'); await document.fonts.load('400 17px B');
    for (const w of [400, 540, 650, 700]) for (const t of lines) {
      const d = document.createElement('div'); d.style.fontWeight = w;
      d.innerHTML = ['A', 'B'].map((f) => `<p style="font-family:${f}"><span></span></p>`).join(''); d.querySelectorAll('span').forEach((s) => { s.textContent = t; });
      document.querySelector('main').append(d);
      const [x, y] = [...d.querySelectorAll('span')].map((s) => s.getBoundingClientRect().width);
      rows.push([w, +x.toFixed(2), +(y - x).toFixed(2), t.slice(0, 30)]);
    }
    return rows;
  }, lines);
  for (const r of out) console.log(r.join('  '));
  await p.screenshot({ path: S + 'fontwork/kern-look.png', clip: { x: 0, y: 0, width: 760, height: 640 } });
  await b.close();
})();
