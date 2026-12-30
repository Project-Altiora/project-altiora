const { open } = require('./three.js');
const [engine = 'chromium', size = '1440x900'] = process.argv.slice(2), [w, h] = size.split('x').map(Number), phone = w < 700;
const base = process.env.BASE || 'http://127.0.0.1:4807', only = (process.env.ONLY || '').split(',').filter(Boolean);
let good = 0, bad = 0;
const say = (ok, what, more = '') => { ok ? good++ : bad++; console.log((ok ? 'ok   ' : 'BAD  ') + what + (more === '' ? '' : '  ' + (typeof more === 'string' ? more : JSON.stringify(more)))); };
(async () => {
  const b = await open(engine), ctx = await b.newContext({ viewport: { width: w, height: h }, ...(phone && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}) });
  const fresh = async (path, wait = 1300) => { const p = await ctx.newPage(); p.faults = []; p.on('pageerror', (e) => { p.faults.push(String(e.stack || e).slice(0, 400)); console.log('PAGE ERROR', String(e.stack || e).slice(0, 600)); }); await p.goto(base + path); await p.waitForTimeout(wait); return p; };
  const state = (p) => p.evaluate(() => ({ open: !!document.querySelector('dialog.profile[open]'), full: !!document.querySelector('dialog.profile.full'), name: (document.querySelector('dialog.profile h2') || {}).textContent, at: location.pathname + location.hash, hidden: [...document.querySelectorAll('.avatar,.faces img,.faces b')].filter((a) => a.style.visibility).length, focus: document.activeElement.className || document.activeElement.localName, y: Math.round(scrollY), len: history.length, h1: (document.querySelector('h1') || {}).textContent }));
  const run = async (name, f) => { if (only.length && !only.includes(name)) return; console.log('--', name); try { await f(); } catch (e) { say(false, name + ' stopped', String(e.message).slice(0, 300)); } };
  const tap = async (p, sel, n = 0) => { const at = await p.evaluate(([s, n]) => { const el = document.querySelectorAll(s)[n]; el.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + Math.min(b.height / 2, 40)]; }, [sel, n]); await p.waitForTimeout(350); if (phone && engine !== 'firefox') await p.touchscreen.tap(...at); else await p.mouse.click(...at); };
  await run('open', async () => {
    const p = await fresh('/team/'), before = await state(p);
    await tap(p, '.profile-link', 5); await p.waitForTimeout(1300);
    let s = await state(p); say(s.open && s.full && s.name === 'Elif' && s.hidden === 0 && s.len === before.len + 1 && /profile-close/.test(s.focus), 'a press opens the person', s);
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(900); s = await state(p); say(s.name === 'Farid' && /synthetic-06/.test(s.at) && s.len === before.len + 1, 'arrow key: the next person', s);
    await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(1000); s = await state(p); say(s.name === 'Daniel', 'two quick presses back: two people', s.name);
    await p.click('.profile-next'); await p.waitForTimeout(900); s = await state(p); say(s.name === 'Elif', 'the Next button', s.name);
    await p.click('.profile-prev'); await p.waitForTimeout(900); s = await state(p); say(s.name === 'Daniel', 'the Previous button', s.name);
    await p.keyboard.press('Escape'); await p.waitForTimeout(1200); s = await state(p); say(!s.open && s.at === '/team/' && s.hidden === 0 && s.focus === 'profile-link', 'Escape closes, the address is clean, focus is back', s);
    const who = await p.evaluate(() => document.activeElement.closest('.member').id); say(who === 'synthetic-04', 'focus stands on the person last seen', who);
    await p.goForward(); await p.waitForTimeout(1200); s = await state(p); say(s.open && s.name === 'Daniel', 'Forward opens them again', s);
    await p.goBack(); await p.waitForTimeout(1200); s = await state(p); say(!s.open && s.at === '/team/' && s.hidden === 0, 'Back closes', s);
    say(!p.faults.length, 'no page error'); await p.close();
  });
  await run('quick', async () => {
    const p = await fresh('/team/');
    await tap(p, '.profile-link', 5); await p.waitForTimeout(160); await p.keyboard.press('Escape'); await p.waitForTimeout(1100);
    let s = await state(p); say(!s.open && s.hidden === 0 && s.at === '/team/', 'closed while still opening', s);
    await tap(p, '.profile-link', 5); await p.waitForTimeout(1000); await p.keyboard.press('Escape'); await p.waitForTimeout(140); await p.goForward(); await p.waitForTimeout(1300);
    s = await state(p); say(s.open && s.full && s.name === 'Elif' && s.hidden === 0, 'opened again while closing', s);
    await p.keyboard.press('Escape'); await p.waitForTimeout(120); await tap(p, '.profile-link', 2); await p.waitForTimeout(1400); s = await state(p);
    say(s.hidden === 0, 'a press during the closing leaves nothing hidden', s); 
    for (let i = 0; i < 6; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(90); }
    await p.waitForTimeout(1200); s = await state(p); say(!s.open && s.hidden === 0, 'Escape again and again', s);
    say(!p.faults.length, 'no page error'); await p.close();
  });
  await run('link', async () => {
    const p = await fresh('/team/#synthetic-07'); let s = await state(p); say(s.open && s.full && s.name === 'Grace', 'a link to one person opens them', s);
    await p.click('.profile-close'); await p.waitForTimeout(1200); s = await state(p); say(!s.open && s.at === '/team/' && s.hidden === 0, 'Close leaves the page without the hash', s);
    await p.evaluate(() => { location.hash = '#synthetic-03'; }); await p.waitForTimeout(1200); s = await state(p); say(s.open && s.name === 'Carla', 'a new hash opens that person', s);
    await p.evaluate(() => { location.hash = '#synthetic-08'; }); await p.waitForTimeout(1200); s = await state(p); say(s.open && s.name === 'Hana', 'another hash turns to that person', s);
    say(!p.faults.length, 'no page error'); await p.close();
  });
  const elsewhere = async (path, sel, name) => {
    const p = await fresh(path, 1800); await p.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center', behavior: 'instant' }), sel); await p.waitForTimeout(1500);
    const before = await state(p), told = await p.evaluate(() => !!window.altioraPerson); say(told, name + ': the script came when the faces came near');
    await tap(p, sel, 1); await p.waitForTimeout(1500); let s = await state(p); say(s.open && s.full && s.h1 === before.h1 && /team\/#/.test(s.at) && s.hidden === 0, name + ': the person opens over the page', s);
    const got = await p.evaluate(() => ({ text: document.querySelector('.profile-text').textContent.length, next: document.querySelector('.profile-next').textContent, close: document.querySelector('.profile-close').getAttribute('aria-label') })); say(got.text > 60, name + ': with their words', got);
    await p.click('.profile-next'); await p.waitForTimeout(900); const then = await state(p); say(then.name !== s.name, name + ': Next', then.name);
    await p.click('.profile-close'); await p.waitForTimeout(1300); s = await state(p); say(!s.open && s.at === before.at && s.hidden === 0 && s.h1 === before.h1, name + ': closes back into the page', s);
    await tap(p, sel, 0); await p.waitForTimeout(1300); await p.reload(); await p.waitForTimeout(1600); s = await state(p); say(s.open && /team\/#/.test(s.at), name + ': a reload shows the same person on the Team page', s);
    say(!p.faults.length, 'no page error'); await p.close();
  };
  await run('home', () => elsewhere('/', '.faces a', 'home'));
  await run('programme', async () => { if (process.env.PROG) await elsewhere(process.env.PROG, '.people a', 'programme'); });
  await run('swipe', async () => {
    if (!phone || engine !== 'chromium') return;
    const p = await fresh('/team/'), c = await ctx.newCDPSession(p); await tap(p, '.profile-link', 5); await p.waitForTimeout(1200);
    const swipe = async (from, to, ms, y = 500, dy = 0) => { const n = Math.max(3, Math.round(ms / 12)); let t = Date.now() / 1000; await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from, y }], timestamp: t }); for (let i = 1; i <= n; i++) { t += ms / n / 1000; await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from + (to - from) * i / n, y: y + dy * i / n }], timestamp: t }); await p.waitForTimeout(ms / n); } await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: t + .004 }); };
    await swipe(300, 120, 120); await p.waitForTimeout(900); let s = await state(p); say(s.name === 'Farid', 'a swipe to the left: next', s.name);
    await swipe(100, 280, 120); await p.waitForTimeout(900); s = await state(p); say(s.name === 'Elif', 'a swipe to the right: back', s.name);
    await swipe(250, 222, 60); await p.waitForTimeout(900); s = await state(p); say(s.name === 'Farid', 'the smallest quick swipe counts', s.name);
    await swipe(300, 170, 700); await p.waitForTimeout(900); s = await state(p); say(s.name === 'Grace', 'a slow pull finishes', s.name);
    await swipe(300, 120, 90); await p.waitForTimeout(120); await swipe(300, 120, 90); await p.waitForTimeout(1000); s = await state(p); say(s.name === 'Ivan', 'two quick swipes: two people', s.name);
    await swipe(200, 205, 200, 600, -200); await p.waitForTimeout(700); s = await state(p); say(s.name === 'Ivan', 'a stroke upwards turns nobody', s.name);
    say(!p.faults.length, 'no page error'); await p.close();
  });
  await run('drag', async () => {
    if (phone) return;
    const p = await fresh('/team/'); await tap(p, '.profile-link', 5); await p.waitForTimeout(1200);
    await p.mouse.move(400, 450); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(400, 450 - i * 22); await p.waitForTimeout(14); } await p.mouse.up(); await p.waitForTimeout(900); let s = await state(p); say(s.name === 'Farid', 'pulling the portrait upwards: next', s.name);
    await p.mouse.move(400, 450); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(400, 450 + i * 22); await p.waitForTimeout(14); } await p.mouse.up(); await p.waitForTimeout(900); s = await state(p); say(s.name === 'Elif', 'and downwards: back', s.name);
    await p.mouse.click(270, 860); await p.waitForTimeout(900); s = await state(p); say(s.name === 'Farid', 'a press on the next face', s.name);
    await p.mouse.move(740, 380); await p.mouse.down(); await p.mouse.move(1100, 385, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(500); s = await state(p); const sel = await p.evaluate(() => String(getSelection())); say(s.name === 'Farid' && sel.length > 5, 'words can be selected with the mouse', sel);
    await p.setViewportSize({ width: 1100, height: 700 }); await p.waitForTimeout(400); s = await state(p); say(s.open && s.full, 'the window changes', s.name); await p.click('.profile-close'); await p.waitForTimeout(1200); s = await state(p); say(!s.open && !s.hidden, 'and closes', s);
    say(!p.faults.length, 'no page error'); await p.close();
  });
  await run('calm', async () => {
    const c2 = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }), p = await c2.newPage(); await p.goto(base + '/team/'); await p.waitForTimeout(1000);
    await p.evaluate(() => document.querySelectorAll('.profile-link')[5].click()); await p.waitForTimeout(120); let s = await state(p); const n = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length); say(s.open && s.full && s.name === 'Elif' && !n, 'reduced motion: there at once, nothing moves', { ...s, n });
    await p.click('.profile-next'); await p.waitForTimeout(100); s = await state(p); say(s.name === 'Farid', 'Next at once', s.name); await p.keyboard.press('Escape'); await p.waitForTimeout(150); s = await state(p); say(!s.open && s.at === '/team/', 'closed at once', s); await c2.close();
  });
  console.log(`${engine} ${size}: ${good} good, ${bad} bad`); await b.close();
})().catch((e) => { console.log('FAILED', String(e.stack || e).slice(0, 900)); process.exit(1); });
