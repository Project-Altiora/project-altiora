const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { HOLD } = require('./held_clock.js');

const PLACES = ['/#health', '/#knowledge', '/#opportunity', '/programmes/', '/programmes/mental-health-wellbeing/', '/team/', '/start/', '/opportunities/'];
const LANGUAGES = ['', 'zh/', 'hi/', 'es/', 'ar/', 'fr/', 'bn/', 'pt/', 'id/', 'ur/', 'ru/'];
const FRAME = 1000 / 60, MOST = 90;

const TOOLS = () => {
  const box = (e) => { const { left, right, top, bottom, width, height } = e.getBoundingClientRect(); return { left, right, top, bottom, width, height }; };
  const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return box(r); };
  const seen = (e) => {
    const b = words(e), [, right = 0, , left = 0] = (getComputedStyle(e).clipPath.match(/-?[\d.]+px/g) || []).map(parseFloat), o = box(e);
    return { ...b, left: Math.max(b.left, o.left + left), right: Math.min(b.right, o.right - right) };
  };
  window.head = () => {
    const bar = document.querySelector('.bar'), links = [...bar.querySelectorAll('.nav a')], suns = bar.querySelectorAll('.sun'), names = bar.querySelectorAll('.name'), here = (a) => a.matches('.here,[aria-current]');
    return {
      glass: box(bar.querySelector('.glass')), links: links.map((a) => words(a.lastChild)), pills: links.map(box), solid: +getComputedStyle(bar.querySelector('.nav')).opacity,
      logo: box(bar.querySelector('.brand').firstElementChild), name: { ...seen(names[0]), shown: +getComputedStyle(names[0]).opacity }, names: names.length, globe: box(bar.querySelector('.langs-bar svg')),
      sun: suns.length ? { ...box(suns[0]), shown: +suns[0].style.opacity } : null, suns: suns.length, slim: +bar.style.getPropertyValue('--slim'),
      here: links.findIndex(here), marked: links.filter(here).length, rtl: document.dir === 'rtl',
    };
  };
};
const middle = (b) => (b.left + b.right) / 2;
const apart = (a, b) => Math.max(b.left - a.right, a.left - b.right);
const within = (a, b) => a.left > b.left && a.right < b.right && a.top > b.top - 1 && a.bottom < b.bottom + 1;

async function open(browser, path, options = {}) {
  const v = await visit(browser, { width: 1440, ...options }), { page } = v;
  await v.ctx.addInitScript(HOLD);
  await v.ctx.addInitScript(TOOLS);
  await page.goto(cfg.base + path);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(600);
  return Object.assign(v, {
    head: () => page.evaluate(() => head()),
    down: (y) => page.evaluate((to) => { scrollTo({ top: to, behavior: 'instant' }); dispatchEvent(new Event('scroll')); }, y),
    async point(n) {
      const b = (await page.evaluate(() => head())).links[n];
      await page.mouse.move(middle(b), (b.top + b.bottom) / 2);
      await page.waitForTimeout(40);
    },
    async freeze() {
      await page.evaluate(() => hold());
      for (let i = 0; i < 60; i++) if (!await page.evaluate(() => pass(100))) return;
      throw new Error('the header never comes to rest');
    },
    frames: (ms) => page.evaluate((all) => Array.from({ length: Math.round(all / (1000 / 60)) }, () => (pass(1000 / 60), head())), ms),
  });
}

