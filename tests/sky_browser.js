const { cfg, out, expect, visit, run } = require('./browser_kit');

const WORDS = ['science', 'essay', 'robot', 'free', 'Egypt'];

function read() {
  const box = (e) => { const b = e.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 }; };
  const sky = document.querySelector('.sky'), stars = [...sky.querySelectorAll('.star')], flat = innerWidth <= 960;
  const seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  return {
    wide: document.documentElement.clientWidth, over: document.documentElement.scrollWidth - document.documentElement.clientWidth, flat, sought: sky.classList.contains('sought'),
    stars: stars.map((e) => ({ id: e.dataset.star, box: box(e), hit: !sky.classList.contains('sought') || e.classList.contains('hit'), name: e.classList.contains('named') ? box(e.querySelector('.name')) : null, shown: seen(e) })),
    lines: [...sky.querySelectorAll('.trail line')].filter((e) => e.style.opacity !== '0').map((e) => ['x1', 'y1', 'x2', 'y2'].map((k) => +e.getAttribute(k))),
    words: flat ? [] : [...sky.parentNode.children].filter((e) => e !== sky && e.getClientRects().length).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return e.matches('.ask') ? box(e) : box(r); }),
    cards: [...document.querySelectorAll('#cards .opp')].filter((c) => !c.hidden).map((c) => c.dataset.id), count: document.querySelector('#count').textContent, echo: document.querySelector('#echo').hidden ? '' : document.querySelector('#echo').textContent,
  };
}

const meet = (a, b, by = 0) => a.left < b.right - by && a.right > b.left + by && a.top < b.bottom - by && a.bottom > b.top + by;

function orderly(s, what) {
  expect(!s.over, `${what}: the page is ${s.over} px too wide`);
  const named = s.stars.filter((e) => e.name);
  for (const e of named) {
    expect(e.name.left >= 0 && e.name.right <= s.wide, `${what}: the name of ${e.id} leaves the window: ${JSON.stringify(e.name)} of ${s.wide}`);
    for (const w of s.words) expect(!meet(e.name, w, 1), `${what}: the name of ${e.id} lies on the words beside the sky`);
    for (const o of named) if (o !== e) expect(!meet(e.name, o.name), `${what}: the names of ${e.id} and ${o.id} touch`);
    for (const o of s.stars) if (o !== e && o.hit) expect(!meet(e.name, o.box, (o.box.right - o.box.left) * .15), `${what}: the name of ${e.id} covers the star of ${o.id}`);
  }
  for (const e of s.stars) for (const o of s.stars) if (e !== o) expect(Math.hypot(e.box.x - o.box.x, e.box.y - o.box.y) > 8, `${what}: ${e.id} and ${o.id} are one star`);
  return named;
}

function joined(s, what) {
  const hits = s.stars.filter((e) => e.hit).length, key = (x, y) => x + ' ' + y;
  if (!s.sought) return expect(!s.lines.length, `${what}: lines without a search`);
  expect(s.lines.length === Math.max(0, hits - 1), `${what}: ${s.lines.length} lines for ${hits} stars`);
  const group = new Map(), top = (k) => { while (group.get(k) !== k) k = group.get(k); return k; };
  for (const [a, b, c, d] of s.lines) {
    for (const k of [key(a, b), key(c, d)]) if (!group.has(k)) group.set(k, k);
    group.set(top(key(a, b)), top(key(c, d)));
  }
  if (hits > 1) expect(group.size === hits && new Set([...group.keys()].map(top)).size === 1, `${what}: the found stars are not one constellation`);
}

const still = (page) => page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === 1), null, { timeout: 5000 });
const soon = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));

