const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const look = () => {
  const found = [], seen = (e) => e.checkVisibility({ visibilityProperty: true }), middle = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
  const words = (e) => {
    const lines = [], walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    const block = e.getBoundingClientRect();
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const r = document.createRange(), size = parseFloat(getComputedStyle(n.parentElement).fontSize) * .38;
      r.selectNodeContents(n);
      for (const b of r.getClientRects()) { const y = (b.top + b.bottom) / 2; if (b.width > 1 && y < block.bottom) lines.push({ left: b.left, right: b.right, top: y - size, bottom: y + size }); }
    }
    return lines;
  };
  const touch = (a, b) => {
    if (a.r && b.r) return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r;
    if (a.r) return touch(b, a);
    if (b.r) return Math.hypot(b.x - Math.max(a.left, Math.min(b.x, a.right)), b.y - Math.max(a.top, Math.min(b.y, a.bottom))) < b.r;
    return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  };
  let people = 0, named = 0, drawn = 0;
  for (const system of document.querySelectorAll('.system')) {
    const things = [], ball = system.querySelector('.planet'), [px, py] = middle(ball.getBoundingClientRect()), frame = system.getBoundingClientRect();
    const planet = { x: px, y: py, r: parseFloat(getComputedStyle(ball, '::after').width) / 2 };
    for (const w of system.querySelectorAll('.who')) {
      const name = w.querySelector('b').textContent, face = w.querySelector('.disc').getBoundingClientRect(), [x, y] = middle(face);
      things.push({ of: w, what: 'the face of ' + name, x, y, r: face.width / 2 });
      people += 1;
      if (seen(w.querySelector('.said'))) { named += 1; for (const part of w.querySelectorAll('b, small')) for (const line of words(part)) things.push({ of: w, what: 'the name ' + name, ...line }); }
    }
    for (const k of system.querySelectorAll('.kin')) for (const line of words(k)) things.push({ of: k, what: 'the label ' + k.textContent, ...line });
    for (const [i, a] of things.entries()) {
      const [left, right] = a.r ? [a.x - a.r, a.x + a.r] : [a.left, a.right];
      if (left < (a.r ? 0 : 4) || right > innerWidth - (a.r ? 0 : 4)) found.push(a.what + ' leaves the window: ' + [left, right].map(Math.round));
      const [top, bottom] = a.r ? [a.y - a.r, a.y + a.r] : [a.top, a.bottom];
      if (top < frame.top - 2 || bottom > frame.bottom + 2) found.push(a.what + ' leaves the picture: ' + [top - frame.top, frame.bottom - bottom].map(Math.round));
      if (!a.r && touch(planet, a)) found.push(a.what + ' lies on the planet');
      for (const b of things.slice(i + 1)) if (a.of !== b.of && touch(a, b)) found.push(a.what + ' touches ' + b.what);
    }
    for (const path of system.querySelectorAll('.paths path')) {
      if (!seen(path)) continue;
      const m = path.getScreenCTM(), long = path.getTotalLength();
      drawn += 1;
      for (let i = 0; i <= 900; i++) {
        const q = path.getPointAtLength(long * i / 900).matrixTransform(m), hit = things.find((t) => touch(t, { x: q.x, y: q.y, r: .5 }));
        if (hit) { found.push('a line runs through ' + hit.what); break; }
      }
    }
  }
  const box = document.querySelector('.orbits').getBoundingClientRect();
  return { found, people, named, drawn, high: Math.round(box.height), wide: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};

async function sized(browser, phone, name) {
  return visit(browser, { width: phone ? 390 : 1440, name, options: { context: phone ? { isMobile: true, hasTouch: true } : {} } });
}
const WIDE = [[741, 900], [820, 1180], [1000, 700], [1001, 700], [1024, 768], [1180, 820], [1280, 640], [1366, 641], [1440, 789], [1440, 900], [1920, 1080], [2560, 1300]], TALL = [[320, 568], [360, 640], [375, 667], [390, 664], [390, 844], [430, 932], [600, 960], [740, 1000]];
const FEW = { true: [[320, 568], [360, 740], [390, 844], [740, 1000]], false: [[820, 1180], [1024, 768], [1366, 641], [1440, 900]] };

