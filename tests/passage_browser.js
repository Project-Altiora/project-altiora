const { cfg, out, expect, visit, run } = require('./browser_kit.js');

const WIDE = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 }, TABLET = { width: 768, height: 1024 };
const code = cfg.code || '', at = (path) => cfg.base + (code ? '/' + code : '') + path;
const HEALTH = 'a[href*="global-health"]', MENTAL = 'a[href*="mental-health"]', YOUTH = 'a[href*="youth-innovation"]';

async function open(browser, path, size = WIDE, { context = {}, name = '', ready = true, allowed = [], before } = {}) {
  const small = size.width < 700, kit = await visit(browser, { width: size.width, name: (code || 'en') + '-' + name + '-', allowed, options: { height: size.height, context: { userAgent: undefined, deviceScaleFactor: 1, hasTouch: small, isMobile: small, ...context } } }), { page } = kit;
  await page.addInitScript(() => { const raf = window.requestAnimationFrame; window.beats = 0; window.requestAnimationFrame = (f) => raf((t) => { window.beats++; f(t); }); });
  if (before) await before(page);
  await page.goto(at(path));
  if (ready) await wake(page);
  const nav = (part) => `${size.width <= 1020 ? '.menu-box' : '.nav'} > a[href*="${part}"]`;
  const ok = (what, good, seen) => { if (!good) out.problems.push(`${code || 'en'} ${name} ${size.width}: ${what}${seen === undefined ? '' : ': ' + JSON.stringify(seen).slice(0, 700)}`); };
  return Object.assign(kit, { nav, ok, tag: name });
}
async function wake(page) {
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 60000 });
  if (await page.evaluate(() => !!document.querySelector('.film .stage'))) await page.waitForFunction(() => document.querySelector('.drawn'), null, { timeout: 60000 });
  await page.evaluate(() => { document.kept = true; });
}
const still = (page) => page.waitForFunction(() => window.altioraPassage && !altioraPassage.goal && !altioraPassage.moving && altioraPassage.cloud.state === 'off' && altioraPassage.ways.every((w) => w.state === 'off'), null, { timeout: 60000 });
const press = (page, what) => page.evaluate((s) => { const a = document.querySelector(s); if (!a) throw new Error('nothing to press: ' + s); a.focus({ preventScroll: true }); a.click(); }, what);
const back = async (page, way = 'back') => { await page.evaluate((way) => history[way](), way); await page.waitForTimeout(60); await still(page); };
const jump = async (page, y) => { await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(400); };
const state = (page) => page.evaluate(() => {
  const many = (s) => document.querySelectorAll(s).length, focus = document.activeElement;
  return {
    path: location.pathname + location.search + location.hash, same: !!document.kept, title: document.title, h1: (document.querySelector('h1') || {}).textContent, y: Math.round(scrollY), length: history.length,
    one: ['main', 'body>footer', 'header', 'title', 'link[rel=canonical]', 'h1'].map(many).join(), base: many('base'), mark: [...document.querySelectorAll('header [aria-current="page"]')].map((a) => a.pathname),
    focus: focus.className + '|' + focus.textContent.slice(0, 60), sheets: [...document.querySelectorAll('head link[rel=stylesheet],head style')].filter((l) => l.media !== 'not all').map((l) => (l.href || 'home').split('/').pop().split('.')[0]).join(),
  };
});
const ONE = '1,1,1,1,1,1';
const ways = (page) => page.evaluate(() => ({ door: altioraPassage.ways[0].state, listing: altioraPassage.ways[1].state, cloud: altioraPassage.cloud.state }));
const bare = (page) => page.evaluate(() => {
  const left = [];
  for (const el of document.querySelectorAll('header .cover')) if (getComputedStyle(el).visibility !== 'hidden' || el.classList.contains('full')) left.push('a cover still lies there: ' + el.className);
  if (document.querySelector('header .cover a')) left.push('links are left in a cover');
  for (const el of document.querySelectorAll('.prog-hero .art,.page-head,.opp')) if (getComputedStyle(el).visibility !== 'visible' || +getComputedStyle(el).opacity < 1) left.push('hidden for good: ' + el.className);
  if (document.querySelector('base')) left.push('the other address is still set');
  return left;
});
const compare = (page, a, b) => page.evaluate(async (shots) => {
  const [p, q] = await Promise.all(shots.map(async (s) => { const i = new Image(), c = document.createElement('canvas'); i.src = 'data:image/png;base64,' + s; await i.decode(); c.width = i.width; c.height = i.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; }));
  let sum = 0, far = 0;
  for (let i = 0; i < p.length; i += 4) { const d = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])); sum += d; if (d > 40) far++; }
  return { mean: sum / (p.length / 4), far: far / (p.length / 4) };
}, [a, b]);
const picture = async (page, clip) => (await page.screenshot({ clip })).toString('base64');

