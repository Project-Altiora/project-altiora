const { cfg, expect, visit, run, settled, arrived } = require('./browser_kit.js');

const look = (page) => page.evaluate(() => {
  const chart = document.querySelector('.chart'), box = chart.getBoundingClientRect(), radius = box.width / 2, middle = { x: box.left + radius, y: box.top + box.height / 2 };
  const ink = (e) => { const r = document.createRange(); r.selectNodeContents(e); const b = [...r.getClientRects()]; return { left: Math.min(...b.map((x) => x.left)), right: Math.max(...b.map((x) => x.right)), top: Math.min(...b.map((x) => x.top)), bottom: Math.max(...b.map((x) => x.bottom)) }; };
  const stars = [...chart.querySelectorAll('.star')].map((s) => {
    const d = s.querySelector('b').getBoundingClientRect(), card = document.getElementById('o-' + s.dataset.star), at = { x: d.left + d.width / 2, y: d.top + d.height / 2 };
    return { id: s.dataset.star, at, size: d.width, far: (Math.hypot(at.x - middle.x, at.y - middle.y) + d.width * .3) / radius, hit: s.classList.contains('hit'), dim: s.classList.contains('dim'), name: s.classList.contains('named') ? ink(s.querySelector('.name')) : null,
      right: !!card && s.href === card.querySelector('h3 a').href && s.querySelector('.name>span').textContent === card.querySelector('h3').textContent && s.querySelector('[data-star-status]').textContent === card.querySelector('[data-status-badge]').textContent };
  });
  return { stars, over: (chart.querySelector('.star.over') || { dataset: {} }).dataset.star, lines: chart.querySelectorAll('.thread i').length, shown: [...document.querySelectorAll('#cards .opp')].filter((c) => !c.hidden).map((c) => c.dataset.id), all: document.querySelectorAll('#cards .opp').length,
    words: [...chart.parentNode.children].filter((e) => e !== chart).flatMap((e) => [...e.querySelectorAll('h1,p,.seek-line')]).filter((e) => e.getClientRects().length && e.textContent.trim() + e.className).map((e) => { const b = e.className === 'seek-line' ? e.getBoundingClientRect() : ink(e); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom }; }), wide: document.documentElement.clientWidth };
});
const meet = (a, b, by = 0) => a.left < b.right - by && a.right > b.left + by && a.top < b.bottom - by && a.bottom > b.top + by;
function tidy(v, what) {
  const names = v.stars.filter((s) => s.name), disc = (s) => ({ left: s.at.x - s.size * .3, right: s.at.x + s.size * .3, top: s.at.y - s.size * .3, bottom: s.at.y + s.size * .3 }), faults = [], sought = v.stars.some((s) => s.dim || s.hit);
  names.forEach((s, i) => {
    if (s.name.left < 0 || s.name.right > v.wide) faults.push(s.id + ' runs out of the window');
    names.slice(i + 1).forEach((o) => { if (meet(s.name, o.name, 1)) faults.push(s.id + ' lies over ' + o.id); });
    v.words.forEach((w) => { if (meet(s.name, w, 1)) faults.push(s.id + ' lies over the words'); });
    if (s.id !== v.over) v.stars.forEach((o) => { if (o !== s && (sought ? o.hit : true) && meet(s.name, disc(o))) faults.push(s.id + ' covers the star ' + o.id); });
  });
  expect(!faults.length, what + ': ' + faults.join('; '));
  return names.length;
}
const top = (page, y = 0) => page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
const still = async (page) => { await page.waitForTimeout(260); await settled(page); };

