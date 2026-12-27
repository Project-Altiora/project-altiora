const { cfg, out, expect, visit, run } = require('./browser_kit');
const { follow, loaded } = require('./film_ready');

const PHONE = { hasTouch: true, isMobile: true, deviceScaleFactor: 1 }, DESK = { deviceScaleFactor: 1 }, MOST = 1100;

const BARE = '.bare .words :is(h1,h1 *,p){color:transparent!important}';
const WATCH = () => {
  window.seen = { frames: 0 };
  const look = (now) => {
    const box = document.querySelector('.dawn');
    if (box) {
      seen.frames++;
      if (!seen.night) seen.night = now;
      if (box.matches('.on') && !seen.began) seen.began = now;
      if (box.matches('.off')) { seen.off = seen.off || now; seen.stays = (seen.stays || 0) + 1; }
    } else if (seen.night && !seen.gone) seen.gone = now;
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown', 'pointermove', 'focusin']) addEventListener(n, () => (seen[n] = seen[n] || performance.now()), { capture: true, passive: true });
};
const HOLD = () => {
  const later = window.setTimeout;
  window.setTimeout = (f, ms, ...rest) => (ms === 1500 ? 0 : later(f, ms, ...rest));
  const keep = () => {
    for (const a of document.getAnimations()) if (a.effect.target && a.effect.target.closest('.dawn') && a.playState === 'running') { a.pause(); a.currentTime = window.moment || 0; }
    requestAnimationFrame(keep);
  };
  requestAnimationFrame(keep);
  window.to = (t) => {
    window.moment = t;
    for (const a of document.getAnimations()) if (a.effect.target && a.effect.target.closest('.dawn')) { a.pause(); a.currentTime = t; }
    return new Promise((done) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(done)), 330));
  };
};

async function open(browser, path, { width = 1440, height = 900, name = '', hold = false, late = false, wait = true, ...context } = {}) {
  const v = await visit(browser, { width, name, allowed: [[503, '/api/']], options: { height, context: { ...(width < 1000 ? PHONE : DESK), ...context } } });
  await v.ctx.addInitScript(WATCH);
  if (hold) await v.ctx.addInitScript(HOLD);
  if (late) await v.page.route('**/still-hero-*', () => {});
  await v.page.goto(cfg.base + path, { waitUntil: wait && !late ? 'load' : 'commit' });
  return v;
}
const state = (page) => page.evaluate(() => ({ night: !!document.querySelector('.dawn') || document.documentElement.classList.contains('unlit'), tone: document.documentElement.dataset.tone || '', top: document.documentElement.dataset.top || '', ...seen }));
const over = (page) => page.waitForFunction(() => seen.gone && !document.documentElement.classList.contains('unlit'), null, { timeout: 6000 });

async function opens(browser) {
  for (const [path, width, height] of [['/', 1440, 900], ['/', 390, 844], ['/ar/', 390, 664], ['/bn/', 820, 1180]]) {
    const v = await open(browser, path, { width, height, name: `opens${path}${height}-` }), { page } = v;
    await v.step('the site opens at night and it is light again soon', async () => {
      await over(page);
      const s = await state(page);
      expect(s.began, 'the dawn never began');
      expect(s.off - s.began < MOST, `it takes ${Math.round(s.off - s.began)} ms`);
      expect(!(s.stays > 2), `the night stays for ${s.stays} frames after its end`);
      expect(!s.tone && !s.top, 'the header still believes it is night');
      const left = await page.evaluate(() => [document.querySelectorAll('.dawn').length, document.querySelectorAll('h1').length, document.querySelectorAll('.hero .words').length, localStorage.length + sessionStorage.length + document.cookie.length].join());
      expect(left === '0,1,1,0', 'left behind: ' + left);
    });
    await v.close();
  }
}

