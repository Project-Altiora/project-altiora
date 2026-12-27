const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { follow, loaded } = require('./film_ready.js');

const PHONE = { hasTouch: true, isMobile: true }, STAGES = ['', '#health', '#knowledge', '#opportunity'];
const NAMES = ['hero', 'health', 'knowledge', 'opportunity', 'letter'];

const TOOLS = () => {
  const box = (e) => { const { left, right, top, bottom, width, height } = e.getBoundingClientRect(); return { left, right, top, bottom, width, height }; };
  const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return box(r); };
  window.pocket = () => {
    const root = document.documentElement, one = (q) => document.querySelector(q), sun = one('.sun'), menu = one('.menu'), lit = [...document.querySelectorAll('.scene .words')].map((w) => +getComputedStyle(w).opacity);
    const s = sun && box(sun), below = root.classList.contains('below'), on = lit.findIndex((o) => o === 1);
    return {
      at: location.pathname + location.hash, open: menu.open, glass: box(one('.hold>.glass')), pill: box(one('.hold')), word: words(menu.querySelector('summary').firstChild), logo: box(one('.brand').firstElementChild), name: words(one('.brand .name')),
      suns: document.querySelectorAll('.sun').length, sun: s && { x: (s.left + s.right) / 2, y: s.bottom, shown: +sun.style.opacity, up: +sun.style.getPropertyValue('--up'), wide: +sun.style.getPropertyValue('--span') }, rail: +(one('.track') || { style: {} }).style.opacity || 0,
      stage: below ? 'letter' : on >= 0 ? ['hero', 'health', 'knowledge', 'opportunity'][on] : '', rtl: document.dir === 'rtl', y: scrollY, wide: innerWidth, high: innerHeight,
      list: menu.open ? [...document.querySelectorAll('.menu-box>a')].filter((a) => a.offsetWidth).map((a) => ({ ...words(a), row: box(a), text: a.textContent.trim(), here: a.matches('.here,[aria-current]') })) : [],
    };
  };
};
const mid = (b) => (b.left + b.right) / 2;
const level = (b) => (b.top + b.bottom) / 2;
const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > .5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > .5;
const show = (b) => [b.left, b.top, b.right, b.bottom].map(Math.round).join(' ');

async function open(browser, path, { width = 390, height = 664, film = false, name = '', base = cfg.base, ...context } = {}) {
  const v = await visit(browser, { width, name: name + height + '-', allowed: [[503, '/api/']], options: { height, context: { ...PHONE, ...context } } }), { page } = v;
  await v.ctx.addInitScript(TOOLS);
  if (!film) await v.ctx.addInitScript(() => { WebGL2RenderingContext.prototype.drawArrays = () => {}; });
  await follow(page);
  await page.goto(base + path);
  await page.waitForLoadState('networkidle');
  const see = () => page.evaluate(() => pocket());
  const rest = async (what, test = () => true, most = 9000) => {
    let was = '', now, calm = 0;
    for (const end = Date.now() + most; Date.now() < end; await page.waitForTimeout(50)) {
      now = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(pocket())))));
      const key = JSON.stringify(now);
      calm = key === was ? calm + 1 : 0;
      was = key;
      if (calm > 2 && test(now)) return now;
    }
    throw new Error(what + ' does not come about: ' + JSON.stringify({ ...now, list: now.list.length }));
  };
  const cdp = await v.ctx.newCDPSession(page);
  let time = 0, spot = null;
  const send = (type, ms) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: (time += ms / 1000), touchPoints: type === 'touchEnd' ? [] : [{ x: spot[0], y: spot[1] }] });
  const hand = {
    down: (x, y) => { time = Math.max(time + 1, Date.now() / 1000); spot = [x, y]; return send('touchStart', 0); },
    async to(x, y, ms = 96) {
      const from = spot, n = Math.max(1, Math.round(ms / 16));
      for (let i = 1; i <= n; i++) {
        spot = [from[0] + (x - from[0]) * i / n, from[1] + (y - from[1]) * i / n];
        await send('touchMove', 16);
      }
    },
    up: (ms = 12) => send('touchEnd', ms),
    async tap(x, y) { await hand.down(x, y); await hand.up(50); },
  };
  return Object.assign(v, { see, rest, hand, word: async () => { const b = (await see()).word; return [mid(b), level(b)]; } });
}

