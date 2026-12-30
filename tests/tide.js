const { cfg, expect, visit, run } = require('./browser_kit.js');

const listed = (page) => page.$$eval('#cards .opp', (cs) => cs.filter((c) => !c.hidden).map((c) => [c.dataset.id, c.querySelector('[data-why]').textContent]));
const ticked = (page) => page.$$eval('#filters input:checked', (is) => is.map((i) => i.name + '=' + i.value));
const over = (page) => page.evaluate(() => {
  const ids = [...document.querySelectorAll('[id]')].map((e) => e.id), many = (s) => document.querySelectorAll(s).length;
  return { waves: many('.swell'), copies: many('.deep>*'), marks: many('.wet,.damp,.afloat,.held,#filters[inert]'), twice: ids.filter((id, i) => ids.indexOf(id) !== i), moving: document.getAnimations().filter((a) => a.playState !== 'finished').length };
});
async function rest(page) {
  let v;
  for (let i = 0; i < 60; i++) {
    v = await over(page);
    if (!v.waves && !v.copies && !v.marks && !v.moving) return;
    await page.waitForTimeout(100);
  }
  expect(false, 'left over: ' + JSON.stringify(v));
}
async function open(v, path = '/opportunities/') {
  const { page } = v;
  await page.goto(cfg.base + path);
  await page.mouse.move(300, 300);
  await page.mouse.move(320, 320);
  await page.evaluate(() => document.getElementById('found').scrollIntoView({ behavior: 'instant' }));
  await ready(page);
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForTimeout(2700);
}
const ready = (page) => page.waitForFunction(() => document.getElementById('cards') && document.getElementById('cards').tide);
const scroll = async (page, top) => { await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), top); await page.waitForTimeout(300); };
const track = (page, selector) => page.evaluate((s) => {
  const box = document.querySelector(s), tops = window.tops = [], until = performance.now() + 1300;
  (function look() { tops.push(box.getBoundingClientRect().top); if (performance.now() < until) requestAnimationFrame(look); })();
}, selector);
function dice(seed) { return () => (seed = seed * 16807 % 2147483647) / 2147483647; }

async function same(v, browser) {
  const { page } = v, other = await visit(browser, { width: 1440, name: 'fresh' });
  await other.page.goto(page.url());
  await other.page.waitForFunction(() => document.querySelector('#cards .opp') && /^\d/.test(document.getElementById('count').textContent));
  const here = await listed(page), there = await listed(other.page), said = await page.textContent('#count');
  expect(JSON.stringify(here) === JSON.stringify(there), 'after the waves the list is ' + JSON.stringify(here) + ', a new visit shows ' + JSON.stringify(there));
  expect(said === await other.page.textContent('#count') && +said.match(/\d+/)[0] === here.length, 'the count says ' + said);
  await other.close();
}