async function rims(page, lab) {
  await page.evaluate(TOOLS);
  const h = await page.evaluate(() => head()), clip = { x: 0, y: Math.round(h.glass.bottom) - 14, width: page.viewportSize().width, height: 18 }, shot = async () => (await page.screenshot({ clip })).toString('base64');
  const marked = await shot();
  await page.evaluate(() => document.head.append(Object.assign(document.createElement('style'), { textContent: '.sun,.nav a::before{visibility:hidden!important}' })));
  return { here: h.here, marked: h.marked, off: await lab.evaluate(async ([pictures, at, wide]) => {
    const light = (c) => [...c].slice(0, 3).map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], .05);
    const [one, two] = await Promise.all(pictures.map(async (data) => {
      const image = new Image(), sheet = document.createElement('canvas');
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      [sheet.width, sheet.height] = [image.width, image.height];
      const pen = sheet.getContext('2d', { willReadFrequently: true }), k = image.width / wide;
      pen.drawImage(image, 0, 0);
      return at.map((x) => Array.from({ length: image.height }, (_, y) => light(pen.getImageData(Math.round(x * k), y, 1, 1).data)));
    }));
    return one.map((row, i) => Math.max(...row.map((v, y) => Math.max(v, two[i][y]) / Math.min(v, two[i][y]))));
  }, [[marked, await shot()], h.pills.map(middle), clip.width]) };
}

async function marks(browser) {
  const lab = await browser.newPage();
  const some = ['/#opportunity', '/programmes/', '/help/'], real = PLACES.filter((p) => p[1] !== '#');
  for (const [name, context, places] of [['', {}, PLACES], ['calm-', { reducedMotion: 'reduce' }, PLACES], ['bare-', { javaScriptEnabled: false }, real], ['light-', { extraHTTPHeaders: { 'Save-Data': 'on' } }, some], ['strong-', { contrast: 'more' }, some]]) for (const path of places) {
    const v = await visit(browser, { width: 1440, name: 'mark-' + name, options: { context } });
    await v.step(path + ' shows where you are, once', async () => {
      await v.page.goto(cfg.base + path);
      await v.page.waitForTimeout(path[1] === '#' ? 1500 : 500);
      const { here, marked, off } = await rims(v.page, lab);
      expect(marked === 1, marked + ' links are marked');
      out.data[name + path] = off.map((k) => +k.toFixed(2));
      expect(off[here] >= 3, `the mark under link ${here} stands out by ${off[here].toFixed(2)} only`);
      off.forEach((k, i) => i === here || expect(k < 1.1, `link ${i} looks marked as well (${k.toFixed(2)})`));
    });
    await v.close();
  }
  await lab.close();
}

async function slides(browser) {
  const v = await open(browser, '/team/', { name: 'slide-' }), { page } = v;
  const steady = (all, to, what, from) => all.reduce((was, h, i) => {
    expect(h.suns === 1 && h.sun.shown === 1, `${what}, frame ${i}: ${h.suns} suns, ${h.sun.shown} of it shown`);
    expect(Math.abs(h.sun.width / from.sun.width - 1) < .01 && Math.abs(h.sun.height / from.sun.height - 1) < .07, `${what}, frame ${i}: the sun is stretched`);
    expect(Math.abs(middle(h.sun) - middle(was.sun)) < MOST, `${what}, frame ${i}: the sun jumps by ${Math.abs(middle(h.sun) - middle(was.sun)).toFixed(0)} px`);
    const side = Math.sign(middle(from.sun) - middle(h.links[to])), past = side * (middle(h.sun) - middle(h.links[to]));
    expect(!side || past > -3, `${what}, frame ${i}: the sun swings past its link by ${(-past).toFixed(1)} px`);
    return h;
  }, from);
  await v.step('the sun slides to the link you point at, in one piece, and turns round halfway', async () => {
    await v.freeze();
    const rest = await v.head();
    expect(Math.abs(middle(rest.sun) - middle(rest.links[4])) < 1, 'the sun is not under Team');
    await v.point(0);
    const out_ = await v.frames(130), half = steady(out_, 0, 'to Health', rest);
    expect(middle(out_[0].sun) < middle(rest.sun), 'the first frame shows nothing');
    expect(middle(half.sun) > middle(half.links[0]) + 40, 'it was there before it could be turned round');
    await page.mouse.move(700, 500);
    await page.waitForTimeout(40);
    const back = await v.frames(520), end = steady(back, 4, 'back to Team', half);
    expect(Math.abs(middle(end.sun) - middle(end.links[4])) < 1, 'the sun does not come back');
    await v.point(0);
    const there = (await v.frames(500)).findIndex((h) => Math.abs(middle(h.sun) - middle(h.links[0])) < 2) * FRAME;
    expect(there > 0 && there <= 400, 'the sun needs ' + there.toFixed(0) + ' ms to the far end of the menu');
  });
  await v.close();
}

