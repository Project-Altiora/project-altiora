const { open } = require('./three.js');
const [engine = 'chromium', only = ''] = process.argv.slice(2), base = 'http://127.0.0.1:4910/preview/';
(async () => {
  const b = await open(engine);
  for (const name of ['engraving', 'letters', 'one-take', 'paperweight']) {
    if (only && name !== only) continue;
    for (const [w, h] of [[1440, 900], [390, 664]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, ...(engine === 'firefox' ? {} : { hasTouch: w < 700, isMobile: w < 700 }) }), p = await ctx.newPage(), asked = [], bad = [];
      p.on('request', (r) => { if (!/^(data|blob):/.test(r.url())) asked.push(r.url().replace(base, '')); });
      p.on('pageerror', (e) => bad.push(String(e).slice(0, 300)));
      p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 300)); });
      const t0 = Date.now();
      await p.goto(base + name + '.html');
      const ready = await p.waitForFunction(() => window.__ready === true, null, { timeout: 60000 }).then(() => true, () => false);
      const t1 = Date.now();
      for (let i = 0; i < 3; i++) { await p.keyboard.press('ArrowDown'); await p.waitForTimeout(3500); }
      const shown = await p.evaluate(() => [...document.querySelectorAll('[data-stage]')].filter((e) => e.matches('section,.words,.note') && +getComputedStyle(e).opacity > .9).map((e) => e.dataset.stage).join());
      await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/preview-shots/${engine}-${name}-${w}.jpg`, type: 'jpeg', quality: 80 });
      console.log(engine, name, w, ready ? 'ready in ' + (t1 - t0) + ' ms' : 'NOT READY', 'words shown:', shown, 'requests:', asked.length, asked.slice(1, 5), bad.length ? bad : '');
      await ctx.close();
    }
  }
  await b.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 900)); process.exit(1); });