async function places(browser) {
  const jobs = [];
  for (const [n, base] of Object.entries(cfg.sites)) for (const width of [1440, 1024, 390, 320]) for (const lang of ['', 'ar/', 'ru/']) jobs.push([+n, base, width, lang]);
  const work = async () => {
    for (let job; (job = jobs.shift());) {
      const [n, base, width, lang] = job, v = await visit(browser, { width, name: `${n}-${lang.slice(0, 2)}`, options: { height: width > 700 ? 900 : 664, context: { deviceScaleFactor: 1, hasTouch: width < 700, isMobile: width < 700 } } }), { page } = v;
      await v.step('the sky is in order', async () => {
        await page.goto(base + '/' + lang + 'opportunities/');
        await page.waitForFunction(() => window.AltioraSky && document.fonts.status === 'loaded');
        await soon(page);
        const s = await page.evaluate(read), named = orderly(s, 'at rest');
        expect(s.stars.length === n && s.stars.every((e) => e.shown), `${s.stars.length} stars for ${n} listings`);
        expect(s.stars.every((e) => e.box.left > -4 && e.box.right < s.wide + 4), 'a star leaves the window');
        if (n === 2) expect(named.length === 2, `${named.length} names for two listings`);
        if (n > 9 && width > 1200) expect(named.length >= (n > 45 ? 1 : 2), 'hardly a name in the sky');
        for (const word of WORDS) {
          await page.locator('#q').fill(word);
          await soon(page);
          const f = await page.evaluate(read), what = `"${word}"`, hits = f.stars.filter((e) => e.hit).map((e) => e.id).sort();
          expect(JSON.stringify(hits) === JSON.stringify([...f.cards].sort()), `${what}: ${hits.length} stars shine for ${f.cards.length} listings`);
          expect(f.sought === (f.cards.length < n), `${what}: the sky does not know that something is sought`);
          joined(f, what);
          const names = orderly(f, what);
          if (hits.length && hits.length < 4) expect(names.length === hits.length, `${what}: ${names.length} names for ${hits.length} stars`);
        }
      });
      await v.close();
    }
  };
  await Promise.all([work(), work(), work()]);
}

async function wide(browser) {
  const v = await visit(browser, { width: 1440, name: 'wide', options: { context: { deviceScaleFactor: 1 } } }), { page } = v;
  await page.goto(cfg.base + '/opportunities/');
  await page.waitForFunction(() => window.AltioraSky);
  await v.step('it looks finished and passes axe', async () => { await still(page); await v.axe('sky'); await v.shot('sky'); });
  await v.step('every letter is answered in the next frame', async () => {
    await page.locator('#q').click();
    for (const letter of 'science') {
      const [frames, took] = await page.evaluate((letter) => new Promise((ok) => {
        const q = document.querySelector('#q'), was = document.querySelector('#count').textContent + document.querySelectorAll('.star.hit').length, from = performance.now();
        q.value += letter;
        q.dispatchEvent(new InputEvent('input', { bubbles: true }));
        setTimeout(() => { const took = performance.now() - from; requestAnimationFrame(() => ok([0, took, was])); }, 0);
      }), letter);
      const s = await page.evaluate(read);
      expect(took < 100, `a letter took ${Math.round(took)} ms`);
      expect(s.stars.filter((e) => e.hit).length === s.cards.length, 'the sky is behind the list');
      out.data.letter = Math.max(out.data.letter || 0, Math.round(took));
      expect(!frames, 'late');
    }
    const s = await page.evaluate(read);
    expect(s.sought && s.echo === s.count && /^\d+ of 39 listings$/.test(s.count), `the number under the field: "${s.echo}", over the list: "${s.count}"`);
    await still(page); await v.axe('sky-sought'); await v.shot('sky-sought');
  });
  await v.step('nothing found: a dark sky, and the list says how to get back', async () => {
    await page.locator('#q').fill('zzqx');
    await soon(page);
    const s = await page.evaluate(read);
    expect(!s.cards.length && !s.lines.length && s.sought && s.stars.every((e) => !e.hit && !e.name), 'a star still shines');
    expect(await page.locator('#empty').isVisible(), 'the list says nothing');
    await page.locator('#q').fill('');
    await soon(page);
    const back = await page.evaluate(read);
    expect(!back.sought && back.cards.length === 39 && !back.echo && !back.lines.length, 'the sky does not come back');
  });
  await v.step('the filters below count too', async () => {
    await page.locator('input[name=type][value=scholarship]').check();
    await soon(page);
    const s = await page.evaluate(read);
    expect(s.cards.length === 4 && s.stars.filter((e) => e.hit).length === 4 && s.stars.filter((e) => e.name).length >= 3, `${s.cards.length} scholarships, ${s.stars.filter((e) => e.hit).length} stars`);
    joined(s, 'scholarships');
    await page.locator('#reset').click();
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  });
  await v.step('the star next to the pointer says its name, wherever it is', async () => {
    const s = await page.evaluate(read), rest = s.stars.filter((e) => e.name).map((e) => e.id);
    for (const star of s.stars.slice(3)) {
      await page.mouse.move(star.box.x + 3, star.box.y + 2);
      const now = await page.evaluate(read);
      const one = now.stars.find((e) => e.id === star.id);
      expect(one.name, `${star.id} does not say its name`);
      expect(one.name.left >= 0 && one.name.right <= now.wide, `the name of ${star.id} leaves the window`);
      expect(await page.evaluate((id) => getComputedStyle(document.querySelector(`[data-star="${id}"]`)).cursor, star.id) === 'pointer', 'no pointer over a star');
    }
    await page.mouse.move(300, 850);
    const after = (await page.evaluate(read)).stars.filter((e) => e.name).map((e) => e.id);
    expect(JSON.stringify(after) === JSON.stringify(rest), 'the names do not come back: ' + after);
  });
  await v.step('Enter leads to the list, and Tab goes on there', async () => {
    await page.locator('#q').click();
    await page.keyboard.type('essay');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => { const y = document.querySelector('#found').getBoundingClientRect().top; const last = window.last; window.last = y; return y === last && y > 0 && y < innerHeight / 2; }, null, { polling: 120, timeout: 5000 });
    expect(await page.evaluate(() => document.activeElement.id) === 'count', 'the focus is on ' + await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80)));
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement.id) === 'sort', 'Tab does not go on to Sort');
    expect(await page.waitForFunction(() => /^\d+ of 39 listings$/.test(document.querySelector('#said').textContent), null, { timeout: 3000 }), 'nothing is read out');
  });
  await v.step('the panel stays in reach, and leads back to the field', async () => {
    await page.locator('#q').fill('');
    for (const y of [1800, 4000]) {
      await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
      await soon(page);
      const at = await page.evaluate(() => ['#reset', '#again', '[name=open]'].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.top > 60 && b.bottom < innerHeight; }));
      expect(at.every(Boolean), `at ${y} px the end of the panel is out of reach`);
    }
    await page.locator('#again').click();
    await page.waitForFunction(() => { const b = document.querySelector('#q').getBoundingClientRect(); return document.activeElement.id === 'q' && b.top > 60 && b.bottom < innerHeight; }, null, { timeout: 5000 });
  });
  await v.step('no star takes the focus', async () => {
    await page.locator('#q').focus();
    const stops = [];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab');
      stops.push(await page.evaluate(() => (document.activeElement.closest('.sky') ? 'star' : document.activeElement.id || document.activeElement.tagName)));
    }
    expect(!stops.includes('star') && stops.includes('live'), 'Tab goes to ' + stops);
    expect(await page.locator('.sky').getAttribute('aria-hidden') === 'true', 'the sky repeats the list to a screen reader');
  });
  await v.step('pressing beside a star opens its listing', async () => {
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    const s = await page.evaluate(read), star = s.stars[5];
    await page.mouse.click(star.box.x + 12, star.box.y + 8);
    await page.waitForURL(`**/opportunities/${star.id}/`, { timeout: 8000 });
  });
  await v.close();
}

