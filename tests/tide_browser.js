const { cfg, out, expect, visit, run } = require('./browser_kit');

const KIND = ['programme', 'scholarship', 'competition', 'internship', 'fellowship', 'volunteering', 'course'].map((k) => `[name=type][value=${k}]`);
const COST = ['free', 'noappfee', 'waiver', 'funded'].map((k) => `[name=cost][value=${k}]`);
const BOXES = [...KIND, ...COST, '[name=where][value=online]', '[name=where][value=""]', '[name=open]'];
const STEP = 10, OVER = .12;

function probe() {
  const column = document.querySelector('#cards').parentNode, frame = () => new Promise(requestAnimationFrame);
  const all = () => document.getAnimations().filter((a) => a.effect && column.contains(a.effect.target));
  const label = (row, e) => (row.closest('.tide') ? 'old ' : '') + (row.querySelector('h3') || row).textContent.trim().slice(0, 24) + ' / ' + (e.className || e.tagName);
  const how = ({ e, top, light }) => `${label(e.parentNode, e)} at ${light.toFixed(2)} (from ${Math.round(top)} px` + e.getAnimations().map((a) => { const t = a.effect.getComputedTiming(); return `, ${a.effect.getKeyframes().map((k) => `${k.translate} ${k.opacity}`).join(' to ')}, ${Math.round(a.currentTime)} of ${Math.round(t.delay)} + ${t.duration} ms`; }) + ')';
  function lines() {
    const got = [];
    for (const row of column.querySelectorAll('.opp, .empty, .notes')) {
      if (row.hidden || !row.offsetHeight) continue;
      const old = row.closest('.tide'), end = old ? old.getBoundingClientRect().bottom : innerHeight;
      for (const e of row.children) {
        const s = getComputedStyle(e), b = e.getBoundingClientRect(), light = +s.opacity;
        if (s.visibility !== 'hidden' && b.height && b.bottom > 0 && b.top < Math.min(end, innerHeight) - 2 && e.textContent.trim()) got.push({ e, old, light, top: b.top, bottom: Math.min(end, b.bottom), still: light === 1 && !(s.translate || 'none').replace('none', '').replace(/0px|\s/g, '') });
      }
    }
    return got;
  }
  function crossing(got) {
    let worst = { score: 0 };
    const seen = got.filter((x) => x.light >= .02).sort((a, b) => a.top - b.top);
    seen.forEach((a, i) => {
      for (const b of seen.slice(i + 1)) {
        const over = Math.min(a.bottom, b.bottom) - b.top, part = over / Math.min(a.bottom - a.top, b.bottom - b.top);
        if (over < 3 || part < .15) continue;
        const score = Math.min(a.light, b.light) * Math.min(1, part * 2);
        if (score > worst.score) worst = { score, what: `${Math.round(over)} px of ${how(a)} and ${how(b)}` };
      }
    });
    return worst;
  }
  const at = new Map();
  window.tide = {
    all, lines, stages: () => column.querySelectorAll('.tide').length,
    hold() { for (const a of all()) if (!at.has(a)) { a.pause(); at.set(a, +a.currentTime || 0); } },
    async play(until, step) {
      const bad = [];
      let settled = 0, last = '';
      for (let t = 0; t <= until; t += step) {
        this.hold();
        if (t) for (const a of all()) {
          at.set(a, at.get(a) + step);
          if (at.get(a) >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = at.get(a);
        }
        const got = lines(), worst = crossing(got);
        if (worst.score) bad.push({ t, ...worst });
        const moves = got.filter((x) => (x.old ? x.light > .02 : !x.still));
        if (moves.length) [settled, last] = [t + step, how(moves[moves.length - 1])];
        if (!all().length) break;
      }
      await frame(); await frame();
      return { bad: bad.sort((a, b) => b.score - a.score)[0], settled, last };
    },
  };
}

const shown = (page) => page.evaluate(() => [...document.querySelectorAll('#cards .opp')].filter((c) => !c.hidden).map((c) => c.dataset.id).join(' '));

async function open(browser, { lang = '', width, height, name, base = cfg.base, context = {}, route = 'opportunities/' }) {
  const v = await visit(browser, { width, name, options: { height, context: { deviceScaleFactor: 1, hasTouch: width < 961, isMobile: width < 961, ...context } } }), asked = [];
  v.page.on('request', (r) => { if (/\/tide\./.test(r.url())) asked.push(r.url()); });
  await v.page.goto(base + '/' + lang + route);
  return { ...v, asked, url: base + '/' + lang + route };
}
async function ready(page) {
  await page.evaluate(() => document.querySelector('.finder').dispatchEvent(new PointerEvent('pointerover', { bubbles: true })));
  await page.waitForFunction(() => window.AltioraTide && document.fonts.status === 'loaded');
  await page.evaluate(probe);
}

async function words(browser) {
  const jobs = [
    { name: 'wide', width: 1440, height: 900, seed: 11, rounds: 22 }, { name: 'phone', width: 390, height: 664, lang: 'ar/', seed: 12, rounds: 16 },
    { name: 'few', width: 1440, height: 900, base: cfg.few, seed: 13, rounds: 16 }, { name: 'low', width: 1366, height: 641, lang: 'fr/', seed: 14, rounds: 16 }, { name: 'tablet', width: 820, height: 1180, seed: 15, rounds: 12 },
  ];
  const work = async () => {
    for (let job; (job = jobs.shift());) {
      let n = job.seed + 100 * (cfg.luck || 0);
      const luck = () => (n = (n * 48271) % 2147483647) / 2147483647, pick = () => BOXES[Math.floor(luck() * BOXES.length)];
      const v = await open(browser, job), { page } = v, fold = job.width < 480;
      await v.step('no two lines ever cover each other, and all of them stand soon', async () => {
        await ready(page);
        if (job.width < 961 && !fold) await page.evaluate(() => document.querySelector('#filters-toggle').click());
        const press = (box) => page.evaluate(([box, fold]) => {
          if (fold) document.querySelector('#filters-toggle').click();
          const e = document.querySelector(box);
          if (e) e.click();
          if (fold) document.querySelector('#tally').click();
          tide.hold();
        }, [box, fold]);
        let slowest = { settled: 0 }, waves = 0;
        for (let i = 0; i < job.rounds; i++) {
          if (!fold) await page.evaluate(() => { const f = document.querySelector(innerWidth < 961 ? '#tally' : '#found'); f.scrollIntoView({ block: 'start', behavior: 'instant' }); });
          const said = [], play = async (until) => {
            const got = await page.evaluate(([until, step]) => tide.play(until, step), [until, STEP]);
            expect(!got.bad || got.bad.score <= OVER, `${got.bad && got.bad.t} ms after ${said.join(', then ')} (round ${i}): ${got.bad && got.bad.what}`);
            return got;
          };
          const boxes = [pick()];
          if (luck() < .6) boxes.push(pick());
          if (boxes[1] && luck() < .4) boxes.push(pick());
          for (const [k, box] of boxes.entries()) {
            said.push(box);
            await press(box);
            waves += await page.evaluate(() => tide.stages());
            if (k < boxes.length - 1) { const cut = 20 + Math.floor(luck() * 300); await play(cut); said.push(`${cut} ms`); } else { const got = await play(1500); if (got.settled > slowest.settled) slowest = { ...got, said: said.join(', then ') }; }
          }
          const left = await page.evaluate(() => [tide.stages(), tide.all().length, [...document.querySelectorAll('#cards .opp > *')].filter((e) => e.style.length).length]);
          expect(!left[0] && !left[1] && !left[2], `after ${said.join(', then ')} (round ${i}) something stays behind: ${left}`);
          if (luck() < .3) await page.evaluate(async () => { document.querySelector('#reset').click(); await new Promise((ok) => setTimeout(ok, 700)); });
        }
        expect(waves > job.rounds / 2, `only ${waves} waves in ${job.rounds} changes`);
        out.data[`settled-${job.name}`] = slowest.settled;
        expect(slowest.settled <= 620, `${slowest.last} stands after ${slowest.settled} ms: ${slowest.said}`);
        const calm = await open(browser, { ...job, name: 'calm-' + job.name, context: { reducedMotion: 'reduce' } });
        await calm.page.goto(page.url());
        expect(await shown(page) === await shown(calm.page) && await page.textContent('#count') === await calm.page.textContent('#count'), 'after all the waves the list is not the one the same filters give without any');
        expect(!calm.asked.length, 'reduced motion asks for the script');
        await calm.axe('sifted');
        await calm.close();
      });
      await v.close();
    }
  };
  await Promise.all([work(), work()]);
}

async function first(browser) {
  const v = await open(browser, { name: 'first', width: 1440, height: 900 }), { page, asked } = v;
  await v.step('the script waits for the first pointer in the finder', async () => {
    await page.waitForLoadState('networkidle');
    await page.mouse.move(700, 200);
    expect(!asked.length, 'it is there before anybody needs it');
    await page.evaluate(() => document.querySelector('#found').scrollIntoView({ block: 'start', behavior: 'instant' }));
    await page.locator('[name=type][value=scholarship]').hover();
    await page.waitForFunction(() => window.AltioraTide);
    expect(asked.length === 1, `asked ${asked.length} times`);
    await page.evaluate(probe);
  });
  await v.step('the new list is the real one from the first frame', async () => {
    await page.locator('[name=type][value=scholarship]').click();
    const s = await page.evaluate(() => {
      tide.hold();
      const real = [...document.querySelectorAll('#cards .opp')].filter((c) => !c.hidden), link = real[0].querySelector('h3 a'), b = link.getBoundingClientRect(), over = document.elementFromPoint(b.x + 20, b.y + b.height / 2);
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id), box = document.querySelector('.tide');
      return {
        count: document.querySelector('#count').textContent, stars: document.querySelectorAll('.star.hit').length, real: real.length, waves: tide.stages(), focus: document.activeElement.value,
        pressed: over === link || link.contains(over), twice: ids.filter((id, i) => ids.indexOf(id) !== i), hushed: box.inert && box.getAttribute('aria-hidden') === 'true' && getComputedStyle(box).pointerEvents === 'none',
        old: box.querySelectorAll('.opp').length, wide: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });
    expect(s.count === '4 of 39 listings' && s.real === 4 && s.stars === 4, JSON.stringify(s));
    expect(s.waves === 1 && s.old > 0 && s.hushed, 'the old list is not a silent picture: ' + JSON.stringify(s));
    expect(s.pressed, 'the first new listing cannot be pressed');
    expect(!s.twice.length && s.focus === 'scholarship' && s.wide <= 0, JSON.stringify(s));
    await v.shot('first');
    await page.evaluate(() => tide.play(200, 200)); await v.shot('middle');
    await page.evaluate(() => tide.play(1500, 50));
  });
  await v.step('typing and sorting have no wave', async () => {
    await page.selectOption('#sort', 'az');
    expect(!(await page.evaluate(() => tide.stages())), 'sorting has one');
    await page.evaluate(() => { const q = document.querySelector('#q'); q.value = 'science'; q.dispatchEvent(new InputEvent('input', { bubbles: true })); });
    await page.waitForFunction(() => document.querySelector('.sky.sought') && !document.querySelector('#echo').hidden);
    expect(!(await page.evaluate(() => tide.stages())), 'typing has one');
    await page.evaluate(() => { const q = document.querySelector('#q'); q.value = ''; q.dispatchEvent(new InputEvent('input', { bubbles: true })); });
  });
  await v.step('a list out of sight has none either, and is brought back beside the panel', async () => {
    await page.locator('#reset').click();
    await page.evaluate(() => { tide.play(1500, 50); scrollTo({ top: 0, behavior: 'instant' }); });
    await page.evaluate(() => { document.querySelector('[name=open]').click(); });
    expect(!(await page.evaluate(() => tide.stages())) || await page.evaluate(() => document.querySelector('#cards').getBoundingClientRect().top < innerHeight - 80), 'a wave nobody sees');
    await page.evaluate(() => { tide.play(1500, 50); scrollTo({ top: 5000, behavior: 'instant' }); });
    await page.waitForTimeout(100);
    await page.locator('[name=type][value=programme]').click();
    const top = await page.evaluate(() => document.querySelector('#found').getBoundingClientRect().top);
    expect(top > 40 && top < 200, `the list begins at ${Math.round(top)} px`);
  });
  await v.close();
}

async function phone(browser) {
  const v = await open(browser, { name: 'phone', width: 390, height: 664 }), { page } = v;
  await v.step('the count is at hand while choosing, and the wave comes when the panel closes', async () => {
    await page.locator('#filters-toggle').scrollIntoViewIfNeeded();
    await page.locator('#filters-toggle').tap();
    await page.waitForFunction(() => window.AltioraTide);
    await page.evaluate(probe);
    await page.locator('[name=type][value=scholarship]').tap();
    const s = await page.evaluate(() => { const b = document.querySelector('#tally').getBoundingClientRect(), m = document.querySelector('.menu summary').getBoundingClientRect(); return { says: document.querySelector('#tally').textContent, seen: b.top > 0 && b.bottom < innerHeight, free: b.right <= m.left || b.left >= m.right || b.bottom <= m.top, waves: tide.stages() }; });
    expect(s.says === '4 of 39 listings' && s.seen && s.free && !s.waves, JSON.stringify(s));
    await v.shot('choosing');
    await page.evaluate(() => { document.querySelector('#tally').click(); tide.hold(); });
    const then = await page.evaluate(() => ({ closed: document.querySelector('#filters').classList.contains('closed'), top: document.querySelector('#found').getBoundingClientRect().top, waves: tide.stages(), old: [...document.querySelectorAll('.tide .opp')].map((c) => c.querySelector('.badge:nth-of-type(2)').textContent), focus: document.activeElement.id }));
    expect(then.closed && then.top >= 0 && then.top < 120 && then.waves === 1 && then.old.length && then.old.every((k) => k !== 'Scholarship') && then.focus === 'count', JSON.stringify(then));
    const got = await page.evaluate(() => tide.play(1500, 10));
    expect((!got.bad || got.bad.score <= .12) && got.settled <= 620, JSON.stringify(got));
    await v.shot('found');
  });
  await v.step('closing without a change has no wave, and Escape closes', async () => {
    await page.locator('#filters-toggle').tap();
    await page.keyboard.press('Escape');
    const s = await page.evaluate(() => ({ closed: document.querySelector('#filters').classList.contains('closed'), waves: tide.stages(), focus: document.activeElement.id }));
    expect(s.closed && !s.waves && s.focus === 'count', JSON.stringify(s));
  });
  await v.close();
}

async function less(browser) {
  for (const [name, context] of [['calm', { reducedMotion: 'reduce' }], ['saving', { extraHTTPHeaders: { 'Save-Data': 'on' } }]]) {
    const v = await open(browser, { name, width: 1440, height: 900, context }), { page, asked } = v;
    await v.step('the list changes at once, without the script', async () => {
      await page.locator('[name=type][value=scholarship]').hover();
      await page.locator('[name=type][value=scholarship]').click();
      await page.waitForTimeout(400);
      expect(!asked.length && await page.textContent('#count') === '4 of 39 listings' && (await shown(page)).split(' ').length === 4, `asked ${asked.length} times, ${await page.textContent('#count')}`);
    });
    await v.close();
  }
  const keys = await open(browser, { name: 'keys', width: 1440, height: 900, route: 'volunteer/' }), { page, asked } = keys;
  await keys.step('the keyboard fetches it too, and it works on the Volunteer page', async () => {
    await page.focus('[name=cost][value=funded]');
    await page.waitForFunction(() => window.AltioraTide);
    await page.evaluate(probe);
    await page.keyboard.press('Space');
    await page.evaluate(() => tide.hold());
    expect(asked.length === 1 && await page.evaluate(() => tide.stages()) === 1, 'no wave');
    const got = await page.evaluate(() => tide.play(1500, 10));
    expect(!got.bad || got.bad.score <= .12, JSON.stringify(got));
    expect(await page.evaluate(() => document.activeElement.value) === 'funded', 'the focus has gone');
    await keys.axe('tide');
  });
  await keys.close();
}

const parts = { words, first, phone, less };
run(async (browser) => { for (const name of cfg.parts) await parts[name](browser); });