async function stands(browser) {
  const jobs = [[390, 664, cfg.pages], [320, 568, cfg.pages], [640, 900, cfg.pages.slice(0, 6)], [430, 420, cfg.pages.slice(0, 3)]].map(([width, height, pages]) => async () => {
    const v = await open(browser, '/about/', { width, height, name: 'stand-' }), { page } = v;
    let place;
    for (const path of pages) await v.step(`${path} at ${width} by ${height}`, async () => {
      await page.goto(cfg.base + path);
      await page.evaluate(() => { history.scrollRestoration = 'manual'; scrollTo({ top: 0, behavior: 'instant' }); });
      const top = await v.rest('the bar', (s) => s.sun && s.sun.shown === 1), film = path === '/' && top.glass.width > width * .8, { glass, pill, word } = top;
      expect(Math.abs(height - pill.bottom - 10) < .6 && Math.abs(pill.height - (height > 500 ? 50 : 48)) < .6 && Math.abs((top.rtl ? pill.left : width - pill.right) - 10) < .6, 'the pill stands at ' + show(pill));
      if (place) expect(Math.abs(place.left - pill.left) < .6 && Math.abs(place.right - pill.right) < .6, `the pill was at ${show(place)} and is at ${show(pill)} here`);
      place = pill;
      expect(word.left > pill.left + 20 && word.right < pill.right - 12 && word.top > pill.top && word.bottom < pill.bottom, 'its word sticks out');
      if (!film) expect(Math.abs(glass.left - pill.left) < 1 && glass.width < width * .46, 'the glass is wider than its word: ' + show(glass));
      expect(top.logo.top >= 5 && top.name.right < width - 8 && top.name.bottom < 60, 'the name is not at the top');
      await page.evaluate(() => { const f = document.documentElement.classList.contains('playing'); if (!f) scrollTo({ top: 400, behavior: 'instant' }); return f; }) || film || expect((await v.see()).name.bottom < 0 || await page.evaluate(() => document.documentElement.scrollHeight - innerHeight < 380), 'the name does not leave with the page');
      if (film) await page.keyboard.press('End'), await v.rest('the letter', (s) => s.stage === 'letter');
      await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' }));
      const end = await v.rest('the end', (s) => s.glass.width < width * .46);
      const covered = await page.evaluate((g) => {
        const found = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), range = document.createRange();
        for (let n; (n = walk.nextNode());) {
          if (!n.data.trim() || !n.parentElement.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || n.parentElement.closest('.hold,.skip,dialog,script,style')) continue;
          range.selectNodeContents(n);
          for (const b of range.getClientRects()) if (b.bottom > g.top - 4 && b.top < innerHeight) found.push(n.data.trim().slice(0, 40) + ' at ' + Math.round(b.bottom));
        }
        return found;
      }, end.glass);
      expect(!covered.length, `the bar (top at ${Math.round(end.glass.top)}) stands on the last words: ` + covered.join(', '));
    });
    await v.close();
  });
  await Promise.all(jobs.map((job) => job()));
}

async function tops(browser) {
  const v = await open(browser, '/about/', { name: 'top-', film: true }), lab = await browser.newPage(), { page } = v;
  for (const path of cfg.pages.filter((p) => p !== '/').concat(STAGES.map((s) => '/' + s))) await v.step('the name reads well on ' + path, async () => {
    await page.goto('about:blank');
    await page.goto(cfg.base + path);
    if (/^\/(#|$)/.test(path)) {
      await page.evaluate(() => dispatchEvent(new Event('pointerdown')));
      await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
    }
    const { name, logo } = await v.rest('the page', (s) => s.sun && s.sun.shown === 1);
    const ink = await page.evaluate(() => { const b = document.querySelector('.brand'), l = b.querySelector('.logo'); return [getComputedStyle(b).color, l ? getComputedStyle(l).backgroundColor : '']; });
    await page.evaluate(() => { document.querySelector('.brand').style.visibility = 'hidden'; });
    await page.waitForTimeout(120);
    const data = (await page.screenshot({ scale: 'css' })).toString('base64');
    const [words, mark] = await lab.evaluate(async ([data, ink, boxes]) => {
      const image = new Image(), sheet = document.createElement('canvas');
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      [sheet.width, sheet.height] = [image.width, image.height];
      const pen = sheet.getContext('2d'), light = (c) => [...c].slice(0, 3).map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], .05);
      pen.drawImage(image, 0, 0);
      return boxes.map((b, i) => {
        if (!ink[i]) return 99;
        const own = light(ink[i].match(/[\d.]+/g).map(Number)), d = pen.getImageData(b.left, b.top, b.width, b.height).data, seen = [];
        for (let k = 0; k < d.length; k += 4) { const l = light(d.subarray(k, k + 3)); seen.push(Math.max(l, own) / Math.min(l, own)); }
        return seen.sort((p, q) => p - q)[Math.floor(seen.length / 100)];
      });
    }, [data, ink, [name, logo]]);
    out.data['top' + path] = [+words.toFixed(2), +mark.toFixed(2)];
    expect(words >= 4.5 && mark >= 3, `the name has ${words.toFixed(2)}:1, the logo ${mark.toFixed(2)}:1`);
  });
  await lab.close();
  await v.close();
}

