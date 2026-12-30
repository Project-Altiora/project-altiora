const { open } = require('./three.js'), { execFileSync } = require('child_process'), fs = require('fs');
const [out, size = '1440x900', from = '/programmes/', link = '.programme-link', engine = 'webkit', base = 'http://127.0.0.1:4820'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const S = '/tmp/claude-0/s/060437587266/scratchpad/', FF = S + 'venv/lib/python3.13/site-packages/imageio_ffmpeg/binaries/ffmpeg-linux-x86_64-v9.0.2';
const phone = w < 700, AFTER = +(process.env.AFTER || 1400), SECOND = process.env.SECOND, AT = +(process.env.AT || 1500), EACH = +(process.env.EACH || (phone ? 230 : 470)), COLS = +(process.env.COLS || (phone ? 7 : 4)), STEP = +(process.env.STEP || 2);
(async () => {
  const b = await open(engine), dir = fs.mkdtempSync(S + 'runs/vid-'), ctx = await b.newContext({ viewport: { width: w, height: h }, recordVideo: { dir, size: { width: w, height: h } }, ...(phone && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage(), t0 = Date.now();
  p.on('pageerror', (e) => console.log('error', e.stack.slice(0, 500)));
  await p.goto(base + from);
  await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5);
  await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 40000 });
  if (await p.evaluate(() => !!document.querySelector('.film .stage'))) await p.waitForFunction(() => document.querySelector('.drawn') && altioraStage.ready, null, { timeout: 90000 });
  if (process.env.CARDS) { await p.evaluate(() => altioraStage.lift()); await p.waitForFunction(() => altioraStage.motion.x === 4 && document.documentElement.classList.contains('lifted'), null, { timeout: 60000 }); await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), process.env.CARDS); await p.waitForTimeout(700); }
  if (process.env.SCROLL) await p.evaluate((y) => scrollTo({ top: +y, behavior: 'instant' }), process.env.SCROLL);
  await p.waitForTimeout(700);
  await p.evaluate((s) => document.querySelector(s).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), link); await p.waitForTimeout(110);
  const at = Date.now() - t0;
  await p.evaluate((s) => document.querySelector(s).click(), link);
  if (SECOND) { await p.waitForTimeout(AT); await p.evaluate((s) => { if (s === 'back') history.back(); else document.querySelector(s).click(); }, SECOND); }
  await p.waitForTimeout(AFTER);
  console.log(engine, await p.evaluate(() => [location.pathname + location.hash, altioraPassage.cloud.state, altioraPassage.ways.map((w) => w.state).join(), scrollY].join(' | ')));
  await ctx.close();
  const film = dir + '/' + fs.readdirSync(dir)[0], total = at + (SECOND ? AT : 0) + AFTER, from0 = Math.max(0, (at + (SECOND ? AT : 0) - 80) / 1000);
  execFileSync(FF, ['-v', 'error', '-i', film, '-ss', String(from0), '-t', String((AFTER + 80) / 1000), '-vf', `select=not(mod(n\\,${STEP})),scale=${EACH * 2}:-1`, '-fps_mode', 'passthrough', dir + '/f-%03d.png']);
  const all = fs.readdirSync(dir).filter((f) => f.endsWith('.png')).sort().slice(0, +(process.env.MANY || 24));
  const q = await (await b.newContext({ viewport: { width: COLS * (EACH + 6) + 6, height: 100 } })).newPage();
  await q.setContent(`<body style="margin:4px;background:#222;color:#fff;font:12px Arial;display:grid;grid-template-columns:repeat(${COLS},${EACH}px);gap:6px">` + all.map((f, i) => `<div>${i * STEP * 40 - 80} ms<img src="data:image/png;base64,${fs.readFileSync(dir + '/' + f).toString('base64')}" style="display:block;width:100%"></div>`).join('') + '</body>');
  await q.evaluate(() => Promise.all([...document.images].map((i) => i.decode()))); await q.waitForTimeout(200);
  await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 86 });
  if (process.env.RAW) { fs.rmSync(process.env.RAW, { recursive: true, force: true }); fs.renameSync(dir, process.env.RAW); } else fs.rmSync(dir, { recursive: true });
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 600)); process.exit(1); });