const CHECKS = {
  async links(browser) {
    for (const size of [WIDE, PHONE]) {
      const kit = await open(browser, '/team/', size, { name: 'links' }), { page, ok, nav } = kit;
      await kit.step('through the menu, into a programme, and back', async () => {
        const first = await state(page);
        await jump(page, 260);
        const { y } = await state(page);
        await press(page, nav('programmes'));
        await still(page);
        let s = await state(page);
        ok('What we do comes without a load, at its top', s.same && /programmes\/$/.test(s.path) && s.y === 0 && s.length === first.length + 1, s);
        ok('its title and heading', s.title !== first.title && s.h1 && s.h1 !== first.h1, s);
        ok('there is one of everything', s.one === ONE && s.base === 0, s);
        ok('the header marks the new page', s.mark.length >= 1 && s.mark.every((m) => /programmes/.test(m)), s.mark);
        ok('a screen reader starts at the top of the new page', /^sr-only/.test(s.focus) && s.focus.includes(s.title.slice(0, 20)), s.focus);
        ok('only its own style sheets count', s.sheets === 'site,programmes', s.sheets);
        ok('nothing is left over', !(await bare(page)).length, await bare(page));
        await press(page, 'main .programme-link[href*="global-health"]');
        await still(page);
        s = await state(page);
        ok('a programme comes', s.same && /global-health-literacy\/$/.test(s.path) && s.y === 0 && s.one === ONE, s);
        await back(page);
        s = await state(page);
        ok('Back', s.same && /programmes\/$/.test(s.path) && s.one === ONE, s);
        ok('Back puts the focus on the link one pressed', /programme-link/.test(s.focus), s.focus);
        await back(page);
        s = await state(page);
        ok('Back again, to the same place', s.same && /team\/$/.test(s.path) && Math.abs(s.y - y) < 2 && s.sheets === 'site,team', [s, y]);
        await back(page, 'forward');
        s = await state(page);
        ok('Forward', s.same && /programmes\/$/.test(s.path) && s.one === ONE, s);
        await kit.axe('after'); await kit.fits('after');
      });
      await kit.close();
    }
  },

  async change(browser) {
    const kit = await open(browser, '/team/', WIDE, { name: 'change' }), { page, ok, nav } = kit;
    await kit.step('a new wish at any moment', async () => {
      const n = (await state(page)).length;
      await press(page, nav('programmes')); await page.waitForTimeout(250);
      await press(page, nav('start')); await still(page);
      let s = await state(page);
      ok('the second press wins and leaves one entry', s.same && /start\/$/.test(s.path) && s.length === n + 1 && s.one === ONE, s);
      await back(page); s = await state(page);
      ok('one step back is where one was', /team\/$/.test(s.path) && s.one === ONE, s);
      await press(page, nav('programmes')); await page.waitForTimeout(250); await back(page); s = await state(page);
      ok('Back on the way in', s.same && /team\/$/.test(s.path) && s.one === ONE && s.base === 0 && s.mark.every((m) => /team/.test(m)), s);
      await press(page, nav('programmes')); await page.waitForFunction(() => altioraPassage.cloud.state === 'out'); await press(page, nav('start')); await still(page); s = await state(page);
      ok('a press on the way out', s.same && /start\/$/.test(s.path) && s.one === ONE, s);
      await back(page); s = await state(page);
      ok('and back from it', /programmes\/$/.test(s.path), s);
      await press(page, nav('start')); await page.waitForFunction(() => altioraPassage.cloud.state === 'out'); await back(page); s = await state(page);
      ok('Back on the way out', /programmes\/$/.test(s.path) && s.one === ONE, s);
      for (const part of ['team', 'start', 'programmes', 'team', 'start', 'programmes', 'team']) { await press(page, nav(part)); await page.waitForTimeout(90); }
      await still(page); s = await state(page);
      ok('seven presses in a row', /team\/$/.test(s.path) && s.one === ONE, s);
      ok('nothing is left over', !(await bare(page)).length, await bare(page));
    });
    await kit.close();
  },

  async answer(browser) {
    for (const [size, path, what, way] of [[WIDE, '/team/', null, 'cloud'], [PHONE, '/team/', null, 'cloud'], [WIDE, '/programmes/', '.programme-link', 'door'], [PHONE, '/programmes/', '.programme-link', 'door']]) {
      const kit = await open(browser, path, size, { name: 'answer-' + way }), { page, ok, nav } = kit;
      await kit.step('it answers at once and rests afterwards', async () => {
        await page.waitForTimeout(600);
        const seen = await page.evaluate(async (s) => {
          const a = document.querySelector(s), frame = () => new Promise((r) => requestAnimationFrame(r)), notes = [];
          a.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 5, clientY: 5 }));
          await frame(); await frame();
          a.click();
          for (let i = 0; i < 4; i++) {
            await frame();
            const cover = [...document.querySelectorAll('header .cover')].find((c) => getComputedStyle(c).visibility === 'visible');
            notes.push(cover ? cover.getAnimations({ subtree: true }).filter((x) => x.playState === 'running').length : 0);
          }
          return notes;
        }, what || nav('programmes'));
        ok('something moves in the first frames after the press', seen[1] > 0, seen);
        await still(page);
        const rest = await page.evaluate(async () => {
          const from = performance.now();
          for (let last = from, n = beats; performance.now() - from < 12000;) {
            await new Promise((r) => setTimeout(r, 50));
            if (beats !== n) { n = beats; last = performance.now(); }
            else if (performance.now() - last > 1000) return Math.round(last - from);
          }
          return null;
        });
        ok('nothing runs once the page stands', rest !== null);
        out.data.rest = Math.max(out.data.rest || 0, rest);
      });
      await kit.close();
    }
  },

  async home(browser) {
    const kit = await open(browser, '/', WIDE, { name: 'home' }), { page, ok, nav } = kit, film = () => page.evaluate(() => ({ x: altioraStage.motion.x, away: !!altioraStage.away, names: document.documentElement.className, at: document.documentElement.dataset.at, here: document.querySelectorAll('.nav .here').length, place: document.querySelector('.place').textContent, stages: document.querySelectorAll('.stage').length }));
    await kit.step('away from the film and back into it', async () => {
      await page.evaluate(() => altioraStage.go(2)); await page.waitForFunction(() => altioraStage.motion.x === 2, null, { timeout: 60000 }); await page.waitForTimeout(300);
      let s = await state(page);
      ok('the stage has its address', s.path.endsWith('#knowledge'), s.path);
      const glass = page.evaluate(() => new Promise((done) => document.addEventListener('page', () => requestAnimationFrame(() => requestAnimationFrame(() => { const { lens } = altioraHeader.glass; done(!!lens && 'film' in lens && !lens.film); })), { once: true })));
      await press(page, nav('team'));
      ok('the glass lets go of the film together with the page', await glass);
      await still(page); s = await state(page);
      ok('the Team page', s.same && /team\/$/.test(s.path) && s.sheets === 'site,team', s);
      let f = await film();
      ok('nothing of the film marks the Team page', !/film|opened|lifted/.test(f.names) && !f.at && f.stages === 0, f);
      await page.keyboard.press('ArrowDown'); await jump(page, 200); f = await film();
      ok('the film sleeps while one scrolls elsewhere', f.away && f.x === 2, f);
      await back(page); s = await state(page); f = await film();
      await kit.axe('film-again');
      ok('the film is back at its stage', s.path.endsWith('#knowledge') && f.x === 2 && !f.away && /film/.test(f.names) && f.at === 'knowledge' && f.stages === 1 && s.y === 0, [s.path, f]);
      await page.evaluate(() => altioraStage.lift()); await page.waitForFunction(() => altioraStage.motion.x === 4 && document.documentElement.classList.contains('lifted'), null, { timeout: 60000 }); await jump(page, 900);
      await press(page, 'main .cards ' + HEALTH); await still(page); s = await state(page);
      ok('a card opens its programme', s.same && /global-health/.test(s.path) && s.y === 0, s);
      await back(page); s = await state(page); f = await film();
      ok('and folds back where it lay', Math.abs(s.y - 900) < 3 && f.x === 4 && /opened/.test(f.names), [s, f]);
      await press(page, nav('start')); await still(page); await press(page, '.brand'); await still(page); s = await state(page); f = await film();
      ok('the logo leads to the very top', /\/$/.test(s.path) && s.y === 0 && f.x === 0 && !/opened/.test(f.names) && f.stages === 1, [s, f]);
    });
    await kit.close();
  },

  async arrive(browser) {
    for (const size of [WIDE, PHONE]) {
      const kit = await open(browser, '/team/', size, { name: 'arrive' }), { page, ok, nav } = kit;
      await kit.step('straight to a stage of the film', async () => {
        await press(page, nav('#knowledge')); await still(page);
        const s = await state(page), f = await page.evaluate(() => [window.altioraStage && altioraStage.motion.x, document.documentElement.className, document.documentElement.dataset.at, document.querySelector('.place').textContent]);
        ok('it stands at Knowledge, by day', s.same && s.path.endsWith('#knowledge') && s.sheets === 'home' && f[0] === 2 && /film/.test(f[1]) && !/night|dawn/.test(f[1]) && f[2] === 'knowledge', [s, f]);
        await page.waitForFunction(() => document.querySelector('.drawn'), null, { timeout: 60000 });
        await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
        await page.keyboard.press('ArrowDown');
        await page.waitForFunction(() => altioraStage.motion.x === 3, null, { timeout: 60000 });
        await page.waitForFunction(() => [...document.querySelectorAll('.faces img,.cards img,.stamp img')].every((i) => new URL(i.src).pathname.startsWith('/assets/')), null, { timeout: 5000 });
      });
      await kit.close();
    }
  },

  async doors(browser) {
    for (const size of [WIDE, PHONE]) {
      const kit = await open(browser, '/programmes/', size, { name: 'doors' }), { page, ok, nav } = kit, row = 'main .programme-link[href*="global-health"]';
      const clean = async (when) => { const left = await bare(page); ok(when + ', nothing is left over', !left.length, left); };
      const way = async (when) => { const w = await ways(page); ok(when + ' by the door', w.door !== 'off' && w.cloud === 'off', w); };
      await kit.step('a programme opens out of the row and folds back into it', async () => {
        await press(page, row); await page.waitForTimeout(120); await way('opens'); await still(page);
        let s = await state(page);
        ok('the programme is there', s.same && /global-health/.test(s.path) && s.y === 0 && s.one === ONE, s); await clean('opened');
        await kit.axe('opened');
        await jump(page, 700);
        await page.evaluate(() => history.back()); await page.waitForTimeout(80); await way('goes back'); await still(page); s = await state(page);
        ok('folded into its row', /programmes\/$/.test(s.path) && /row-link/.test(s.focus), s); await clean('folded');
        await page.evaluate(() => history.forward()); await page.waitForTimeout(80); await way('goes forward'); await still(page); s = await state(page);
        ok('Forward, to the same place', /global-health/.test(s.path) && Math.abs(s.y - 700) < 3, s); await clean('after Forward');
        await back(page);
        await press(page, row); await page.waitForTimeout(200); await back(page); s = await state(page);
        ok('Back while it opens', /programmes\/$/.test(s.path) && s.one === ONE && s.base === 0, s); await clean('undone');
        await press(page, row); await page.waitForTimeout(200); await press(page, nav('team')); await still(page); s = await state(page);
        ok('another page while it opens', /team\/$/.test(s.path) && s.one === ONE, s); await clean('at another page');
        await back(page);
        await press(page, row); await page.waitForFunction(() => altioraPassage.ways[0].state === 'out'); await back(page); s = await state(page);
        ok('Back while it lands', /programmes\/$/.test(s.path) && s.one === ONE, s); await clean('back from the landing');
        await press(page, row); await still(page); await page.evaluate(() => history.back()); await page.waitForFunction(() => altioraPassage.ways[0].state === 'out'); await press(page, 'main .programme-link[href*="youth"]'); await still(page); s = await state(page);
        ok('another row while the first folds', /youth/.test(s.path) && s.one === ONE, s); await clean('the second row');
        await page.evaluate(() => document.querySelector('.rows .row-link[href*="mental"]').scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(400);
        await press(page, '.rows .row-link[href*="mental"]'); await still(page); s = await state(page);
        ok('from one programme into the next', /mental/.test(s.path) && s.y === 0, s); await clean('the next programme');
        await back(page); s = await state(page);
        ok('and back down the chain', /youth/.test(s.path) && s.y > 300, s); await clean('back down the chain');
        await page.evaluate(() => history.back()); await page.waitForTimeout(90); await page.evaluate(() => history.forward()); await page.waitForTimeout(60); await still(page); s = await state(page);
        ok('Back and Forward at once', /youth/.test(s.path) && s.one === ONE, s); await clean('after both at once');
        await press(page, '.crumb a[href$="programmes/"]'); await page.waitForTimeout(100);
        const w = await ways(page); ok('a link that is no picture takes the cloud', w.cloud !== 'off' && w.door === 'off', w);
        await still(page);
      });
      await kit.close();
    }
  },

  async fit(browser) {
    for (const [size, path] of [[WIDE, 'global-health-literacy'], [{ width: 1366, height: 641 }, 'mental-health-wellbeing'], [PHONE, 'mental-health-wellbeing'], [TABLET, 'financial-digital-literacy'], [WIDE, 'youth-innovation-entrepreneurship']]) {
      const kit = await open(browser, '/programmes/' + path + '/', size, { name: 'fit' }), { page, ok } = kit;
      await kit.step(path + ': the picture in the door lies exactly on the picture of the page', async () => {
        await page.waitForTimeout(700);
        const clip = await page.evaluate(() => { const a = document.querySelector('.prog-hero .art').getBoundingClientRect(), bar = document.querySelector('.bar').getBoundingClientRect(), low = innerWidth <= 1020, top = low ? 90 : Math.ceil(bar.bottom + 40), end = Math.floor(Math.min(a.bottom, innerHeight - (low ? 120 : 0))); return { x: Math.max(0, Math.ceil(a.left)), y: top, width: Math.floor(Math.min(a.right, innerWidth) - Math.max(0, a.left)), height: end - top }; });
        const page_ = await picture(page, clip);
        await page.evaluate(async () => { await altioraPassage.ways[0].shut(0); await new Promise((r) => setTimeout(r, 120)); });
        const got = await compare(page, page_, await picture(page, clip));
        ok(path + ' in the door differs from the page', got.mean < 1 && got.far < .01, got);
      });
      await kit.close();
    }
  },

  async listings(browser) {
    for (const size of [WIDE, PHONE]) {
      const kit = await open(browser, '/opportunities/', size, { name: 'listings' }), { page, ok, nav } = kit;
      await kit.step('a listing opens where it lies', async () => {
        const all = await page.evaluate(() => [...document.querySelectorAll('#cards .opp')].map((c) => c.dataset.id)), A = all[1], n = (await state(page)).length, count = new RegExp('\\b' + all.length + '\\b');
        expect(all.length > 8, 'the test needs more than eight listings: ' + all.length);
        const show = async (id) => { await page.evaluate((id) => document.getElementById('o-' + id).scrollIntoView({ block: 'center', behavior: 'instant' }), id); await page.waitForTimeout(400); }, order = () => page.evaluate(() => document.querySelector('.pager span').textContent), is = (s) => s.path.split('?')[0].split('/').slice(-2)[0];
        await show(A);
        const { y } = await state(page);
        await press(page, '#t-' + A); await page.waitForTimeout(60);
        const w = await ways(page); ok('it opens out of its own card', w.listing !== 'off' && w.cloud === 'off', w);
        await still(page); let s = await state(page);
        ok('it has its own address', s.same && is(s) === A && s.y === 0 && s.one === ONE && s.length === n + 1, s);
        ok('a screen reader starts at its top', /^sr-only/.test(s.focus), s.focus);
        ok('it says which one it is', /\b2\b/.test(await order()) && count.test(await order()), await order());
        const covered = await page.evaluate(() => { const p = document.querySelector('.pager').getBoundingClientRect(); return [...document.querySelectorAll('main :is(h1,h2,p,dt,dd,li)')].filter((e) => !e.closest('.pager') && e.checkVisibility() && (() => { const r = document.createRange(); r.selectNodeContents(e); return [...r.getClientRects()].some((b) => b.width && b.top < p.bottom - 1 && b.bottom > p.top + 1 && b.left < p.right - 1 && b.right > p.left + 1); })()).map((e) => e.textContent.slice(0, 30)); });
        ok('the way to the next one covers no word', !covered.length, covered);
        await kit.axe('listing');
        await press(page, '.pager [data-step="next"]'); await still(page); s = await state(page); const B = is(s);
        ok('Next', s.same && B === all[2] && s.length === n + 1 && s.one === ONE && /\b3\b/.test(await order()), [s, await order()]);
        ok('the focus stays on Next', await page.evaluate(() => document.activeElement.dataset.step === 'next'), s.focus);
        await press(page, '.onward'); await still(page); s = await state(page);
        ok('the next one from the foot of the page', is(s) === all[3] && s.length === n + 1, [s.path, await order()]);
        await press(page, '.pager [data-step="prev"]'); await still(page); s = await state(page);
        ok('Previous', is(s) === B, s.path);
        await back(page); s = await state(page);
        const card = await page.evaluate((id) => { const b = document.getElementById('o-' + id).getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), innerHeight]; }, B);
        ok('Back folds the last one into its card, in sight', /opportunities\/$/.test(s.path) && s.one === ONE && card[1] > 100 && card[0] < card[2] - 100, [s.path, card]);
        ok('the focus is on that card', await page.evaluate((id) => ['t-' + id, 'd-' + id].includes(document.activeElement.id), B), s.focus);
        await show(A); const { y: y2 } = await state(page), home = (s) => /opportunities\/$/.test(s.path) && Math.abs(s.y - y2) < 2 && s.one === ONE && s.base === 0;
        ok('the list has not moved since', Math.abs(y - y2) < 2, [y, y2]);
        await kit.axe('list-again');
        await press(page, '#d-' + A); await still(page); await page.keyboard.press('Escape'); await page.waitForTimeout(60); await still(page); s = await state(page);
        ok('Escape folds it', home(s), s);
        await press(page, '#t-' + A); await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.waitForTimeout(60); await still(page); s = await state(page);
        ok('Escape half way', home(s), s);
        await press(page, '#t-' + A); await page.waitForTimeout(200); await back(page); s = await state(page);
        ok('Back half way', home(s), s);
        await press(page, '#t-' + A); await page.waitForFunction(() => altioraPassage.ways[1].state === 'out'); await back(page); s = await state(page);
        ok('Back as it settles', home(s), s);
        await press(page, '#t-' + A); await still(page); await press(page, '.pager [data-step="next"]'); await page.waitForTimeout(200); await back(page); s = await state(page);
        ok('Back while stepping', /opportunities\/$/.test(s.path) && s.one === ONE, s);
        await press(page, '#t-' + A); await still(page);
        for (let i = 0; i < 5; i++) { await page.evaluate(() => { const a = document.querySelector('.pager [data-step="next"][href]'); if (a) a.click(); }); await page.waitForTimeout(120); }
        await still(page); s = await state(page);
        ok('five quick presses on Next', s.one === ONE && all.indexOf(is(s)) > 1 && s.length === n + 1, s);
        await page.evaluate(() => [...document.querySelectorAll('.crumb a')].pop().click()); await page.waitForTimeout(60); await still(page); s = await state(page);
        ok('the way up leads to the same list', /opportunities\/$/.test(s.path) && s.one === ONE && !(await bare(page)).length, [s.path, await bare(page)]);
      });
      await kit.step('a star opens, counted within the search', async () => {
        await jump(page, 0);
        const word = await page.evaluate(() => { const cards = [...document.querySelectorAll('#cards .opp h3')].map((h) => h.textContent.toLowerCase().match(/[a-z]{6,}/g) || []), many = {}; for (const c of cards) for (const w of new Set(c)) many[w] = (many[w] || 0) + 1; return Object.keys(many).sort((a, b) => many[b] - many[a])[0]; });
        await page.fill('#q', word); await page.waitForTimeout(900);
        const list = await page.evaluate(() => [...document.querySelectorAll('#cards .opp')].filter((c) => !c.hidden).map((c) => c.dataset.id));
        expect(list.length > 0, 'nothing found for ' + word);
        const y = await page.evaluate(() => { document.querySelector('.star.hit').scrollIntoView({ block: 'center', behavior: 'instant' }); return Math.round(scrollY); }); await page.waitForTimeout(300);
        await press(page, '.star.hit'); await still(page); let s = await state(page);
        const text = await page.evaluate(() => (document.querySelector('.pager span') || {}).textContent || '');
        ok('the star is one of the listings found', list.some((id) => s.path.includes('/' + id + '/')), [s.path, list]);
        ok('counted among those found', list.length < 2 || new RegExp('\\b' + list.length + '\\b').test(text), [text, list.length]);
        await back(page); s = await state(page);
        ok('Back keeps the search and the place', s.path.endsWith('?q=' + word) && await page.evaluate(() => document.getElementById('q').value) === word && Math.abs(s.y - y) < 2, [s.path, s.y, y]);
        await back(page, 'forward'); s = await state(page);
        ok('Forward opens it again', list.some((id) => s.path.includes('/' + id + '/')), s.path);
        await press(page, nav('team')); await still(page); s = await state(page);
        ok('the menu leaves by the cloud', /team\/$/.test(s.path) && s.one === ONE, s.path);
      });
      await kit.close();
    }
    const kit = await open(browser, '/opportunities/', WIDE, { name: 'direct' }), { page, ok } = kit;
    await kit.step('Escape on a listing opened directly', async () => {
      const path = '/opportunities/' + await page.evaluate(() => document.querySelector('#cards .opp').dataset.id) + '/';
      await page.goto(at(path)); await wake(page);
      await page.keyboard.press('Escape'); await page.waitForTimeout(500);
      const s = await state(page); ok('it stays', s.path.endsWith(path), s.path);
    });
    await kit.close();
  },

  async finder(browser) {
    for (const size of [WIDE, PHONE]) {
      const kit = await open(browser, '/opportunities/', size, { name: 'finder' }), { page, ok, nav } = kit;
      const type = (name, value) => page.evaluate(([name, value]) => { const f = document.querySelector(name === 'q' ? '#q' : '#filters [name="' + name + '"]'); f.value = value; f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); }, [name, value]);
      await kit.step('the search is still there after a visit elsewhere, and still works', async () => {
        const count = () => page.evaluate(() => [...document.querySelectorAll('#cards .opp')].filter((c) => !c.hidden).length), all = await count();
        await type('age', '17'); await type('q', 'science'); await page.waitForTimeout(900);
        let s = await state(page); const some = await count();
        ok('the words are in the address, the age is not', /q=science/.test(s.path) && !/17|age/.test(s.path) && some < all, [s.path, some, all]);
        await press(page, nav('team')); await still(page); s = await state(page);
        ok('to the Team page', s.same && /team\/$/.test(s.path), s);
        await back(page);
        const v = await page.evaluate(() => [document.querySelector('#filters [name="age"]').value, document.getElementById('q').value, location.search, T('Saved') !== undefined]);
        ok('both are kept', v[0] === '17' && v[1] === 'science' && /science/.test(v[2]) && await count() === some, [v, await count(), some]);
        await type('q', ''); await type('age', ''); await page.waitForTimeout(900);
        ok('clearing them shows everything again', !/q=/.test((await state(page)).path) && await count() === all, [(await state(page)).path, await count(), all]);
      });
      await kit.close();
    }
  },

  async plain(browser) {
    for (const context of [{ reducedMotion: 'reduce' }, { forcedColors: 'active' }]) {
      const name = Object.keys(context)[0], kit = await open(browser, '/team/', WIDE, { name, context, ready: false }), { page, ok, nav } = kit;
      await kit.step('an ordinary page load', async () => {
        await page.waitForTimeout(1500); await page.evaluate(() => { document.kept = true; });
        await press(page, nav('programmes')); await page.waitForURL(/programmes\/$/); await page.waitForTimeout(500);
        ok('the browser loads the page itself', !(await state(page)).same);
        ok('and the script for it is not fetched', await page.evaluate(() => !window.altioraPassage && !performance.getEntriesByType('resource').some((r) => /\/passage\./.test(r.name))));
        if (context.reducedMotion) await kit.axe('loaded');
      });
      await kit.step('the setting is changed on the way', async () => {
        await page.emulateMedia({ reducedMotion: 'no-preference', forcedColors: 'none' });
        await wake(page);
        await press(page, nav('team')); await page.waitForTimeout(100); await still(page);
        const now = await state(page);
        ok('from then on pages change without a load', now.same && /team\/$/.test(now.path), now);
      });
      await kit.close();
    }
  },

  async others(browser) {
    const kit = await open(browser, '/team/', WIDE, { name: 'others' }), { page, ok } = kit;
    await kit.step('a link to a place on this page', async () => {
      const seen = [];
      for (let i = 0; i < 3; i++) {
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await page.waitForTimeout(400);
        await page.evaluate(() => { const a = document.getElementById('there') || document.querySelector('main').appendChild(Object.assign(document.createElement('a'), { id: 'there', textContent: 'x' })), foot = document.querySelector('footer'); foot.id = 'end'; a.setAttribute('href', '#end'); a.click(); });
        await page.waitForTimeout(900);
        seen.push(Math.round(await page.evaluate(() => scrollY)));
      }
      ok('it leads there every time', seen[0] > 200 && seen.every((y) => Math.abs(y - seen[0]) < 2), seen);
      await page.evaluate(() => history.back());
      await page.waitForTimeout(900);
      ok('and Back leads up again', await page.evaluate(() => scrollY < 5 && !location.hash), await page.evaluate(() => [scrollY, location.href]));
    });
    await kit.step('links it has no business with', async () => {
      const seen = await page.evaluate((code) => {
        const got = {}, make = (href, more = {}) => { const a = Object.assign(document.createElement('a'), { href, textContent: 'x', ...more }); document.querySelector('main').append(a); return a; };
        addEventListener('click', (e) => { got[e.target.closest('a').getAttribute('href')] = e.defaultPrevented; e.preventDefault(); });
        for (const href of [code ? '../../team/' : '../ar/team/', '../account/', 'https://example.org/', '#main', '../forms/volunteer/', 'mailto:a@example.org']) make(href).click();
        make('../start/', { target: '_blank' }).click();
        make('../contact/', { download: 'x' }).click();
        make('../about/').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        make('../help/').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, shiftKey: true }));
        return got;
      }, code);
      ok('another language, the account, forms, other sites, new windows and downloads are left to the browser', Object.keys(seen).length === 10 && Object.values(seen).every((v) => v === false), seen);
    });
    await kit.close();
  },

  async broken(browser) {
    let kit = await open(browser, '/team/', WIDE, { name: 'broken', allowed: [[500, '/programmes/']] });
    await kit.step('a page that cannot be fetched is loaded by the browser', async () => {
      const { page, ok, nav } = kit; let block = true;
      await page.route(/programmes\/$/, (r) => (block && r.request().resourceType() !== 'document' ? r.fulfill({ status: 500, body: 'no' }) : r.continue()));
      await press(page, nav('programmes')); await page.waitForFunction(() => !document.kept && document.readyState === 'complete', null, { timeout: 30000 }); await page.waitForTimeout(500);
      const s = await state(page); block = false;
      ok('it is there all the same', !s.same && /programmes\/$/.test(s.path) && s.one === ONE, s);
    });
    await kit.close();
    kit = await open(browser, '/team/', WIDE, { name: 'slow' });
    await kit.step('a slow page', async () => {
      const { page, ok, nav } = kit;
      await page.route(/programmes\/$/, async (r) => { await new Promise((d) => setTimeout(d, 2500)); r.continue(); });
      await press(page, nav('programmes')); await page.waitForTimeout(1600);
      ok('it waits in the cloud', (await ways(page)).cloud === 'over', await ways(page));
      await still(page); const s = await state(page);
      ok('and comes', s.same && /programmes\/$/.test(s.path) && s.one === ONE, s);
    });
    await kit.close();
  },

  async reload(browser) {
    const kit = await open(browser, '/team/', WIDE, { name: 'reload' }), { page, ok, nav } = kit;
    await kit.step('a reload in the middle of a visit', async () => {
      await jump(page, 200);
      await press(page, nav('programmes')); await still(page); await jump(page, 300);
      await page.reload(); await page.waitForTimeout(600); let s = await state(page);
      ok('it keeps the place', Math.abs(s.y - 300) < 3 && !s.same, s);
      await page.evaluate(() => history.back());
      await page.waitForFunction(() => /team\/$/.test(location.pathname) && document.querySelector('header [aria-current="page"]').pathname.includes('team'), null, { timeout: 30000 }); await page.waitForTimeout(2500); s = await state(page);
      ok('Back afterwards', /team\/$/.test(s.path) && s.mark.every((m) => /team/.test(m)) && Math.abs(s.y - 200) < 3 && s.one === ONE, s);
    });
    await kit.close();
  },
};

run(async (browser) => {
  for (const name of cfg.check.split(',')) await CHECKS[name](browser);
});