async function shrinks(browser) {
  for (const width of [1440, 1024]) {
    const v = await open(browser, '/programmes/', { width, name: 'shrink-' });
    const whole = (h, was, what) => {
      const words = h.links.concat(h.name.shown ? h.name : []);
      expect(h.names === 1 && h.suns === 1 && h.solid === 1, what + ': something is drawn twice or see-through');
      expect(h.links.every((b, i) => Math.abs(b.left - was.links[i].left) < .6 && Math.abs(b.width - was.links[i].width) < .1), what + ': the words of the menu move sideways or change size');
      expect(h.links.every((b, i) => i === 0 || apart(b, h.links[i - 1]) > 8), what + ': words of the menu touch');
      expect(!h.name.shown || (apart(h.name, h.pills[0]) > 4 && apart(h.name, h.logo) > 2), what + ': the name is drawn over its neighbours');
      expect(apart(h.logo, h.pills[0]) > 8 && apart(h.globe, h.pills[h.pills.length - 1]) > 8, what + ': the logo or the language sign touches the menu');
      expect(words.concat(h.logo, h.globe).every((b) => within(b, h.glass)), what + ': something sticks out of the glass');
      expect(Math.abs(middle(h.sun) - middle(h.links[3])) < 1, what + ': the sun leaves its link');
    };
    await v.step('the bar closes round the menu and opens again, whole in every frame', async () => {
      await v.freeze();
      const full = await v.head();
      whole(full, full, 'at the top');
      await v.down(700);
      const down = await v.frames(420);
      down.forEach((h, i) => whole(h, full, `closing, frame ${i}`));
      const slim = down[down.length - 1], near = down.findIndex((h) => h.slim > .97) * FRAME;
      expect(down[0].slim > 0, 'the first frame shows nothing');
      expect(near > 0 && near <= 320, 'the bar needs ' + near.toFixed(0) + ' ms to close');
      down.forEach((h, i) => i && expect(h.glass.height <= down[i - 1].glass.height + .01 && h.glass.width <= down[i - 1].glass.width + .01, `closing, frame ${i}: the glass grows`));
      expect(slim.glass.height < full.glass.height * .84 && slim.glass.width < full.glass.width * .8, 'the bar has not shrunk');
      expect(slim.glass.top < full.glass.top, 'the slim bar does not move up');
      expect(slim.pills.every((b) => b.height >= 36), 'the links of the slim bar are too low to press');
      await v.down(0);
      const up = await v.frames(120), half = up[up.length - 1];
      up.forEach((h, i) => whole(h, full, `opening, frame ${i}`));
      expect(half.slim > .05 && half.slim < .95, 'nothing to turn round');
      await v.down(700);
      const again = await v.frames(420);
      again.forEach((h, i) => { whole(h, full, `turned round, frame ${i}`); expect(Math.abs(h.slim - (i ? again[i - 1] : half).slim) < .35, `turned round, frame ${i}: the bar jumps`); });
      await v.down(0);
      const last = (await v.frames(600)).pop();
      expect(Math.abs(last.glass.width - full.glass.width) < .5 && last.name.shown === 1, 'the bar does not grow back');
    });
    await v.step('what lies beside the slim bar can be pressed, what lies under it cannot', async () => {
      await v.down(700);
      await v.frames(700);
      const wrong = await v.page.evaluate(() => {
        const g = document.querySelector('.bar .glass').getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect(), found = [], mine = (x, y) => !!document.elementFromPoint(x, y).closest('.bar');
        for (let y = g.top + 6; y < g.bottom - 5; y += 7) for (let x = g.left + 24; x < g.right - 24; x += 9) if (!mine(x, y)) found.push(`a hole in the bar at ${x.toFixed()}, ${y.toFixed()}`);
        for (let y = bar.top + 4; y < bar.bottom; y += 7) for (const x of [bar.left + 8, g.left - 6, g.right + 6, bar.right - 8]) if (mine(x, y)) found.push(`the bar catches presses beside it at ${x.toFixed()}, ${y.toFixed()}`);
        return found;
      });
      expect(!wrong.length, wrong.slice(0, 4).join('; '));
    });
    await v.close();
  }
}