async function measured(page, what, sizes, want) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const got = await page.evaluate(look), at = what + ' at ' + width + 'x' + height + ': ';
    for (const x of new Set(got.found)) out.problems.push(at + x);
    if (got.wide > 0) out.problems.push(at + 'the page scrolls sideways by ' + got.wide);
    if (got.people !== want) out.problems.push(at + got.people + ' people instead of ' + want);
    if (!got.drawn) out.problems.push(at + 'no orbit is drawn');
    out.data[at] = got.high + ' px, ' + got.named + ' names';
  }
}

async function hand(page, phone) {
  const cdp = await page.context().newCDPSession(page), frame = () => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
  let at = null;
  const send = (kind) => (phone
    ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[kind], touchPoints: kind === 'up' ? [] : [at] })
    : cdp.send('Input.dispatchMouseEvent', { type: { down: 'mousePressed', move: 'mouseMoved', up: 'mouseReleased' }[kind], ...at, button: 'left', buttons: kind === 'up' ? 0 : 1, clickCount: 1 }));
  return {
    async down(x, y) { at = { x, y }; await send('down'); },
    async by(x, y, steps = 8) { for (let i = 0; i < steps; i++) { at = { x: at.x + x / steps, y: at.y + y / steps }; await send('move'); await frame(); } return at; },
    up: () => send('up'),
  };
}
const faces = () => [...document.querySelectorAll('.orbits .disc')].map((d) => { const r = d.getBoundingClientRect(); return [(r.left + r.right) / 2, (r.top + r.bottom) / 2, r.width]; });
const same = (a, b) => a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < .6);
const turning = () => document.querySelector('.orbits .system').classList.contains('turning');
const tidy = () => [...document.querySelectorAll('.system .who')].every((w) => !w.style.zIndex && !w.style.getPropertyValue('--A') && !w.firstElementChild.style.transform);

