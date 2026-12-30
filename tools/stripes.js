const { open } = require('./three.js'), fs = require('fs'), { execFileSync } = require('child_process');
const [size = '1440x900', ...cases] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700, S = '/tmp/claude-0/s/060437587266/scratchpad', dir = S + '/pattern';
(async () => {
  const b = await open('chromium');
  for (const c of cases) {
    const [name, base, path, scroll, js, ms = '1700', before = ''] = c.split('|'), port = 'http://127.0.0.1:' + base;
    const p = await (await b.newContext({ viewport: { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true } : {}) })).newPage();
    p.on('pageerror', (e) => console.log('error', String(e).slice(0, 300)));
    for (const f of fs.readdirSync(dir)) if (f.startsWith(`${name}-${w}-`)) fs.unlinkSync(dir + '/' + f);
    await p.goto(port + path); await p.mouse.move(w / 2, h * .8); await p.mouse.move(w / 2 + 4, h * .8);
    await p.waitForFunction(() => window.altioraPassage !== undefined, null, { timeout: 15000 }).catch(() => {});
    await p.evaluate((y) => { if (/^\d/.test(y)) scrollTo({ top: +y, behavior: 'instant' }); else document.querySelector(y).scrollIntoView({ block: 'center', behavior: 'instant' }); }, scroll); await p.waitForTimeout(2300);
    if (process.env.NOTEXT) await p.evaluate(() => { const t = new CSSStyleSheet(); t.replaceSync('*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important}'); document.adoptedStyleSheets = [t]; });
    if (before) { await p.evaluate(before); await p.waitForTimeout(1500); }
    await p.screenshot({ path: `${dir}/${name}-${w}--1.png` });
    if (js) {
      const cdp = await p.context().newCDPSession(p), shots = [];
      cdp.on('Page.screencastFrame', (f) => { shots.push([f.metadata.timestamp * 1000, f.data]); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
      await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 }); await p.waitForTimeout(150);
      const t0 = await p.evaluate((js) => { const t = Date.now(); (0, eval)(js); return t; }, js); await p.waitForTimeout(+ms); await cdp.send('Page.stopScreencast');
      for (const [t, d] of shots) if (t >= t0) fs.writeFileSync(`${dir}/${name}-${w}-${Math.round(t - t0)}.png`, Buffer.from(d, 'base64'));
    }
    await p.close();
    const got = execFileSync(S + '/venv/bin/python', [S + '/tools/pattern.py', name, String(w)], { encoding: 'utf8' }).trim().split('\n').map((l) => [parseFloat(l), +/striped\s+(\d+)%/.exec(l)[1]]);
    const top = Math.max(...got.map((g) => g[1]));
    console.log(`${size} ${name}: at rest ${got[0][1]}%${got.length > 1 ? `, most in the move ${top}% (at ${got.find((g) => g[1] === top)[0]} ms), ${got.length - 1} frames, over 25%: ${got.filter((g) => g[1] > 25).map((g) => g[0] + ':' + g[1]).join(' ') || 'none'}` : ''}`);
  }
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