async function keys(browser) {
  const v = await open(browser, '/programmes/', { name: 'keys-' }), { page } = v;
  const settled = async () => { await page.waitForTimeout(700); return v.head(); };
  await v.step('the keyboard opens the bar to its full size, and the sun follows the focus', async () => {
    await v.down(700);
    expect((await settled()).slim === 1, 'the bar is not slim');
    await v.axe('slim');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await v.down(700);
    let h = await settled();
    expect(await page.evaluate(() => document.activeElement.matches('.brand')), 'the second Tab is not the logo');
    expect(h.slim === 0 && h.name.shown === 1, 'the bar stays slim under the keyboard');
    await page.keyboard.press('Tab');
    h = await settled();
    expect(Math.abs(middle(h.sun) - middle(h.links[0])) < 1, 'the sun does not follow the focus');
    await page.evaluate(() => document.activeElement.blur());
    h = await settled();
    expect(h.slim === 1 && Math.abs(middle(h.sun) - middle(h.links[3])) < 1, 'the bar or the sun does not go back');
  });
  await v.step('the list of languages opens under the slim bar and holds its size', async () => {
    await page.locator('.langs-bar summary').click();
    await settled();
    const read = () => page.evaluate(() => { const [g, l] = ['.hold>.glass', '.langs-bar .glass'].map((q) => document.querySelector(q).getBoundingClientRect()); return { gap: l.top - g.bottom, left: l.left, right: innerWidth - l.right, high: l.height, wide: g.width }; });
    const list = await read();
    expect(Math.abs(list.gap - 10) < 2 && list.high > 150, `the list hangs ${list.gap.toFixed(1)} px under the bar and is ${list.high.toFixed()} px high`);
    expect(list.left > 0 && list.right > 0, 'the list leaves the screen');
    await v.down(0);
    await settled();
    expect(Math.abs((await read()).wide - list.wide) < .5, 'the bar changes its size under the open list');
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.activeElement.blur());
    expect((await settled()).slim === 0, 'the bar does not open after the list');
  });
  await v.close();
}

async function carries(browser) {
  const v = await open(browser, '/programmes/', { name: 'carry-' }), { page } = v;
  await v.ctx.addInitScript(() => addEventListener('passing', () => queueMicrotask(() => (window.first = head()))));
  await page.exposeFunction('noted', (h) => { v.last = h; });
  const note = () => page.evaluate(() => addEventListener('pageswap', () => noted(head())));
  const same = async (what, path) => {
    await page.waitForURL('**' + path);
    await page.waitForFunction(() => window.first && document.documentElement.dataset.passage === 'done', null, { timeout: 5000 });
    const { last } = v, first = await page.evaluate(() => window.first);
    expect(last, what + ': the old page left without a word');
    expect(first.sun && first.sun.shown === last.sun.shown, what + ': the sun is gone');
    expect(Math.abs(middle(first.sun) - middle(last.sun)) < MOST, `${what}: the sun jumps from ${middle(last.sun).toFixed()} to ${middle(first.sun).toFixed()}`);
    expect(Math.abs(first.slim - last.slim) < .35, `${what}: the bar jumps from ${last.slim} to ${first.slim}`);
    v.last = null;
  };
  await v.step('one header all the way: the sun and the size of the bar carry over to the next page', async () => {
    await page.reload();
    await page.waitForLoadState('networkidle');
    await v.down(700);
    await page.waitForTimeout(700);
    await note();
    await page.locator('.nav a[href$="team/"]').click();
    await same('to Team', '/team/');
    await page.waitForTimeout(700);
    await note();
    await page.evaluate(() => history.back());
    await same('back to What we do', '/programmes/');
    await page.waitForTimeout(700);
    expect((await v.head()).slim === 1, 'back in the middle of the page the bar is not slim');
  });
  await v.close();
}