async function phone(browser) {
  const v = await visit(browser, { width: 390, name: 'phone', options: { height: 664, context: { deviceScaleFactor: 1, hasTouch: true, isMobile: true } } }), { page } = v;
  await page.goto(cfg.base + '/opportunities/');
  await page.waitForFunction(() => window.AltioraSky);
  const to = () => page.evaluate(() => document.querySelector('.sky').scrollIntoView({ block: 'center', behavior: 'instant' }));
  await v.step('it looks finished and passes axe', async () => { await still(page); await v.axe('sky'); await v.shot('sky'); await to(); await v.shot('sky-stars'); });
  await v.step('one tap names a star, the next opens it', async () => {
    const s = await page.evaluate(read), star = s.stars.find((e) => !e.name && e.box.y > 80 && e.box.y < 560 && s.stars.every((o) => o === e || Math.hypot(o.box.x - e.box.x, o.box.y - e.box.y) > 26));
    await page.touchscreen.tap(star.box.x, star.box.y);
    await soon(page);
    const named = await page.evaluate(read);
    expect(named.stars.find((e) => e.id === star.id).name, 'the first tap does not say which star it is');
    expect(new URL(page.url()).pathname === '/opportunities/', 'the first tap opens it');
    await page.touchscreen.tap(12, star.box.y > 300 ? 90 : 560);
    await page.touchscreen.tap(star.box.x, star.box.y);
    await soon(page);
    await page.touchscreen.tap(star.box.x, star.box.y);
    await page.waitForURL(`**/opportunities/${star.id}/`, { timeout: 8000 });
  });
  await v.step('what is found is told right under the field, and leads to the list', async () => {
    await page.goto(cfg.base + '/opportunities/');
    await page.locator('#q').tap();
    await page.keyboard.type('science');
    await soon(page);
    const s = await page.evaluate(read);
    expect(s.echo === s.count && s.echo, `under the field: "${s.echo}"`);
    const near = await page.evaluate(() => document.querySelector('#echo').getBoundingClientRect().top - document.querySelector('.ask>span').getBoundingClientRect().bottom);
    expect(near > 0 && near < 24, `the number is ${near} px below the field`);
    await page.locator('#echo').tap();
    await page.waitForFunction(() => { const y = document.querySelector('#found').getBoundingClientRect().top; return y >= 0 && y < 200; }, null, { timeout: 5000 });
    expect(await page.evaluate(() => document.activeElement.id) !== 'q', 'the keyboard of the phone stays open');
  });
  await v.close();
}