run(async (browser) => {
  for (const [name, options] of [['mouse', { width: 1440 }], ['finger', { width: 390, options: { height: 844, context: { isMobile: true, hasTouch: true } } }], ['narrow', { width: 768, options: { height: 1024, context: { hasTouch: true } } }]]) {
    const v = await visit(browser, { ...options, name: name + cfg.listings + '-' }), { page } = v, finger = name !== 'mouse';
    await page.goto(cfg.base + (cfg.path || '/opportunities/'));
    await page.waitForFunction(() => window.altioraPassage && document.querySelector('.chart').stars);
    await page.waitForFunction(() => !document.querySelector('.chart.fresh'), null, { timeout: 8000 });
    if (finger) await top(page, await page.evaluate(() => document.querySelector('.chart').getBoundingClientRect().top + scrollY - 60));
    await still(page);
    await v.step('every star is a listing', async () => {
      const now = await look(page);
      expect(now.stars.length === Math.min(83, cfg.listings) && now.all === cfg.listings, `${now.stars.length} stars for ${now.all} listings`);
      expect(new Set(now.stars.map((s) => s.id)).size === now.stars.length && now.stars.every((s) => s.right), 'these stars are not what their cards say: ' + now.stars.filter((s) => !s.right).map((s) => s.id));
      expect(now.stars.every((s) => s.far < 1), 'a star touches the ring of the chart: ' + now.stars.filter((s) => s.far >= 1).map((s) => s.id));
      const named = tidy(now, 'at rest'), crowd = cfg.listings > 82 ? 2 : cfg.listings > 45 ? 1 : 0;
      expect(named >= Math.min(cfg.listings, { mouse: [2, 1, 0], finger: [1, 0, 0], narrow: [2, 2, 2] }[name][crowd]), 'only ' + named + ' names');
      if (cfg.listings < 5) expect(named === cfg.listings, named + ' of ' + cfg.listings + ' stars say their name');
    });
    await v.axe('chart'); await v.fits('chart'); await v.shot('chart');
    await v.step('pointing at a star', async () => {
      const now = await look(page), n = now.stars.findIndex((s, i) => i >= Math.min(4, now.stars.length - 1) && s.at.y > 90 && s.at.y < page.viewportSize().height - 110), s = now.stars[n];
      if (!finger) {
        await page.mouse.move(s.at.x + 14, s.at.y + 9); await still(page);
        expect((await look(page)).over === s.id, 'the star next to the pointer does not say its name');
        tidy(await look(page), 'with a pointer');
        await page.mouse.click(s.at.x + 8, s.at.y + 6);
      } else {
        const named = !!s.name;
        await page.touchscreen.tap(s.at.x + 6, s.at.y + 4);
        if (!named) {
          await still(page);
          const next = await look(page);
          expect(next.over === s.id && page.url().endsWith('/opportunities/'), 'the first tap says ' + next.over + ' at ' + page.url());
          await page.touchscreen.tap(s.at.x, s.at.y);
        }
      }
      await arrived(page, '/opportunities/' + s.id + '/');
      await page.evaluate(() => { setTimeout(() => history.back()); });
      await arrived(page, '/opportunities/');
    });
    await v.step('a search draws its constellation', async () => {
      await top(page);
      for (const words of ['science', 'zzzz', '', 'scholarship']) {
        await page.fill('#q', words);
        await page.waitForFunction((q) => (new URL(location.href).searchParams.get('q') || '') === q, words);
        await page.waitForTimeout(300); await settled(page);
        const now = await look(page), lit = now.stars.filter((s) => s.hit).map((s) => s.id), fits = now.stars.filter((s) => now.shown.includes(s.id)).map((s) => s.id), what = 'after "' + words + '"';
        if (!words) { expect(!lit.length && !now.stars.some((s) => s.dim) && !now.lines, what + ' the chart is not whole again'); continue; }
        if (words === 'zzzz') expect(!now.shown.length, 'something fits "zzzz"');
        if (now.shown.length === now.all) { expect(!now.stars.some((s) => s.dim), what + ' everything fits and stars are dark'); continue; }
        expect(lit.join() === fits.join() && now.stars.every((s) => s.hit !== s.dim), `${what} these stars are lit: ${lit}; these listings fit: ${fits}`);
        expect(now.lines === lit.length, `${what} ${now.lines} threads for ${lit.length} stars`);
        tidy(now, what);
      }
    });
    await v.close();
  }
});
