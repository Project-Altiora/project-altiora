const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [out, sharp = '6', only = ''] = process.argv.slice(2);
const PRINTS = [
  { name: 'person', x: 1, view: [360, 640], cut: [0, 118, 360, 480], calm: [[18, 132, 324, 118]] },
  { name: 'wave', x: 0.52, view: [360, 540], cut: [0, 0, 360, 480], calm: [[18, 14, 324, 130]] },
  { name: 'mountain', x: 2, view: [360, 480], cut: [0, 0, 360, 480], calm: [[18, 14, 324, 150]] },
  { name: 'earth', x: 3, view: [360, 480], cut: [0, 0, 360, 480], calm: [[18, 14, 324, 150]] },
];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const { name, x, view: [width, height], cut, calm } of PRINTS) {
    if (!name.includes(only)) continue;
    const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: +sharp }), p = await c.newPage();
    await p.route('**/*', async (r) => {
      if (r.request().resourceType() !== 'document') return r.continue();
      const f = await r.fetch(); let t = await f.text();
      const block = calm.map(([l, t2, w, h]) => `<p style="left:${l}px;top:${t2}px;width:${w}px;height:${h}px">${'M'.repeat(Math.ceil(w / 10) * Math.ceil(h / 20))}</p>`).join('');
      t = t.replace(/(<div class="words" data-stage="\d">)[\s\S]*?(<\/div>)/g, (all, o, z) => o + block + z).replace('</head>', '<style>.bar{display:none!important}.words{visibility:hidden}.words p{position:fixed;margin:0;overflow:hidden;font:20px/20px monospace;word-break:break-all;max-width:none!important}</style></head>');
      return r.fulfill({ response: f, body: t });
    });
    await p.goto('http://127.0.0.1:4820/'); await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 60000 });
    const data = await p.evaluate(([x, cut, k]) => {
      if (x % 1) altioraStage.state.talk = [1, 0, 0, 0];
      const c = document.querySelector('.picture'); altioraStage.state.ratio = k; altioraStage.seek(x); altioraStage.seek(x);
      const s = document.createElement('canvas'), r = c.width / innerWidth; [s.width, s.height] = [cut[2] * r, cut[3] * r];
      s.getContext('2d').drawImage(c, ...cut.map((v) => v * r), 0, 0, s.width, s.height); return [c.width, c.height, r, s.toDataURL('image/png')];
    }, [x, cut, +sharp]);
    console.log(name, data.slice(0, 3)); fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(data[3].split(',')[1], 'base64')); await c.close();
  }
  await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