async function less(browser) {
  const calm = await visit(browser, { width: 1440, name: 'calm', options: { context: { deviceScaleFactor: 1, reducedMotion: 'reduce' } } });
  await calm.step('with reduced motion nothing runs', async () => {
    await calm.page.goto(cfg.base + '/opportunities/');
    await calm.page.locator('#q').fill('science');
    await soon(calm.page);
    const running = await calm.page.evaluate(() => document.getAnimations().filter((a) => a.effect.target.closest('.sky')).map((a) => a.animationName || a.transitionProperty));
    expect(!running.length, 'still running: ' + running);
    joined(await calm.page.evaluate(read), 'reduced motion');
  });
  await calm.close();
  const bare = await visit(browser, { width: 1440, name: 'bare', options: { context: { deviceScaleFactor: 1, javaScriptEnabled: false } } });
  await bare.step('without JavaScript every star is a link and every listing is in the list', async () => {
    await bare.page.goto(cfg.base + '/opportunities/');
    expect(!(await bare.page.locator('#q').isVisible()), 'a search field that does nothing');
    expect(await bare.page.locator('.star').count() === 39 && await bare.page.locator('#cards .opp').count() === 39, 'something is missing');
    const star = bare.page.locator('.star').nth(4), to = await star.getAttribute('data-star');
    await star.hover();
    await bare.page.waitForTimeout(300);
    expect(await star.locator('.name').evaluate((e) => getComputedStyle(e).opacity) === '1', 'the star under the pointer does not say its name');
    await star.click();
    await bare.page.waitForURL(`**/opportunities/${to}/`);
  });
  await bare.close();
  const forced = await visit(browser, { width: 1440, name: 'forced', options: { context: { deviceScaleFactor: 1, forcedColors: 'active' } } });
  await forced.step('with forced colours the search stays and the picture goes', async () => {
    await forced.page.goto(cfg.base + '/opportunities/');
    expect(!(await forced.page.locator('.sky').isVisible()) && await forced.page.locator('#q').isVisible(), 'the sky is in the way');
  });
  await forced.close();
  const paper = await visit(browser, { width: 1000, name: 'paper', options: { context: { deviceScaleFactor: 1 } } });
  await paper.step('on paper there is no night', async () => {
    await paper.page.goto(cfg.base + '/opportunities/');
    await paper.page.emulateMedia({ media: 'print' });
    const s = await paper.page.evaluate(() => ({ sky: getComputedStyle(document.querySelector('.sky')).display, ask: getComputedStyle(document.querySelector('.ask')).display, back: getComputedStyle(document.querySelector('.night')).backgroundImage, ink: getComputedStyle(document.querySelector('.page-title')).color.match(/\d+/g).slice(0, 3).map(Number) }));
    expect(s.sky === 'none' && s.ask === 'none' && s.back === 'none' && s.ink.every((c) => c < 120), JSON.stringify(s));
  });
  await paper.close();
  for (const width of [1440, 390]) {
    const none = await visit(browser, { width, name: 'none', options: { height: width > 700 ? 900 : 664, context: { deviceScaleFactor: 1 } } }), { page } = none;
    await none.step('without a listing the head says so, and nothing pretends to be one', async () => {
      await page.goto(cfg.none + '/opportunities/');
      const s = await page.evaluate(() => ({ stars: document.querySelectorAll('.star').length, ask: !!document.querySelector('#q, #filters, #count'), said: document.querySelector('.night .waiting h2').textContent, figure: !!document.querySelector('.sky .figure path') }));
      expect(!s.stars && !s.ask && s.figure && s.said === 'Our team is currently researching and reviewing opportunities for our global database.', JSON.stringify(s));
      await page.evaluate(() => localStorage.setItem('altiora-saved', '["x"]'));
      await page.locator('#forget').click();
      expect(await page.evaluate(() => localStorage.length === 0 && /^Deleted/.test(document.querySelector('#forget').textContent)), 'what was saved stays');
      await none.axe('sky-none'); await none.fits('sky-none'); await none.shot('sky-none');
    });
    await none.close();
  }
}

const parts = { places, wide, phone, less };
run(async (browser) => {
  for (const name of cfg.parts) await parts[name](browser);
  if (!Object.keys(out.axe).length) {
    const v = await visit(browser, { width: 1440, name: 'sky' });
    await v.page.goto((cfg.base || Object.values(cfg.sites)[0]) + '/opportunities/');
    await v.axe('sky');
    await v.close();
  }
});