async function words(browser) {
  const jobs = [['/', 1440, 900], ['/', 390, 844], ['/', 390, 664], ['/ar/', 1440, 900], ['/ru/', 390, 664], ['/hi/', 820, 1180], ['/fr/', 844, 390], ['/', 1920, 1080], ['/', 1440, 900, true]];
  await Promise.all([0, 1].map(async () => {
    for (let job; (job = jobs.shift());) {
      const [path, width, height, late] = job, v = await open(browser, path, { width, height, late, hold: true, name: `words${path}${height}${late ? '-late' : ''}-` }), { page } = v;
      await v.step('the words stand still and are easy to read at every moment', async () => {
        await page.waitForSelector('.dawn.on', { state: 'attached' });
        await page.evaluate(() => document.fonts.ready.then(() => 1));
        await page.addStyleTag({ content: BARE });
        for (const t of [0, 120, 200, 240, 280, 320, 360, 400, 440, 500, 600, 790]) {
          await page.evaluate((t) => to(t), t);
          const { apart, lines, line } = await page.evaluate(() => {
            const all = [...document.querySelectorAll('.hero .words')], text = (box) => {
              const found = [], w = document.createTreeWalker(box, 4), r = document.createRange();
              while (w.nextNode()) if (w.currentNode.data.trim()) { r.selectNodeContents(w.currentNode); for (const b of r.getClientRects()) if (b.width > 2) found.push([b.x, b.y, b.width, b.height]); }
              return found;
            };
            const [real, ...copies] = all.map(text);
            return { apart: Math.max(...copies.flatMap((c) => c.flatMap((b, i) => b.map((n, k) => Math.abs(n - real[i][k]))))), lines: real, line: document.querySelector('.ink').getBoundingClientRect().bottom, inks: all.map((e) => getComputedStyle(e.querySelector('p')).color) };
          });
          expect(apart < .1, `at ${t} ms the words of the night stand ${apart.toFixed(2)} px beside those of the day`);
          await page.evaluate(() => document.documentElement.classList.add('bare'));
          const back = (await page.screenshot()).toString('base64');
          await page.evaluate(() => document.documentElement.classList.remove('bare'));
          const low = await page.evaluate(measure, [back, lines, line]);
          out.data[path + width + 'x' + height] = Math.min(out.data[path + width + 'x' + height] || 99, low.near);
          expect(low.far >= 4.5, `at ${t} ms a word has only ${low.far.toFixed(2)}:1`);
          expect(low.near >= 2.6, `at ${t} ms a word at the edge of the light has only ${low.near.toFixed(2)}:1`);
        }
      });
      await v.close();
    }
  }));
}
const measure = async ([data, lines, line]) => {
  const image = new Image(), sheet = document.createElement('canvas');
  image.src = 'data:image/png;base64,' + data;
  await image.decode();
  [sheet.width, sheet.height] = [image.width, image.height];
  const pen = sheet.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  const light = (c) => c.map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((sum, v, k) => sum + v * [.2126, .7152, .0722][k], 0);
  const cream = light([255, 245, 230]), ink = light([55, 26, 38]), got = { near: 99, far: 99 }, edge = .16 * innerHeight;
  for (const [x, y, w, h] of lines) {
    if (y < 0 || y + h > image.height) continue;
    const d = pen.getImageData(Math.max(0, x), y, w, h);
    const each = { near: [], far: [] };
    for (let j = 0; j < d.height; j += 3) for (let i = 0; i < d.width; i += 5) {
      const k = (j * d.width + i) * 4, back = light([d.data[k], d.data[k + 1], d.data[k + 2]]), front = y + j < line ? cream : ink;
      each[Math.abs(y + j - line) < edge ? 'near' : 'far'].push((Math.max(back, front) + .05) / (Math.min(back, front) + .05));
    }
    for (const n of ['near', 'far']) if (each[n].length > 40) got[n] = Math.min(got[n], each[n].sort((a, b) => a - b)[Math.floor(each[n].length / 50)]);
  }
  return got;
};

const HANDS = {
  wheel: async (v) => { await v.page.mouse.move(500, 400); await v.page.mouse.wheel(0, 100); },
  touch: async (v) => {
    const cdp = await v.ctx.newCDPSession(v.page), send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 190, y }] });
    await send('touchStart', 600);
    for (let y = 588; y > 540; y -= 12) await send('touchMove', y);
    await send('touchEnd');
  },
  key: (v) => v.page.keyboard.press('ArrowDown'),
};

async function ends(browser) {
  for (const [hand, width] of [['wheel', 1440], ['key', 1440], ['touch', 390]]) {
    const v = await open(browser, '/', { width, height: width > 1000 ? 900 : 844, name: hand + '-' }), { page } = v;
    await v.step('it ends the night at once, and it still counts', async () => {
      await page.waitForSelector('.dawn.on', { state: 'attached' });
      await HANDS[hand](v);
      await over(page);
      const s = await state(page), hit = s[{ wheel: 'wheel', key: 'keydown', touch: 'touchstart' }[hand]];
      expect(s.off - hit < 60, `the night answers after ${Math.round(s.off - hit)} ms`);
      expect(s.gone - hit < 330, `the night is gone after ${Math.round(s.gone - hit)} ms`);
      await page.waitForFunction(() => +getComputedStyle(document.querySelectorAll('.scene .words')[1]).opacity === 1, null, { timeout: 5000 }).catch(() => { throw new Error('the push did not go to Health'); });
    });
    await v.close();
  }
  const v = await open(browser, '/', { name: 'press-' }), { page } = v;
  await v.step('a link can be pressed in the night', async () => {
    await page.waitForSelector('.dawn', { state: 'attached' });
    await page.mouse.click(...await page.evaluate(() => { const b = document.querySelector('.nav a[href*="team"]').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }));
    await page.waitForURL('**/team/');
  });
  await v.close();
}