async function calm(browser) {
  const v = await open(browser, '/programmes/', { name: 'calm-', options: { context: { reducedMotion: 'reduce' } } }), { page } = v;
  await v.step('with reduced motion nothing slides and nothing shrinks', async () => {
    const full = await v.head();
    await v.point(0);
    await v.down(700);
    for (let i = 0; i < 6; i++) {
      const h = await v.head();
      expect(h.slim === 0 && Math.abs(h.glass.width - full.glass.width) < .1, 'the bar changes its size');
      expect(Math.abs(middle(h.sun) - middle(h.links[3])) < 1, 'the sun leaves the page it marks');
      await page.waitForTimeout(40);
    }
    expect(await page.evaluate(() => +getComputedStyle(document.querySelector('.nav a:hover'), '::after').opacity > .5), 'the link under the pointer has no line');
  });
  await v.close();
}

async function rests(browser) {
  for (const path of ['/programmes/', '/team/']) {
    const v = await open(browser, path, { name: 'rest-' }), { page } = v;
    await v.step(path + ' at rest nothing runs in the header', async () => {
      await v.down(500);
      await page.waitForTimeout(1500);
      const n = await page.evaluate(async () => { let n = 0; const real = requestAnimationFrame; window.requestAnimationFrame = (f) => (n++, real(f)); await new Promise((ok) => setTimeout(ok, 1000)); return n; });
      expect(n === 0, n + ' frames were asked for in a second');
    });
    await v.close();
  }
}

async function languages(browser) {
  for (const width of [1021, 1180, 1321, 1440]) {
    const v = await visit(browser, { width, name: 'tongues-' }), { page } = v;
    await v.ctx.addInitScript(TOOLS);
    for (const code of LANGUAGES) await v.step((code || 'en/') + ' fits, full and slim', async () => {
      await page.goto(cfg.base + '/' + code + 'programmes/');
      for (const y of [0, 500]) {
        await page.evaluate((to) => scrollTo({ top: to, behavior: 'instant' }), y);
        await page.waitForFunction((slim) => head().slim === slim, +(y > 0), { timeout: 4000 });
        await page.waitForTimeout(60);
        const h = await page.evaluate(() => head()), what = y ? 'slim' : 'full', edge = [h.links[0], h.links[h.links.length - 1]];
        expect(h.links.concat(h.logo, h.globe, y ? [] : h.name).every((b) => within(b, h.glass)), what + ': something sticks out of the glass');
        expect(apart(y ? h.logo : h.name, h.pills[0]) > 12, `${what}: ${y ? 'the logo' : 'the name'} is ${apart(y ? h.logo : h.name, h.pills[0]).toFixed(1)} px from the menu`);
        expect(apart(h.globe, h.pills[h.pills.length - 1]) > 12, `${what}: the language sign is ${apart(h.globe, h.pills[h.pills.length - 1]).toFixed(1)} px from the menu`);
        expect(h.rtl === /ar|ur/.test(code) && (h.rtl ? edge[0].left > edge[1].right : edge[0].right < edge[1].left), what + ': the menu runs the wrong way');
        expect(Math.abs(middle(h.sun) - middle(h.links[3])) < 1, what + ': the sun is not under its word');
      }
    });
    if (width === 1440) await v.axe('slim');
    await v.fits('header');
    await v.close();
  }
}

const parts = { marks, slides, shrinks, keys, carries, calm, rests, languages };
run(async (browser) => { for (const name of cfg.parts || Object.keys(parts)) await parts[name](browser); }, { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
