const fs = require('fs'), { open } = require('../tools/three.js');
const [out, name = 'letterform', xs = '0,.3,1,1.5,2,2.5,3', size = '1440x900', engine = 'chromium'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), K = +(process.env.K || 1);
(async () => {
  const browser = await open(engine), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700)));
  await page.goto(`http://127.0.0.1:4900/designs/${name}/`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
  const head = await page.evaluate(() => { const e = document.querySelector('header'); return e ? [e.className, e.outerHTML.slice(0, 500), getComputedStyle(e).position] : null; });
  if (process.env.SAY) console.log(JSON.stringify(head));
  await page.addStyleTag({ content: `header{position:fixed!important;z-index:9;left:${w < 700 ? 12 : 40}px!important;right:${w < 700 ? 12 : 40}px!important;top:${w < 700 ? 10 : 20}px!important;height:${w < 700 ? 54 : 62}px!important;width:auto!important;padding:0 26px!important;margin:0!important;display:flex;align-items:center;inset-inline:auto}[data-night]{color:#fff4e6!important}header *{transition:color .2s}` });
  await page.addScriptTag({ content: ['echo', 'lens', 'glass'].map((f) => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n') + `;
    { const host = document.querySelector('header'), canvas = document.querySelector('canvas'), gl = canvas.getContext('webgl2');
    const plan = () => { const { width: w, height: h } = host.getBoundingClientRect(), full = { x: 0, y: 0, w, h }; return { full, parts: [full] }; };
    window.glassy = createGlass(host, { lazy: true, plan, words: [...host.querySelectorAll('a,span,.logo')] });
    window.filmLens = createFilmLens(gl, host); glassy.attach(filmLens, () => {}); }` });
  const shots = [], clip = process.env.CLIP ? (([x, y, width, height]) => ({ x, y, width, height }))(process.env.CLIP.split(',').map(Number)) : undefined;
  for (const x of xs.split(',')) {
    await page.evaluate(async (x) => { for (let i = 0; i < 14; i++) { __seek(x); glassy.run(performance.now()); await new Promise((r) => setTimeout(r, 40)); } __seek(x); glassy.run(performance.now()); }, +x);
    await page.waitForTimeout(80);
    shots.push([x, (await page.screenshot({ clip })).toString('base64')]);
  }
  const each = +(process.env.EACH || 700), cols = +(process.env.COLS || 2), sheet = await browser.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">x=${t}</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 88 });
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