const parts = {
  async turns(browser) {
    for (const [code, phone] of [['', false], ['', true], ['ar/', false], ['ar/', true]]) {
      const v = await sized(browser, phone, 'orbit-turns-' + code.slice(0, 2)), { page } = v;
      await page.addInitScript(() => { const ask = window.requestAnimationFrame.bind(window); window.asked = 0; window.requestAnimationFrame = (f) => { window.asked += 1; return ask(f); }; });
      await page.goto(cfg.base + '/' + code + 'team/'); await page.waitForLoadState('networkidle');
      if (phone) await page.evaluate(() => scrollTo({ top: document.querySelector('.orbits').getBoundingClientRect().bottom - innerHeight + 90, behavior: 'instant' }));
      const h = await hand(page, phone), home = await page.evaluate(faces), low = home.indexOf(home.reduce((a, b) => (b[1] > a[1] ? b : a))), [x, y] = home[low];
      const landed = (ms) => page.waitForFunction((turning) => !new Function('return (' + turning + ')()')(), turning.toString(), { timeout: ms, polling: 'raf' });
      await v.step('the person under the hand comes along, the words step aside, and letting go finishes a whole round', async () => {
        await h.down(x, y);
        const at = await h.by(44, -2), face = (await page.evaluate(faces))[low];
        expect(await page.evaluate(turning), 'nothing turns');
        expect(Math.abs(face[0] - at.x) < 14 && Math.abs(face[1] - at.y) < 40, 'the person is not under the hand: ' + [face, at.x, at.y].map(String));
        await page.waitForFunction(() => [...document.querySelectorAll('.orbits :is(.said, .kin)')].every((e) => getComputedStyle(e).opacity === '0'), null, { timeout: 1500 });
        await v.shot('held');
        const began = await page.evaluate(() => performance.now());
        await h.up();
        await page.waitForFunction(([x, y]) => { const r = [...document.querySelectorAll('.orbits .disc')].map((d) => d.getBoundingClientRect()); return r.every((r) => Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y) > 30); }, [x, y], { timeout: 1500, polling: 'raf' }).catch(() => { throw new Error('it slid back instead of going round'); });
        await landed(2500);
        const took = await page.evaluate((t) => performance.now() - t, began);
        expect(took < 1700, 'it took ' + took + ' ms to come to rest');
        out.data[code + (phone ? '390' : '1440') + ' '] = 'a round takes ' + Math.round(took) + ' ms';
        expect(same(await page.evaluate(faces), home) && await page.evaluate(tidy), 'somebody is not back in their place');
        expect(await page.evaluate(() => !location.hash && !document.querySelector('dialog[open]')), 'the drag opened somebody');
      });
      await v.step('it can be held and pulled back at any moment', async () => {
        await h.down(x, y); await h.by(60, 0, 4); await h.up();
        await page.waitForTimeout(200);
        await h.down(x, y + 4);
        const [one, two] = [await page.evaluate(faces), (await page.waitForTimeout(120), await page.evaluate(faces))];
        expect(same(one, two), 'it does not stop under the hand');
        expect(await page.evaluate(turning), 'it was over before it could be held');
        await h.by(-60, 0, 5);
        const back = await page.evaluate(faces), side = (a) => a.filter((p) => p[1] > y - 60).map((p) => p[0]);
        expect(back.some((p, i) => p[0] < two[i][0] - 20 && p[1] > y - 90), 'it does not follow back: ' + side(two) + ' then ' + side(back));
        await h.up(); await landed(2500);
        expect(same(await page.evaluate(faces), home) && await page.evaluate(tidy), 'somebody is not back in their place');
      });
      await v.step('nothing runs once it rests', async () => {
        await page.waitForTimeout(500);
        const was = await page.evaluate(() => window.asked); await page.waitForTimeout(400);
        const more = await page.evaluate(() => window.asked) - was;
        expect(more === 0, more + ' frames were asked for at rest');
      });
      if (phone) await v.step('a swipe up or down belongs to the page', async () => {
        const top = await page.evaluate(() => scrollY);
        await h.down(x, y); await h.by(4, -160, 8);
        expect(!(await page.evaluate(turning)), 'it turns instead');
        await h.up(); await page.waitForTimeout(400);
        expect(await page.evaluate(() => scrollY) > top + 80, 'the page did not scroll');
        await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), top);
      });
      await v.step('a press still opens the person', async () => {
        const person = page.locator('.orbits .who').nth(low);
        if (phone) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
        await page.waitForSelector('dialog[open] #profile-title', { timeout: 2000 });
        expect(await page.locator('#profile-title').textContent() === await person.locator('b').textContent(), 'somebody else opened');
      });
      if (!code && !phone) await v.axe('open');
      await v.close();
    }
    for (const [what, context] of [['less motion', { reducedMotion: 'reduce' }], ['data saving', { extraHTTPHeaders: { 'Save-Data': 'on' } }]]) {
      const v = await visit(browser, { width: 1440, name: 'orbit-still-', options: { context } });
      await v.page.goto(cfg.base + '/team/'); await v.page.waitForLoadState('networkidle');
      await v.step('with ' + what + ' everybody stays where they are', async () => {
        const h = await hand(v.page, false), home = await v.page.evaluate(faces), low = home.reduce((a, b) => (b[1] > a[1] ? b : a));
        await h.down(low[0], low[1]); await h.by(90, 0);
        expect(same(await v.page.evaluate(faces), home) && !(await v.page.evaluate(turning)), 'it turned');
        expect(await v.page.locator('.system').first().evaluate((s) => getComputedStyle(s).cursor) === 'auto', 'the hand promises a turn');
        await h.up();
      });
      await v.close();
    }
  },
  async pages(browser) {
    await Promise.all([true, false].map(async (phone) => {
      const v = await sized(browser, phone, 'orbit-');
      for (const code of cfg.codes) {
        await v.page.goto(cfg.base + '/' + code + 'team/');
        await measured(v.page, code || 'en', code ? FEW[phone] : phone ? TALL : WIDE, cfg.people);
        if (!code || code === 'ar/') { await v.page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }); await v.shot(code.slice(0, 2) || 'en'); await v.axe(code.slice(0, 2) || 'en'); }
      }
      await v.close();
    }));
  },
  async shapes(browser) {
    await Promise.all([true, false].map(async (phone) => {
      const v = await sized(browser, phone, 'orbit-shape-');
      await v.page.goto(cfg.base + '/team/');
      for (const [name, many, above, moons] of cfg.shapes) {
        await v.page.evaluate(([above, moons]) => { document.querySelector('.moons')?.remove(); document.querySelector('.orbits').outerHTML = above + moons; }, [above, moons]);
        await measured(v.page, name, FEW[phone], many);
        await v.page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }); await v.shot(name.replace(/\W+/g, '-'));
      }
      await v.axe('shapes');
      await v.close();
    }));
  },
  async list(browser) {
    for (const phone of [true, false]) {
      const v = await sized(browser, phone, 'orbit-list-'), { page } = v;
      await page.goto(cfg.base + '/team/');
      await v.step('the plain list is one press away', async () => {
        const link = page.locator('.everyone');
        expect((await link.boundingBox()).y < 640, 'the link to the list is not on the first screen');
        await link.click();
        const first = await page.locator('.group .member').first().boundingBox(), under = await page.locator('header .glass').first().evaluate((g) => (g.closest('.hold') && getComputedStyle(g.closest('.hold')).position === 'fixed' ? 0 : g.getBoundingClientRect().bottom));
        expect(first.y >= under && first.y < page.viewportSize().height * .5, 'the list does not begin on the screen: ' + first.y);
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => document.activeElement.className) === 'profile-link', 'the next Tab does not reach the list');
      });
      await v.step('the picture is nothing a screen reader or Tab meets, and nobody is missing below it', async () => {
        expect(await page.evaluate(() => [...document.querySelectorAll('.orbits, .moons')].every((e) => e.getAttribute('aria-hidden') === 'true') && [...document.querySelectorAll('.system a')].every((a) => a.tabIndex === -1)), 'it can be reached');
        expect(await page.evaluate(() => [...document.querySelectorAll('.system a')].every((a) => document.querySelector('.member' + a.hash))), 'somebody has no entry in the list');
      });
      await v.axe('list');
      await page.emulateMedia({ media: 'print' });
      await v.step('on paper there is only the list', async () => expect(await page.locator('.orbits, .moons, .everyone').evaluateAll((all) => all.every((e) => !e.checkVisibility())), 'the orbits are printed'));
      await page.emulateMedia({ media: 'screen', forcedColors: 'active' });
      await v.step('with forced colours there is only the list', async () => expect(await page.locator('.orbits, .moons, .everyone').evaluateAll((all) => all.every((e) => !e.checkVisibility())), 'the orbits are drawn'));
      await v.close();
    }
  },
  async faces(browser) {
    const shown = (page) => page.$$eval('.system .avatar img', (all) => all.map((i) => i.checkVisibility() && i.naturalWidth > 0));
    const asked = (page) => { const urls = new Set(); page.on('request', (r) => { if (/\/assets\/face-/.test(r.url())) urls.add(r.url()); }); return urls; };
    for (const phone of [true, false]) {
      const v = await sized(browser, phone, 'orbit-faces-'), { page } = v, urls = asked(page);
      await page.goto(cfg.base + '/team/'); await page.waitForLoadState('networkidle');
      await v.step('some faces come with the page, the others with the first sign of life', async () => {
        const [first, now] = [await shown(page), urls.size];
        expect(first.filter(Boolean).length === cfg.first && now === cfg.first, 'at first ' + first.filter(Boolean).length + ' faces are there and ' + now + ' were asked for, not ' + cfg.first);
        if (phone) await page.touchscreen.tap(200, 90); else { await page.mouse.move(300, 300); await page.mouse.move(310, 305); }
        await page.waitForFunction(() => [...document.querySelectorAll('.system .avatar img')].filter((i) => i.getBoundingClientRect().top < innerHeight).every((i) => i.checkVisibility() && i.naturalWidth > 0), null, { timeout: 3000 });
      });
      await v.step('somebody who comes from another page of the site sees them at once', async () => {
        await page.goto(cfg.base + '/about/'); await page.evaluate(() => { location.href = '../team/'; });
        await page.waitForURL('**/team/'); await page.waitForSelector('html.awake', { timeout: 3000 });
      });
      await v.close();
    }
    const v = await visit(browser, { width: 1440, name: 'orbit-plain-', options: { context: { javaScriptEnabled: false } } });
    await v.page.goto(cfg.base + '/team/'); await v.page.waitForLoadState('networkidle');
    await v.step('without scripts every face is there and every person leads to their words', async () => {
      const got = await v.page.$$eval('.orbits .avatar img', (all) => all.filter((i) => i.checkVisibility()).length);
      expect(got > cfg.first, 'only ' + got + ' faces');
      await v.page.locator('.orbits .who .disc').nth(1).click();
      const box = await v.page.locator('.member:target').boundingBox();
      expect(box && box.y >= 0 && box.y < 700, 'the person’s entry is not on the screen');
    });
    await v.close();
    const quiet = await visit(browser, { width: 1440, name: 'orbit-axe-' });
    await quiet.page.goto(cfg.base + '/team/'); await quiet.axe('faces'); await quiet.close();
  },
};

run(async (browser) => { for (const p of cfg.parts) await parts[p](browser); });