async function once(browser) {
  const v = await open(browser, '/', { name: 'once-' }), { page } = v, none = async (what) => { await page.waitForTimeout(150); const s = await state(page); expect(!s.night && !s.frames, 'it is night again ' + what); };
  await v.step('only the first page of a visit opens at night', async () => {
    expect((await state(page)).frames, 'no night at the start of a visit');
    await over(page);
    await page.reload();
    await none('after a reload');
    await page.goto(cfg.base + '/about/');
    await page.goBack();
    await none('after Back');
    await page.goto(cfg.base + '/about/');
    await page.locator('.brand').first().click();
    await page.waitForURL(cfg.base + '/');
    await none('after a press on the logo');
    await page.goto(cfg.base + '/');
    await none('for the same address in the same tab');
  });
  await v.close();
  for (const [name, path, context] of [['a link to a stage', '/#knowledge', {}], ['reduced motion', '/', { reducedMotion: 'reduce' }], ['forced colours', '/', { forcedColors: 'active' }], ['more contrast', '/', { contrast: 'more' }], ['data saving', '/', { save: true }], ['no scripts', '/', { javaScriptEnabled: false }]]) {
    const { save, ...rest } = context, w = await visit(browser, { width: 1440, name: name.replace(/ /g, '-') + '-', allowed: [[503, '/api/']], options: { context: { ...DESK, ...rest } } });
    await w.step('no night with ' + name, async () => {
      if (save) await w.ctx.addInitScript(() => Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true }) }));
      if (rest.javaScriptEnabled !== false) await w.ctx.addInitScript(WATCH);
      await w.page.goto(cfg.base + path);
      if (rest.javaScriptEnabled === false) return expect(await w.page.locator('.hero h1').isVisible() && !await w.page.locator('.dawn').count(), 'the opening is not plain');
      const s = await state(w.page);
      expect(!s.night && !s.frames && (path !== '/' || !s.tone), 'it opens at night');
    });
    await w.close();
  }
}

async function slow(browser) {
  const v = await visit(browser, { width: 1440, name: 'slow-', allowed: [[503, '/api/']], options: { context: DESK } }), { page } = v;
  await v.step('a picture that comes late holds nothing: the words are there, and it gets light without it', async () => {
    await v.ctx.addInitScript(WATCH);
    await page.route('**/still-hero-*', async (r) => { await new Promise((go) => setTimeout(go, 3500)); await r.continue().catch(() => {}); });
    await page.goto(cfg.base + '/', { waitUntil: 'commit' });
    await page.waitForSelector('.dawn .ink:not(.day) h1', { state: 'attached' });
    await over(page);
    const s = await state(page);
    expect(s.began - s.night > 700 && s.began - s.night < 2400, `the dawn waits ${Math.round(s.began - s.night)} ms for its picture`);
  });
  await v.close();
}

async function same(browser) {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const shots = [];
    for (const dawn of [true, false]) {
      const v = await visit(browser, { width, name: 'same-' + dawn + '-', allowed: [[503, '/api/']], options: { height, context: width < 1000 ? PHONE : DESK } }), { page } = v;
      await v.step('the day is the same after a night as without one', async () => {
        await follow(page);
        if (dawn) await v.ctx.addInitScript(WATCH);
        await page.goto(cfg.base + '/');
        if (!dawn) await page.reload();
        else await over(page);
        await loaded(page);
        await page.waitForTimeout(400);
        shots.push((await page.screenshot()).toString('base64'));
        if (shots.length === 2) {
          const off = await page.evaluate(async (list) => {
            const [a, b] = await Promise.all(list.map(async (data) => {
              const image = new Image(), c = document.createElement('canvas');
              image.src = 'data:image/png;base64,' + data;
              await image.decode();
              [c.width, c.height] = [image.width, image.height];
              const pen = c.getContext('2d');
              pen.drawImage(image, 0, 0);
              return pen.getImageData(0, 0, c.width, c.height).data;
            }));
            let many = 0;
            for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) many++;
            return many / (a.length / 4);
          }, shots);
          expect(off < .001, `${(off * 100).toFixed(2)} % of the picture differs`);
        }
      });
      await v.close();
    }
  }
}

const PARTS = { opens, words, ends, once, slow, same };
run(async (browser) => {
  for (const part of cfg.parts) await PARTS[part](browser);
  const v = await visit(browser, { width: 390, name: 'after-', options: { context: PHONE } });
  await v.page.goto(cfg.base + '/');
  await v.page.waitForTimeout(1500);
  await v.axe('home');
  await v.close();
}, { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
