const { open } = require('./three.js');
const mount = async (page, base, path) => {
  await page.goto(base + path);
  await page.waitForTimeout(250);
  await page.evaluate(() => { dispatchEvent(new Event('scroll')); Object.defineProperty(window, 'head', { get: () => window.altioraHeader }); });
  await page.waitForFunction(() => !!window.altioraHeader, null, { timeout: 15000 });
};
const [engine = 'chromium', base = 'http://127.0.0.1:4820'] = process.argv.slice(2);
let bad = 0, count = 0;
const ok = (name, value, more = '') => { count++; if (!value) bad++; console.log((value ? 'ok   ' : 'FAIL ') + name + (value ? '' : ' ' + JSON.stringify(more))); };
(async () => {
  const browser = await open(engine);
  const visit = async (w, h, path = '/about/', extra = {}) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, bypassCSP: true, ...(engine === 'firefox' ? {} : { hasTouch: w < 700, isMobile: w < 700 }), ...extra }), page = await ctx.newPage();
    page.on('framenavigated', (f) => { if (page.__in) console.log('NAV', f.url()); }); page.on('pageerror', (e) => { bad++; console.log('ERR', String(e).slice(0, 500)); });
    await mount(page, base, path, { options: '{ go: (i, a) => (went.push(a.textContent.trim()), true) }' });
    await page.evaluate(() => document.querySelector('main').addEventListener('click', (e) => e.preventDefault()));
    await page.waitForTimeout(500);
    page.__in = true;
    return page;
  };
  const state = (page, sel) => page.evaluate((sel) => { const d = document.querySelector(sel), p = d.querySelector('.menu-box, ul'), r = p.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { open: d.open, going: d.classList.contains('going'), opacity: +getComputedStyle(p).opacity, clip: p.style.clipPath, inert: p.inert, three: !!head.glass.shapes.three, reach: d.open && p.contains(at), focus: document.activeElement.tagName + '.' + document.activeElement.className, box: [r.left, r.top, r.right, r.bottom].map(Math.round) }; }, sel);
  const calm = (page, sel, on) => page.waitForFunction(([sel, on]) => { const d = document.querySelector(sel), p = d.querySelector('.menu-box, ul'); return on ? d.open && !d.classList.contains('going') && !p.style.clipPath && +getComputedStyle(p).opacity === 1 : !d.open && !head.glass.shapes.three; }, [sel, on], { timeout: 20000 }).catch(() => {});
  const full = (s) => s.open && !s.going && s.opacity === 1 && !s.clip && !s.inert && s.reach, gone = (s) => !s.open && !s.going && !s.three && !s.inert;
  for (const [w, h, sel] of [[1440, 900, '.langs-bar'], [768, 1024, '.menu'], [390, 844, '.menu'], [844, 390, '.menu']]) {
    const say = `${w}x${h}`, page = await visit(w, h), button = page.locator(sel + ' > summary');
    const press = () => button.click({ position: { x: 20, y: 20 } });
    await press(); await calm(page, sel, true); let s = await state(page, sel); ok(say + ' a press opens the menu', full(s), s);
    ok(say + ' the menu stays inside the window', s.box[0] >= 0 && s.box[1] >= 0 && s.box[2] <= w && s.box[3] <= h, s.box);
    await press(); await page.waitForTimeout(60); s = await state(page, sel); ok(say + ' a second press starts closing', s.going && s.inert, s);
    await calm(page, sel, false); s = await state(page, sel); ok(say + ' and it is gone', gone(s), s);
    await press(); await calm(page, sel, true); await page.keyboard.press('Escape'); await calm(page, sel, false); s = await state(page, sel); ok(say + ' Escape closes it, the button has the focus', gone(s) && s.focus.startsWith('SUMMARY'), s);
    await page.keyboard.press('Enter'); await calm(page, sel, true); s = await state(page, sel); ok(say + ' Enter opens it', full(s), s);
    await page.mouse.click(...(sel === '.menu' ? [w < 700 ? w / 2 - 30 : 6, h < 500 ? 200 : 130] : [w / 2 - 30, h - 40])); await calm(page, sel, false); s = await state(page, sel); ok(say + ' a press outside closes it', gone(s), s);
    await press(); await page.waitForTimeout(50); await press(); await page.waitForTimeout(40); await press(); await calm(page, sel, true); s = await state(page, sel); ok(say + ' three quick presses leave it open', full(s), s);
    await press(); await page.waitForTimeout(80); await press(); await calm(page, sel, true); s = await state(page, sel); ok(say + ' pressed again while closing it opens again', full(s), s);
    await page.evaluate((sel) => { const a = document.querySelector(sel + ' a'); a.addEventListener('click', (e) => { e.preventDefault(); window.pressed = true; }); }, sel);
    await page.locator(sel + ' a').first().click(); await calm(page, sel, false); s = await state(page, sel); ok(say + ' a press on a link works and closes it', gone(s) && await page.evaluate(() => window.pressed), s);
    await button.focus(); await page.keyboard.press('Space'); await calm(page, sel, true); await page.keyboard.press('Tab'); s = await state(page, sel); if (engine !== 'webkit') ok(say + ' Tab goes to the first link', (s.focus.startsWith('A') || (engine === 'firefox' && s.focus === 'NAV.menu-box')) && full(s), s);
    await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await calm(page, sel, false); s = await state(page, sel); ok(say + ' it closes when the focus leaves', gone(s), s);
    await page.evaluate((sel) => { document.querySelector(sel).open = true; }, sel); await calm(page, sel, true); await page.waitForFunction(() => !!head.glass.shapes.three, null, { timeout: 1500 }).catch(() => {}); s = await state(page, sel); ok(say + ' opened by the browser itself it is there at once', full(s) && s.three, s);
    if (sel === '.menu') { await page.setViewportSize({ width: w + 40, height: h + 60 }); await page.waitForTimeout(700); s = await state(page, sel); const fit = await page.evaluate(() => { const t = head.glass.shapes.three, p = document.querySelector('.menu-box').getBoundingClientRect(), b = document.querySelector('.dock').getBoundingClientRect(); return t && Math.abs(b.top + t.y - p.top) < 1.5 && Math.abs(t.h - p.height) < 1.5 && Math.abs(t.w - p.width) < 1.5 && Math.abs(b.left + t.x - p.left) < 1.5; }); ok(say + ' another window size leaves it open and fitting', full(s) && fit, { s, fit }); }
    await page.setViewportSize(sel === '.menu' ? { width: 1200, height: 800 } : { width: 390, height: 844 }); await page.waitForTimeout(700); s = await state(page, sel); ok(say + ' the other layout closes it', gone(s), s);
    ok(say + ' one canvas and one sun after that', await page.evaluate(() => document.querySelectorAll('.sky').length === 1 && document.querySelectorAll('header.bar canvas.lens, .dock canvas.lens').length === 1), await page.evaluate(() => [document.querySelectorAll('.sky').length, [...document.querySelectorAll('header.bar canvas')].map((c) => c.className)]));
    await page.context().close();
  }
  { const page = await visit(390, 844), b = page.locator('.menu > summary'); await b.click({ position: { x: 300, y: 20 } }); await calm(page, '.menu', true); const one = await state(page, '.menu'); await page.locator('.langs-box > summary').click(); await page.waitForTimeout(1200); const two = await state(page, '.menu'), shape = await page.evaluate(() => { const s = head.glass.shapes.three; return s && [s.y, s.h].map(Math.round); }); ok('the glass grows with the language list', full(two) && two.box[1] < one.box[1] && Math.abs(shape[1] - (two.box[3] - two.box[1])) < 2, { one, two, shape }); await page.context().close(); }
  { const page = await visit(390, 844, '/about/', { reducedMotion: 'reduce' }), b = page.locator('.menu > summary'); await b.click({ position: { x: 300, y: 20 } }); await page.waitForTimeout(60); let s = await state(page, '.menu'); ok('with less motion the menu is there at once', full(s), s); await b.click({ position: { x: 300, y: 20 } }); await page.waitForTimeout(60); s = await state(page, '.menu'); ok('and gone at once', gone(s), s); await page.context().close(); }
  if (engine === 'chromium') { const page = await visit(390, 844, '/about/', { contrast: 'more' }), b = page.locator('.menu > summary'); await b.click({ position: { x: 300, y: 20 } }); await page.waitForTimeout(60); const s = await state(page, '.menu'); ok('more contrast: a plain menu without glass', s.open && s.opacity === 1 && !s.three && !(await page.evaluate(() => head.glass.lens)), s); await b.click({ position: { x: 300, y: 20 } }); ok('and it closes', !(await state(page, '.menu')).open); await page.context().close(); }
  { const page = await visit(1440, 900); await page.evaluate(() => { head.glass.lens.canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); }); await page.waitForTimeout(300); const s0 = await page.evaluate(() => ({ lens: !!head.glass.lens, glassy: document.querySelector('header.bar').classList.contains('glassy') })); await page.locator('.langs-bar > summary').click({ position: { x: 10, y: 10 } }); const s = await state(page, '.langs-bar'); ok('a lost picture leaves a plain bar with a working menu', !s0.lens && !s0.glassy && s.open && s.opacity === 1, { s0, s }); await page.locator('.langs-bar > summary').click({ position: { x: 10, y: 10 } }); await page.waitForTimeout(1600); ok('and the glass comes back by itself', await page.evaluate(() => !!head.glass.lens && document.querySelectorAll('header.bar canvas.lens').length === 1)); await page.evaluate(() => { document.querySelector('.langs-bar > summary').click(); return new Promise((r) => setTimeout(() => { head.glass.lens.canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(); r(); }, 60)); }); await page.waitForTimeout(400); const s1 = await state(page, '.langs-bar'); ok('a picture lost while the menu opens leaves it open and whole', s1.open && s1.opacity === 1 && !s1.clip && !s1.three, s1); await page.context().close(); }
  console.log(engine, bad ? bad + ' of ' + count + ' BAD' : 'all ' + count + ' fine');
  await browser.close();
})().catch((e) => { console.log('FAILED', String(e).slice(0, 1500)); process.exit(1); });