async function pulls(browser) {
  const v = await open(browser, '/about/', { name: 'pull-' }), { page, hand } = v, from = (text) => v.see().then((s) => s.list.find((a) => a.text === text));
  await v.step('a tap opens the menu and a tap closes it', async () => {
    await v.rest('the pill');
    await hand.tap(...await v.word());
    const s = await v.rest('the open menu', (s) => s.open);
    expect(s.glass.width > 360 && s.list.every((a) => a.left > s.glass.left && a.right < s.glass.right && a.top > s.glass.top && a.bottom < s.glass.bottom), 'the list does not lie in the glass');
    expect(s.sun.shown === 0, 'the sun stands beside a name although no page of the menu is open');
    await hand.tap(...await v.word());
    expect((await v.rest('the closed menu', (s) => !s.open)).glass.width < 180, 'the glass stays wide');
  });
  await v.step('a pull on the pill opens it at once, and it stays open when you let go', async () => {
    const [x, y] = await v.word();
    await hand.down(x, y);
    await hand.to(x, y - 9, 16);
    expect(await page.evaluate(() => document.querySelector('.menu').open), 'nine pixels are not enough');
    await hand.to(x, y - 40, 48);
    await hand.up();
    const s = await v.rest('the menu', (s) => s.open);
    expect(s.at === '/about/', 'letting go leads to ' + s.at);
    await hand.down(200, 300);
    await hand.to(200, 420, 64);
    await hand.up();
    await v.rest('the menu flicked shut', (s) => !s.open);
  });
  await v.step('one pull opens the menu, aims at a name and goes there', async () => {
    const [x, y] = await v.word();
    await hand.down(x, y);
    await hand.to(x, y - 60, 80);
    await v.rest('the menu', (s) => s.open);
    const team = await from('Team');
    await hand.to(mid(team), level(team), 400);
    const s = await v.rest('the sun beside Team', (s) => s.sun.shown === 1);
    expect(Math.abs(s.sun.y - level(team)) < 14 && s.sun.x < team.left - 6 && s.sun.x > team.left - 40, `the sun is at ${s.sun.x.toFixed(0)}, ${s.sun.y.toFixed(0)} and Team at ${show(team)}`);
    await hand.up(200);
    await page.waitForURL('**/team/');
    const there = await v.rest('the pill', (s) => !s.open && s.sun.shown === 1);
    expect(there.glass.width < 180, 'the bar stays wide on the next page');
  });
  await v.step('a finger that only sweeps across the names chooses none', async () => {
    await hand.tap(...await v.word());
    await v.rest('the menu', (s) => s.open);
    const [a, b] = [await from('Team'), await from('Health')];
    expect(a.here && Math.abs((await v.see()).sun.y - level(a)) < 14, 'the sun does not stand beside Team on the Team page');
    await hand.down(mid(a), level(a));
    await hand.to(mid(b), level(b), 80);
    await hand.up();
    const s = await v.rest('the menu', (s) => s.open);
    expect(s.at === '/team/', 'the sweep leads to ' + s.at);
    await hand.down(mid(a), level(a));
    await hand.to(mid(b), level(b), 200);
    await hand.up(260);
    await page.waitForURL('**/#health');
  });
  await v.close();
  const mouse = await open(browser, '/team/', { width: 600, height: 900, name: 'mouse-', hasTouch: false, isMobile: false });
  await mouse.step('a mouse opens it, moves the sun and presses a name', async () => {
    const { page: p } = mouse;
    await p.mouse.click(...await mouse.word());
    const s = await mouse.rest('the menu', (s) => s.open && s.sun.shown === 1), start = s.list.find((a) => a.text === 'Start here');
    await p.mouse.move(mid(start), level(start));
    await mouse.rest('the sun beside Start here', (now) => Math.abs(now.sun.y - level(start)) < 14);
    await p.mouse.move(100, 100);
    await mouse.rest('the sun back beside Team', (now) => Math.abs(now.sun.y - level(now.list.find((a) => a.here))) < 14);
    await p.mouse.click(mid(start), level(start));
    await p.waitForURL('**/start/');
  });
  await mouse.close();
}