run(async (browser) => {
  const v = await visit(browser, { width: 1440 }), { page } = v;
  await v.step('the box stays under the pointer and the list shows from its start', async () => {
    await open(v);
    for (const [at, box] of [[3200, '[name=type][value=scholarship]'], [1500, '[name=open]'], [900, '[name=type][value=scholarship]'], [700, '[name=open]']]) {
      await scroll(page, at);
      await page.locator(box).evaluate((b) => b.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
      await page.waitForTimeout(200);
      const before = await page.locator(box).boundingBox();
      await track(page, box);
      await page.mouse.click(before.x + 9, before.y + before.height / 2);
      await page.waitForFunction(() => document.querySelector('.swell'), null, { timeout: 600 });
      const mid = await page.evaluate(() => { const d = document.querySelector('.deep'); return [d.inert, d.getAttribute('aria-hidden'), d.querySelectorAll('[id]').length]; });
      expect(mid.join() === 'true,true,0', 'the sinking copies are ' + mid);
      await rest(page);
      const tops = await page.evaluate(() => tops), far = Math.max(...tops.map((y) => Math.abs(y - before.y)));
      expect(tops.length > 6 && far < 1.5, box + ' moved by ' + far + ' px in ' + tops.length + ' frames');
      const [head, first, high] = await page.evaluate(() => [document.querySelector('.bar').getBoundingClientRect().bottom, document.getElementById('found').getBoundingClientRect().top, innerHeight]);
      expect(first > head && first < high - 100, 'the list starts at ' + first + ', the header ends at ' + head);
      expect(JSON.stringify(await over(page)).includes('"twice":[]'), 'an id stands twice');
    }
    await same(v, browser);
    await v.fits('tide'); await v.axe('tide');
  });
  await v.step('changes of mind', async () => {
    const roll = dice(20261230), boxes = ['scholarship', 'competition', 'internship', 'volunteering', 'course'].map((x) => `[name=type][value=${x}]`).concat('[name=cost][value=noappfee]', '[name=cost][value=funded]', '[name=open]');
    for (let round = 0; round < 3; round++) {
      await scroll(page, 700);
      for (let i = 0; i < 9; i++) {
        await page.locator(boxes[Math.floor(roll() * boxes.length)]).evaluate((b) => b.click());
        await page.waitForTimeout(roll() * 320);
      }
      if (round === 1) await page.selectOption('#sort', 'az');
      await rest(page);
      const asked = new URL(page.url()).searchParams, all = [...asked.getAll('type').map((x) => 'type=' + x), ...asked.getAll('cost').map((x) => 'cost=' + x), ...(asked.get('open') ? ['open=1'] : [])];
      expect((await ticked(page)).filter((x) => !x.startsWith('where')).sort().join() === all.sort().join(), 'the address says ' + all);
      await same(v, browser);
    }
  });
  await v.step('nothing fits, and everything again', async () => {
    await page.fill('#q', 'zzz');
    await page.waitForFunction(() => !document.getElementById('empty').hidden);
    await rest(page);
    await page.click('#empty button:has-text("Show everything")');
    await rest(page);
    expect(await page.isHidden('#empty') && await page.evaluate(() => document.activeElement.id) === 'count', 'the focus is lost');
    await same(v, browser);
  });
  await v.step('another finder and back', async () => {
    const there = (p) => page.waitForFunction((p) => location.pathname.endsWith('/' + p) && !altioraPassage.moving, p);
    for (const path of ['start/', 'volunteer/']) {
      await page.evaluate((p) => document.querySelector(`a[href$="${p}"]`).click(), path);
      await there(path);
    }
    await page.mouse.move(400, 300);
    await ready(page);
    for (const path of ['start/', 'opportunities/']) { await page.evaluate(() => history.back()); await there(path); }
    await page.evaluate(() => { document.querySelector('[name=type][value=competition]').click(); });
    expect(await page.evaluate(() => document.querySelectorAll('#cards .swell,#found .swell').length) > 0, 'no wave after Back');
    await rest(page);
  });
  await v.close();

  const c = await visit(browser, { width: 1440, name: 'calm', options: { context: { reducedMotion: 'reduce' } } });
  await c.step('reduced motion', async () => {
    await open(c);
    await scroll(c.page, 3200);
    await c.page.click('[name=type][value=scholarship]');
    const now = await over(c.page);
    expect(!now.waves && !now.copies && !now.marks, 'it moves: ' + JSON.stringify(now));
    expect((await listed(c.page)).length === +(await c.page.textContent('#count')).match(/\d+/)[0], 'the list is not there at once');
    await same(c, browser);
  });
  await c.close();

  for (const [width, height] of [[390, 844], [360, 640], [768, 1024]]) {
    const p = await visit(browser, { width, name: 'sheet', options: { height, context: { isMobile: true, hasTouch: true } } });
    await p.step('the list is a sheet over the filters', async () => {
      const { page } = p, spot = (s) => page.evaluate((s) => { const e = document.querySelector(s), words = document.createRange(); words.selectNodeContents(e); const b = (s === '#count' ? words : e).getBoundingClientRect(), hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { top: b.top, bottom: b.bottom, free: e === hit || e.contains(hit) }; }, s);
      await open(p);
      await scroll(page, await page.evaluate(() => scrollY + document.getElementById('found').getBoundingClientRect().top - 300));
      await page.tap('#filters-toggle');
      await rest(page);
      const panel = await spot('#filters'), foot = async (what) => { for (const s of ['#filters-toggle', '#count']) { const b = await spot(s); expect(b.free && b.top > height / 2 && b.bottom < height, what + ': ' + s + ' is not in the edge below: ' + JSON.stringify(b)); } };
      expect(Math.abs(panel.top - 24) < 2, 'the filters start at ' + panel.top);
      await foot('open');
      expect(await page.evaluate(() => document.activeElement.name) === 'live', 'the focus is not on the first filter');
      await page.tap('label:has([value=scholarship])');
      expect(/ of /.test(await page.textContent('#count')) && await page.evaluate(() => document.querySelectorAll('#found>.brim').length) === 1, 'the edge does not answer');
      await foot('ticked');
      await rest(page);
      await p.axe('sheet'); await p.fits('sheet'); await p.shot('sheet');
      for (let i = 0; i < 40; i++) {
        await page.keyboard.press('Tab');
        const [name, b] = await page.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + Math.min(20, r.width / 2), r.top + r.height / 2), row = e.closest('label'); return [e.id || e.name + e.value, { top: r.top, bottom: r.bottom, free: !!hit && (e.contains(hit) || !!row && row.contains(hit)) }]; });
        expect(b.free && b.top >= 0 && b.bottom <= height, 'the focus on ' + name + ' is hidden: ' + JSON.stringify(b));
        if (name === 'sort') break;
        expect(i < 39, 'Tab never leaves the filters');
      }
      await page.tap('#filters-toggle');
      await rest(page);
      const start = await spot('#found');
      expect(await page.isHidden('#filters fieldset') && start.top >= 0 && start.top < 60, 'the list starts at ' + start.top);
      for (const wait of [120, 250, 60, 400, 0]) { await page.evaluate(() => document.getElementById('filters-toggle').click()); await page.waitForTimeout(wait); }
      await rest(page);
      expect(await page.isVisible('#filters fieldset'), 'five quick presses must end open');
      await foot('after quick presses');
      await same(p, browser);
    });
    await p.close();
  }
});
