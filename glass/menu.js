const fs = require('fs'), { open } = require('../tools/three.js');
const [out, size = '390x844', path = '/opportunities/@1010', engine = 'chromium', base = 'http://127.0.0.1:4803'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), [p, y = '0'] = path.split('@'), K = +(process.env.K || 2);
const TIMES = (process.env.T || '0,48,96,160,240,340,480,900,-48,-96,-160,-240').split(',').map(Number);
(async () => {
  const browser = await open(engine), ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: K, bypassCSP: true, ...(engine === 'firefox' ? {} : { isMobile: w < 700 }) }), page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 700)));
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window), now = performance.now.bind(performance);
    let queue = [], held = false, clock = 0, id = 1e6;
    window.requestAnimationFrame = (f) => (held ? (queue.push(f), id++) : raf(f));
    performance.now = () => (held ? clock : now());
    window.__hold = () => { clock = now(); held = true; };
    window.__step = (ms) => { for (let left = ms; left > 0; left -= 8) { clock += Math.min(8, left); const q = queue; queue = []; for (const f of q) f(clock); } };
  });
  await page.route(/\/glass\.[0-9a-f]+\.js/, (r) => r.abort());
  await page.goto(base + p); await page.waitForTimeout(500);
  await page.addStyleTag({ content: fs.readFileSync(__dirname + '/bar.css', 'utf8') + '.menu-box,.langs-bar ul{background:none!important;box-shadow:none!important;color:#371a26!important}.bar .langs-bar .glass{display:none!important}' });
  await page.addScriptTag({ content: ['echo', 'lens', 'glass'].map((f) => fs.readFileSync(__dirname + '/' + f + '.js', 'utf8')).join('\n') + `;
    const host = document.querySelector('header.bar'), wide = innerWidth > 1020, details = host.querySelector(wide ? '.langs-bar' : '.menu'), panel = details.querySelector(wide ? 'ul' : '.menu-box'), button = details.querySelector('summary');
    const at = (el) => { const b = host.getBoundingClientRect(), r = el.getBoundingClientRect(); return { x: r.left - b.left, y: r.top - b.top, w: r.width, h: r.height }; };
    window.glass = createGlass(host, { words: [...document.querySelectorAll('.bar > .brand, .bar > .nav > a, .bar > details > summary')], menu: { up: 0, down: 430, show: (k, on, s) => { const t = Math.max(0, Math.min(1, on ? (k - .25) / .5 : (k - .7) / .3)), f = s.full; panel.style.opacity = t; panel.style.clipPath = k >= .999 ? '' : 'inset(' + [s.y - f.y, f.x + f.w - s.x - s.w, f.y + f.h - s.y - s.h, s.x - f.x].map((v) => Math.max(0, v + 3).toFixed(1) + 'px').join(' ') + ' round 24px)'; } } });
    window.openMenu = () => { details.open = true; panel.style.opacity = 0; const s = at(button); glass.grow({ ...s, x: s.x + 2, w: s.w - 4, y: s.y + 2, h: s.h - 4 }, at(panel)); };
    window.closeMenu = () => glass.fold(() => { details.open = false; });` });
  await page.evaluate((y) => scrollTo(0, y), +y); await page.waitForTimeout(1500);
  await page.evaluate(() => { __hold(); });
  const shots = [], clip = process.env.CLIP ? (([x, y, width, height]) => ({ x, y, width, height }))(process.env.CLIP.split(',').map(Number)) : { x: 0, y: 0, width: w, height: Math.min(h, 640) };
  let at = 0, closing = false;
  await page.evaluate(() => openMenu());
  for (const t of TIMES) {
    if (t < 0 && !closing) { closing = true; at = 0; await page.evaluate(() => closeMenu()); }
    await page.evaluate((ms) => __step(ms), Math.max(0, Math.abs(t) - at)); at = Math.abs(t);
    shots.push([t, (await page.screenshot({ clip })).toString('base64')]);
  }
  const each = Math.min(clip.width, +(process.env.EACH || 300)), cols = +(process.env.COLS || 4), sheet = await browser.newPage({ viewport: { width: cols * (each + 8) + 16, height: 200 }, deviceScaleFactor: 1 });
  await sheet.setContent('<body style="margin:8px;background:#223;color:#fff;font:12px Arial;display:flex;flex-wrap:wrap;gap:8px">' + shots.map(([t, s]) => `<div><p style="margin:0 0 2px">${t < 0 ? 'closing ' + -t : t} ms</p><img src="data:image/png;base64,${s}" style="width:${each}px;display:block"></div>`).join('') + '</body>');
  await sheet.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 });
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