async function slides(browser) {
  const v = await open(browser, '/', { name: 'slide-' }), { page, hand } = v;
  await page.evaluate(() => dispatchEvent(new Event('pointerdown')));
  await loaded(page);
  const settled = (name) => v.rest(name, (s) => s.stage === name && (name === 'letter' ? s.glass.width < 180 : s.glass.width > 360));
  const stops = async () => { const { sun, glass, pill } = await settled('hero'); return Array.from({ length: 5 }, (_, i) => sun.x + (glass.right - pill.width + 25 - sun.x) * i / 4); };
  const xs = await stops(), y = level((await v.see()).pill);
  await v.step('in the film the bar is a horizon with the light at the stage you are at', async () => {
    for (const [i, name] of NAMES.slice(0, 4).entries()) {
      if (i) await page.keyboard.press('ArrowDown');
      const s = await settled(name);
      expect(Math.abs(s.sun.x - xs[i]) < 1.5, `at ${name} the light is at ${s.sun.x.toFixed(0)}, not at ${xs[i].toFixed(0)}`);
      expect(s.sun.up <= -1 && s.rail > .5 && s.suns === 1, 'the bar shows a sun of its own beside the one in the film');
    }
    await page.keyboard.press('ArrowDown');
    const s = await settled('letter');
    expect(s.sun.up === 1 && s.rail === 0 && Math.abs(s.sun.x - xs[4]) < 1.5, 'the sun does not rise beside the word when the film is over');
    await page.keyboard.press('Home');
    await settled('hero');
  });
  await v.step('the horizon stays when the browser makes room or takes it back', async () => {
    for (const height of [720, 600, 664]) {
      await page.setViewportSize({ width: 390, height });
      const s = await v.rest('the bar at ' + height, (s) => s.high === height && s.stage === 'hero' && s.glass.width > 360 && s.high - s.glass.bottom < 60);
      expect(s.rail > .5 && s.suns === 1, 'the stops are gone at a height of ' + height);
    }
  });
  await v.step('a tap on a stop goes there', async () => {
    await hand.tap(xs[3], y);
    await settled('opportunity');
    await hand.tap(xs[1], y);
    await settled('health');
  });
  await v.step('the light follows the thumb, and letting go of a short slide finishes the move', async () => {
    await hand.down(xs[1], y);
    await hand.to(xs[1] + 26, y, 160);
    const half = await v.rest('the light under the thumb');
    expect(half.stage !== 'knowledge' && Math.abs(half.sun.x - xs[1] - 26) < 5, `the light is at ${half.sun.x.toFixed(0)}, the thumb at ${(xs[1] + 26).toFixed(0)}`);
    await hand.up(150);
    await settled('knowledge');
    await hand.down(xs[2], y);
    await hand.to(xs[2] - 26, y, 160);
    await hand.up(150);
    await settled('health');
  });
  await v.step('a slide that comes back to where it began changes nothing', async () => {
    await hand.down(xs[1], y);
    await hand.to(xs[1] + 40, y, 200);
    await hand.to(xs[1] + 1, y, 300);
    await hand.up(200);
    await v.page.waitForTimeout(500);
    await settled('health');
  });
  await v.step('the thumb can go through the whole film in one slide, and back out of the letter', async () => {
    await hand.down(xs[1], y);
    await hand.to(xs[4], y, 700);
    await hand.up(120);
    await settled('letter');
    await page.keyboard.press('Home');
    await settled('hero');
  });
  await v.step('an upward swipe that begins on the bar is a swipe like any other', async () => {
    await hand.down(xs[2], y);
    await hand.to(xs[2] + 4, y - 90, 110);
    await hand.up();
    const s = await settled('health');
    expect(!s.open, 'it opens the menu');
  });
  await v.step('a pull on Menu opens the menu over the film, and the film stays', async () => {
    const [x] = await v.word();
    await hand.down(x, y);
    await hand.to(x, y - 70, 96);
    await hand.up();
    const s = await v.rest('the menu', (n) => n.open);
    expect(s.stage === 'health' && s.at === '/#health', 'the film moved to ' + s.at);
    const here = s.list.find((a) => a.here);
    expect(here && here.text === 'Health' && Math.abs(s.sun.y - level(here)) < 14, 'the sun does not stand beside Health');
    await page.keyboard.press('Escape');
    await v.rest('the film', (n) => !n.open && n.glass.width > 360);
  });
  await v.close();
}

