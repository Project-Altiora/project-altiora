const { open } = require('./three.js'), fs = require('fs');
const [out, a, b2, x, y, w, h, k = '3'] = process.argv.slice(2);
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: 1 })).newPage();
  const img = (f) => `data:image/svg+xml;base64,${fs.readFileSync(f).toString('base64')}`;
  await p.setContent(`<body style="margin:0;background:#0b0a2a;color:#fff;font:12px sans-serif"><canvas id="c"></canvas></body>`);
  const worst = await p.evaluate(async ([A, B, x, y, w, h, k]) => {
    const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; }), [i, j] = await Promise.all([load(A), load(B)]);
    const c = document.getElementById('c'), g = c.getContext('2d'); c.width = w * k; c.height = h * k * 2 + 10;
    const paint = (im, at) => { g.save(); g.beginPath(); g.rect(0, at, w * k, h * k); g.clip(); g.drawImage(im, -x * k, at - y * k, im.width * k, im.height * k); g.restore(); };
    g.fillStyle = '#0b0a2a'; g.fillRect(0, 0, c.width, c.height); paint(i, 0); paint(j, h * k + 10);
    const one = document.createElement('canvas'), two = document.createElement('canvas'); let out = [];
    for (const [cv, im] of [[one, i], [two, j]]) { cv.width = im.width * 2; cv.height = im.height * 2; const q = cv.getContext('2d'); q.fillStyle = '#0b0a2a'; q.fillRect(0, 0, cv.width, cv.height); q.drawImage(im, 0, 0, cv.width, cv.height); out.push(q.getImageData(0, 0, cv.width, cv.height).data); }
    let sum = 0, most = 0, far = 0; for (let n = 0; n < out[0].length; n += 4) { const d = Math.abs(out[0][n] - out[1][n]); sum += d; most = Math.max(most, d); if (d > 90) far++; }
    return { mean: sum / (out[0].length / 4), most, over90: far / (out[0].length / 4) };
  }, [img(a), img(b2), +x, +y, +w, +h, +k]);
  console.log(worst);
  await (await p.$('#c')).screenshot({ path: out }); await b.close();
})();