async function keys(browser) {
  const v = await open(browser, '/team/', { name: 'key-' }), { page } = v;
  await v.step('the keyboard opens the menu, the sun goes with the focus, and Escape gives it back', async () => {
    await page.locator('.menu>summary').focus();
    await page.keyboard.press('Enter');
    await v.rest('the menu', (s) => s.open);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await v.rest('the sun beside Health', (s) => Math.abs(s.sun.y - level(s.list.find((a) => a.text === 'Health'))) < 14);
    await v.axe('menu');
    await page.keyboard.press('Escape');
    await v.rest('the pill', (s) => !s.open);
    expect(await page.evaluate(() => document.activeElement.matches('.menu>summary')), 'the focus is lost');
  });
  await v.step('nothing that has the focus lies under the bar', async () => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const { what, under } = await page.evaluate(() => { const e = document.activeElement, b = e.getBoundingClientRect(), g = document.querySelector('.hold>.glass').getBoundingClientRect(); return { what: e.outerHTML.slice(0, 80), under: !e.closest('.hold') && b.height < 200 && b.bottom > g.top && b.top < g.bottom }; });
      expect(!under, 'the bar covers ' + what);
    }
  });
  await v.close();
}

async function bare(browser) {
  const jobs = [];
  for (const path of ['/about/', '/programmes/', '/programmes/youth-innovation-entrepreneurship/', '/']) jobs.push(async () => {
    const v = await visit(browser, { width: 390, name: 'bare-', options: { height: 664, context: { ...PHONE, javaScriptEnabled: false } } });
    await v.step(path + ' without scripts', async () => {
      await v.page.goto(cfg.base + path);
      const s = await v.page.evaluate(() => { const p = document.querySelector('.hold').getBoundingClientRect(), g = getComputedStyle(document.querySelector('.hold>.glass')); return { core: getComputedStyle(document.querySelector('.hold>.glass'), '::before').backgroundColor, p: [innerWidth - p.right, innerHeight - p.bottom, p.height], back: g.backgroundColor, ink: getComputedStyle(document.querySelector('.menu>summary')).color, icon: getComputedStyle(document.querySelector('.menu>summary svg')).opacity }; });
      expect(s.p.map(Math.round).join() === '10,10,50' && s.back === 'rgb(255, 247, 240)' && s.core.startsWith('rgba(255, 248, 240') && s.ink === 'rgb(55, 26, 38)' && s.icon === '1', 'the pill is not plain: ' + JSON.stringify(s));
      await v.page.locator('.menu>summary').click();
      await v.page.locator('.menu-box>a[href*="team"]').click();
      await v.page.waitForURL('**/team/');
      await v.page.locator('.menu>summary').click();
      expect((await v.page.locator('.menu-box>a[aria-current]').evaluate((a) => getComputedStyle(a).textDecorationLine)) === 'underline', 'nothing marks the page you are on');
    });
    await v.close();
  });
  jobs.push(async () => {
    const v = await open(browser, '/team/', { name: 'forced-', forcedColors: 'active' });
    await v.step('with forced colours the pill keeps its edge and its sign, and the list its mark', async () => {
      const s = await v.page.evaluate(() => { const g = getComputedStyle(document.querySelector('.hold>.glass')); return { edge: g.borderTopWidth + g.borderTopStyle, icon: getComputedStyle(document.querySelector('.menu>summary svg')).opacity }; });
      expect(parseFloat(s.edge) >= 1 && s.edge.endsWith('solid') && s.icon === '1', JSON.stringify(s));
      await v.page.locator('.menu>summary').click();
      expect((await v.page.locator('.menu-box>a[aria-current]').evaluate((a) => getComputedStyle(a).textDecorationLine)) === 'underline', 'nothing marks the page you are on');
    });
    await v.close();
  });
  jobs.push(async () => {
    for (const path of ['/about/', '/']) {
      const v = await open(browser, path, { width: 718, height: 1000, name: 'paper-' });
      await v.step(path + ' on paper has no bar', async () => {
        await v.page.emulateMedia({ media: 'print' });
        expect(!await v.page.locator('.hold').isVisible() && !await v.page.locator('.menu>summary').isVisible(), 'the bar is printed');
      });
      await v.close();
    }
  });
  jobs.push(async () => {
    const v = await open(browser, '/team/', { name: 'calm-', reducedMotion: 'reduce' }), { page } = v;
    await v.step('with reduced motion every state is there at once', async () => {
      const seen = await page.evaluate(() => new Promise((done) => {
        document.querySelector('.menu').open = true;
        const all = [], tick = () => { all.push(pocket()); all.length < 14 ? requestAnimationFrame(tick) : done(all); };
        requestAnimationFrame(tick);
      }));
      const sizes = new Set(seen.map((s) => Math.round(s.glass.width) + ' ' + Math.round(s.glass.height)));
      expect(sizes.size <= 2, 'the glass grows through ' + sizes.size + ' sizes');
    });
    await v.close();
  });
  await Promise.all(jobs.map((job) => job()));
}

async function turning(browser) {
  const v = await open(browser, '/team/', { height: 844, name: 'turn-' }), { page } = v;
  await v.step('turning the phone puts the bar at the top, and back at the bottom', async () => {
    const before = await v.rest('the pill', (s) => s.sun.shown === 1);
    await page.setViewportSize({ width: 844, height: 390 });
    await v.rest('the bar at the top', (s) => s.glass.top < 20 && s.glass.width > 780);
    expect(await page.locator('.menu>summary').isVisible(), 'there is no menu on its side');
    await page.setViewportSize({ width: 390, height: 844 });
    const after = await v.rest('the pill again', (s) => s.glass.top > 700);
    expect(show(before.glass) === show(after.glass) && Math.abs(before.sun.x - after.sun.x) < 1, `the pill was at ${show(before.glass)} and is at ${show(after.glass)}`);
    await page.setViewportSize({ width: 390, height: 420 });
    await v.rest('the pill above a keyboard', (s) => s.glass.bottom > 400 && s.glass.width < 180);
  });
  await v.close();
}

async function late(browser) {
  const v = await open(browser, '/contact/', { height: 844, name: 'late-' }), { page } = v;
  await v.step('the menu looks again when the page under it changes without a scroll', async () => {
    const tone = () => page.evaluate(() => document.documentElement.dataset.tone || 'light'), becomes = async (want, what) => {
      for (let i = 0; i < 40 && await tone() !== want; i++) await page.waitForTimeout(50);
      expect(await tone() === want, `${what}: the menu is still ${await tone()}`);
    };
    await v.rest('the pill', (s) => s.sun.shown === 1);
    await becomes('light', 'over the page');
    await page.evaluate(() => Object.assign(document.querySelector('main').style, { height: '300px', overflow: 'hidden' }));
    await becomes('dark', 'a short page with the night of its end under the menu');
    await page.evaluate(() => document.querySelector('main').removeAttribute('style'));
    await becomes('light', 'the rest of the page has come');
    expect(await page.evaluate(() => scrollY) === 0, 'the page has scrolled');
  });
  await v.close();
}

async function languages(browser) {
  const todo = cfg.languages.flatMap((code) => [320, 390].map((width) => [code, width]));
  await Promise.all([0, 1, 2, 3].map(async () => {
    for (let job; (job = todo.shift());) {
      const [code, width] = job, path = code ? `/${code}/team/` : '/team/', v = await open(browser, path, { width, height: 568, name: 'words-' + (code || 'en') + '-' }), { page } = v;
      await v.step(path + ' fits its bar and its list', async () => {
        const s = await v.rest('the pill', (n) => n.sun.shown === 1);
        expect(s.pill.width < 150 && s.word.left > s.pill.left + 12 && s.word.right < s.pill.right - 12 && !meet({ left: s.sun.x - 9, right: s.sun.x + 9, top: 0, bottom: 1 }, { ...s.word, top: 0, bottom: 1 }), 'the word does not fit: ' + show(s.word) + ' in ' + show(s.pill));
        await page.locator('.menu>summary').click();
        const list = await v.rest('the menu', (n) => n.open), clip = await page.evaluate(() => { const b = document.querySelector('.menu-box'), r = b.getBoundingClientRect(); return { top: r.top, over: b.scrollWidth - b.clientWidth }; });
        expect(clip.top >= 0 && clip.over <= 0 && list.glass.top >= 0, 'the list leaves the screen');
        expect(list.list.length === 7 && list.list.every((a) => a.left > list.glass.left + 16 && a.right < list.glass.right - 8), 'a name leaves the glass');
      });
      await v.close();
    }
  }));
}

async function saved(browser) {
  for (const [path, width] of [['/opportunities/', 390], ['/ar/opportunities/', 320]]) {
    const v = await open(browser, path, { width, height: 664, name: 'saved-', base: cfg.tray }), { page } = v, tray = () => page.evaluate(() => { const one = (q) => document.querySelector(q), b = (e) => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; }; return { ...b(one('#tray')), glass: b(one('#tray .glass')), form: getComputedStyle(one('#tray')).visibility, text: b(one('#tray-text')), open: one('#tray').classList.contains('open'), buttons: [...document.querySelectorAll('#tray-more button')].filter((e) => e.offsetWidth).map(b) }; });
    await v.step('saved listings share the row with Menu at ' + width, async () => {
      for (const n of [0, 1, 2]) await page.locator('[data-save]').nth(n).evaluate((e) => e.click());
      for (const n of [0, 1]) await page.locator('[data-compare]').nth(n).evaluate((e) => e.click());
      await page.evaluate(() => document.querySelector('.opp').scrollIntoView());
      await page.waitForTimeout(700);
      const t = await tray(), s = await v.see();
      expect(!meet(t, s.pill) && Math.abs(t.bottom - s.pill.bottom) < 1 && Math.abs(t.top - s.pill.top) < 1, `the listings at ${show(t)} and Menu at ${show(s.pill)} are not one row`);
      expect(t.left >= 0 && t.right <= width && t.text.top >= t.top && t.text.bottom <= t.bottom, 'the words leave the glass');
      await v.axe('saved');
      await page.locator('#tray-open').tap();
      await page.waitForTimeout(700);
      const o = await tray();
      expect(o.open && o.buttons.length === 3 && o.buttons.every((b) => b.top > o.glass.top && b.left > o.glass.left && b.right < o.glass.right && b.top > 0), 'the buttons do not lie in the glass');
      expect(await page.locator('#tray-open').getAttribute('aria-expanded') === 'true', 'nothing says that it is open');
      await page.locator('#show-saved').focus();
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      expect(!(await tray()).open && await page.evaluate(() => document.activeElement.id === 'tray-open'), 'Escape does not fold it and give the focus back');
      await page.keyboard.press('Enter');
      expect((await tray()).open, 'Enter does not open it');
      await page.keyboard.press('Shift+Tab');
      await page.waitForTimeout(400);
      expect(!(await tray()).open, 'it stays open when the focus leaves it');
      expect(await page.evaluate(() => { const e = document.activeElement, b = e.getBoundingClientRect(); return !!e.closest('.opp') && e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)); }), 'the button with the focus is covered');
      await page.locator('.menu>summary').tap();
      await v.rest('the menu', (n) => n.open);
      expect((await tray()).form === 'hidden', 'the open menu lies on the saved listings');
      await page.keyboard.press('Escape');
      await v.rest('the pill', (n) => !n.open);
      await page.waitForTimeout(500);
      expect((await tray()).form === 'visible', 'the saved listings do not come back');
      await page.locator('#tray-open').tap();
      await page.locator('#show-saved').tap();
      expect(!(await tray()).open && await page.locator('.opp:visible').count() === 3, 'Show saved does not show the three');
    });
    await v.close();
  }
}

const PARTS = { stands, tops, pulls, slides, keys, bare, turning, late, languages, saved };
run(async (browser) => {
  for (const part of cfg.parts) await PARTS[part](browser);
  if (!Object.keys(out.axe).length) {
    const v = await open(browser, '/about/');
    await v.axe('about');
    await v.close();
  }
}, { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
