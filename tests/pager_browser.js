const { chromium } = require('playwright');
const { cfg, expect, visit, run } = require('./browser_kit');
const { watch, ways } = require('./ways');

const LIST = '/opportunities/', FILTERED = LIST + '?type=competition&sort=az';
const told = (page) => page.evaluate(() => {
  const box = document.querySelector('.pager'), row = [...document.querySelectorAll('.onward>a')].filter((a) => !a.hidden);
  return { count: box.hidden ? '' : box.querySelector('span>[aria-hidden]').textContent, said: box.querySelector('.sr-only').textContent, row: row.map((a) => a.querySelector('small').textContent + ', ' + a.querySelector('strong').textContent).join(), leads: row[0].getAttribute('href'), entries: history.length };
});
const shown = (page) => page.evaluate(() => [...document.querySelectorAll('.opp:not([hidden])')].map((c) => ({ id: c.dataset.id, title: c.querySelector('h3').textContent })));
const focus = (page) => page.evaluate(() => { const f = document.activeElement; return (f.id || f.dataset.star || f.rel || f.tagName) + (f.matches(':focus-visible') ? ' ringed' : ''); });
const sight = (page, selector) => page.evaluate((s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.bottom > 80 && b.top < innerHeight - 80; }, selector);

const seams = () => addEventListener('pagereveal', (e) => {
  if (!e.viewTransition) return;
  e.viewTransition.ready.then(() => new Promise((ok) => setTimeout(ok))).then(() => {
    const root = document.documentElement, all = document.getAnimations(), edge = (as) => { const s = getComputedStyle(root, `::view-transition-group(${as})`), x = new DOMMatrix(s.transform).m41; return [x, x + parseFloat(s.width)]; };
    if (!/^side/.test(root.dataset.passage)) return;
    window.seams = [0, 20, 40, 60, 80, 100, 130, 170, 220, 279].map((t) => {
      for (const a of all) { a.pause(); a.currentTime = t; }
      const [was, now] = [edge('root'), edge('page')];
      return Math.round(Math.max(was[0], now[0]) - Math.min(was[1], now[1]));
    });
    for (const a of all) { a.currentTime = 0; a.play(); }
  }, () => {});
});

async function walk(v, lang, keeps) {
  const { page } = v, w = ways(v), list = `/${lang}opportunities/`, one = (id) => `${list}${id}/`;
  let ids;
  await v.step(lang + 'a listing opens out of its card, and the arrows follow the order of the list', async () => {
    await w.go(`/${lang}opportunities/?type=competition&sort=az`);
    ids = (await shown(page)).map((o) => o.id);
    await w.press('.opp:not([hidden]) h3 a', 8);
    await w.at(one(ids[8]));
    await w.clean('opening', 'in');
    const first = await told(page);
    expect(first.count === `9 / ${ids.length}` && (lang ? !/[a-z]/i.test(first.said) : first.said === `Listing 9 of ${ids.length}`), `the ninth of ${ids.length} says ${first.count}, ${first.said}`);
    for (const [rel, i] of [['next', 9], ['next', 10], ['prev', 9]]) {
      await w.press(`.pager [rel=${rel}]`);
      await w.at(one(ids[i]));
      await w.clean('a step', 'side-' + rel);
      const now = await told(page), gaps = await page.evaluate(() => window.seams);
      expect(now.count === `${i + 1} / ${ids.length}` && now.entries === first.entries, `${rel}: ${JSON.stringify(now)}, first ${JSON.stringify(first)}`);
      expect(gaps && gaps.every((g) => g >= -1), 'the words of two listings lie over each other: ' + gaps);
      expect(await focus(page) === 'BODY', 'a press with the pointer moved the focus to ' + (await focus(page)));
    }
  });
  await v.step(lang + 'the row at the end opens the next one', async () => {
    await w.press('.onward [rel=next]');
    await w.at(one(ids[10]));
    await w.clean('the row', 'in');
    expect((await told(page)).count === `11 / ${ids.length}`, 'the count does not follow the row');
    expect(await page.evaluate(() => scrollY) === 0, 'the next listing does not start at its top');
  });
  await v.step(lang + 'Back folds into the listing shown last and keeps filters, order and place', async () => {
    await w.back();
    await w.at(list);
    expect((await w.seen()).kept === keeps, 'the browser kept the page: ' + !keeps);
    await w.clean('folding', 'out');
    expect(new URL(page.url()).search === '?type=competition&sort=az', 'the address is ' + page.url());
    expect(JSON.stringify((await shown(page)).map((o) => o.id)) === JSON.stringify(ids), 'the list has changed');
    expect(await sight(page, '#o-' + ids[10]), 'the card is out of sight');
    expect(await focus(page) === 't-' + ids[10], 'the focus is on ' + (await focus(page)));
  });
  await v.step(lang + 'after the last listing the row leads back to the list', async () => {
    await w.go(`/${lang}opportunities/?type=scholarship`);
    const few = await shown(page);
    await w.press('.opp:not([hidden]) .opp-actions a', few.length - 1);
    await w.at(one(few[few.length - 1].id));
    await w.clean('opening by the button', 'in');
    expect(await page.locator('.pager [rel=next]').evaluate((a) => !a.hasAttribute('href') && a.getAttribute('aria-disabled') === 'true'), 'there is a next one after the last');
    await w.press('.onward [data-all]');
    await w.at(list);
    await w.clean('all listings', 'out');
    expect(new URL(page.url()).search === '?type=scholarship' && await page.evaluate(() => navigation.currentEntry.index === navigation.entries().length - 2), 'the row did not go back');
  });
}

async function others(v) {
  const { page } = v, w = ways(v);
  await v.step('a star opens its listing, and Back folds into the star of the one shown last', async () => {
    await w.go(LIST);
    const star = page.locator('[data-star]:visible').nth(4), id = await star.getAttribute('data-star'), ids = (await shown(page)).map((o) => o.id);
    await w.press('[data-star]:visible', 4);
    await w.at(`${LIST}${id}/`);
    await w.clean('a star opens', 'in');
    const after = ids[ids.indexOf(id) + 1], place = await page.evaluate(() => navigation.entries()[navigation.currentEntry.index - 1].getState().y);
    await w.press('.pager [rel=next]');
    await w.at(`${LIST}${after}/`);
    await w.clean('a step', 'side-next');
    await w.back();
    await w.at(LIST);
    await w.clean('back into the star', 'out');
    expect(await focus(page) === after && (await page.evaluate(() => scrollY)) === place, `the focus is on ${await focus(page)}, not on the star of ${after}`);
  });
  await v.step('with the keyboard the focus stays on the arrow, and Escape leads back to the card', async () => {
    await w.go(FILTERED);
    const ids = (await shown(page)).map((o) => o.id);
    await page.focus('#t-' + ids[3]);
    await page.keyboard.press('Enter');
    await w.at(`${LIST}${ids[3]}/`);
    await w.clean('opening', 'in');
    await page.focus('.pager [rel=next]');
    for (const i of [4, 5]) {
      await page.keyboard.press('Enter');
      await w.at(`${LIST}${ids[i]}/`);
      await w.clean('a step', 'side-next');
      expect(await focus(page) === 'next ringed', 'the focus is on ' + (await focus(page)));
    }
    await page.keyboard.press('Escape', { noWaitAfter: true });
    await w.at(LIST);
    await w.clean('Escape', 'out');
    expect(await focus(page) === `t-${ids[5]} ringed`, 'the focus is on ' + (await focus(page)));
  });
  await v.step('a list of one has no arrows, and Volunteer leads back to Volunteer', async () => {
    await w.go(LIST + '?type=internship');
    const [only] = await shown(page);
    await w.press('.opp:not([hidden]) h3 a');
    await w.at(`${LIST}${only.id}/`);
    const alone = await told(page);
    expect(!alone.count && alone.row.startsWith('Show all, '), JSON.stringify(alone));
    await w.go('/volunteer/');
    const ids = (await shown(page)).map((o) => o.id);
    await w.press('.opp:not([hidden]) h3 a', ids.length - 1);
    await w.at(`${LIST}${ids[ids.length - 1]}/`);
    const last = await told(page);
    expect(last.count === `${ids.length} / ${ids.length}` && last.row === 'Show all, Volunteer' && last.leads === '/volunteer/', JSON.stringify(last));
    await w.press('.onward [data-all]');
    await w.at('/volunteer/');
    await w.clean('back to Volunteer', 'out');
  });
  await v.step('a listing opened by its address has the order of the site, and Escape does nothing', async () => {
    await w.go(LIST);
    const ids = (await shown(page)).map((o) => o.id);
    await page.goto('about:blank');
    await w.go(`${LIST}${ids[2]}/`);
    expect((await told(page)).count === `3 / ${ids.length}`, JSON.stringify(await told(page)));
    await page.keyboard.press('Escape', { noWaitAfter: true });
    await page.waitForTimeout(400);
    expect(new URL(page.url()).pathname === `${LIST}${ids[2]}/`, 'Escape left the page');
    await w.press('.pager [rel=next]');
    await w.at(`${LIST}${ids[3]}/`);
    await w.clean('a step', 'side-next');
    await w.back();
    await w.at(`${LIST}${ids[2]}/`);
    await w.clean('a step back', 'side-prev');
  });
}

async function late(browser, width) {
  const v = await visit(browser, { width, name: 'late-', options: { height: width < 700 ? 664 : 900, context: { deviceScaleFactor: 1 } } }), { page } = v, w = ways(v);
  await v.ctx.addInitScript(watch);
  await v.step('Back waits for the list to be in order before it shows it', async () => {
    await w.go(FILTERED);
    const ids = (await shown(page)).map((o) => o.id);
    await w.press('.opp:not([hidden]) h3 a', 12);
    await w.at(`${LIST}${ids[12]}/`);
    await page.route('**/assets/*.js', (route) => (/passage/.test(route.request().url()) ? route.continue() : setTimeout(() => route.continue().catch(() => {}), 220)));
    await w.back();
    await w.at(LIST);
    await w.clean('Back over a slow line', 'out', 1200);
    expect(await sight(page, '#o-' + ids[12]) && await focus(page) === 't-' + ids[12], 'the focus is on ' + (await focus(page)));
    await page.unroute('**/assets/*.js');
  });
  await v.axe('finder');
  await v.close();
}

async function loading(browser, width) {
  const v = await visit(browser, { width, name: 'loading-', options: { context: { deviceScaleFactor: 1 } } }), { page, ctx } = v, cdp = await ctx.newCDPSession(page), counts = [];
  page.on('console', (m) => m.text().startsWith('count ') && counts.push(m.text().slice(6)));
  await ctx.addInitScript(() => {
    HTMLScriptElement.supports = () => false;
    let last;
    setInterval(() => {
      const count = document.querySelector('.pager span>[aria-hidden]');
      if (count && document.readyState !== 'loading' && last !== location.pathname + count.textContent) { last = location.pathname + count.textContent; console.info(`count ${location.pathname.split('/')[2]} ${count.textContent}`); }
    }, 8);
  });
  await page.goto(cfg.base + LIST);
  await page.locator('.opp h3 a').nth(2).click();
  await page.waitForURL(/opportunities\/.+/);
  await page.waitForTimeout(900);
  let late = true;
  await page.route('**/opportunities/*/', (route) => (late ? setTimeout(() => route.continue().catch(() => {}), 700) : route.continue()));
  const ids = await page.evaluate(() => navigation.entries()[navigation.currentEntry.index - 1].getState().list.map((x) => x[0])), place = async (rel) => { const b = await page.locator(`.pager [rel=${rel}]`).boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const at = { next: await place('next'), prev: await place('prev') };
  const hurry = async (...rels) => {
    let clicks = 0, was;
    counts.length = 0;
    for (const rel of rels) {
      clicks = rel === was ? clicks + 1 : 1; was = rel;
      if (rel === 'Escape') for (const type of ['keyDown', 'keyUp']) cdp.send('Input.dispatchKeyEvent', { type, key: rel, code: rel, windowsVirtualKeyCode: 27 }).catch(() => {});
      else for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) cdp.send('Input.dispatchMouseEvent', { type, ...at[rel], button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : clicks }).catch(() => {});
      await page.waitForTimeout(90);
    }
    await page.waitForTimeout(1500);
    return [...counts];
  };
  const say = (i, n) => `${ids[i]} ${n + 1} / ${ids.length}`, same = (got, want) => expect(JSON.stringify(got) === JSON.stringify(want), `${JSON.stringify(got)}, not ${JSON.stringify(want)}`);
  await v.step('every press counts while the next listing loads, and Escape takes them back', async () => {
    same(await hurry('next', 'next', 'next', 'Escape'), [say(2, 3), say(2, 4), say(2, 5), say(2, 2)]);
  });
  await v.step('a step on and back again stays where it is', async () => {
    same(await hurry('next', 'prev'), [say(2, 3), say(2, 2)]);
  });
  await v.step('only the last listing asked for is opened', async () => {
    same(await hurry('next', 'next', 'next', 'prev'), [say(2, 3), say(2, 4), say(2, 5), say(2, 4), say(4, 4)]);
    expect(await page.evaluate(() => history.length) === 3, 'the steps left entries behind');
  });
  late = false;
  await v.close();
}

async function without(browser) {
  for (const [name, context] of [['no scripts', { javaScriptEnabled: false }], ['reduced motion', { reducedMotion: 'reduce' }], ['data saving', { extraHTTPHeaders: { 'Save-Data': 'on' } }]]) {
    const v = await visit(browser, { width: 390, name: name + '-', options: { height: 664, context: { deviceScaleFactor: 1, ...context } } }), { page } = v;
    await v.step(name + ': the links lead on and back', async () => {
      await page.goto(cfg.base + LIST);
      const ids = await page.evaluate(() => [...document.querySelectorAll('.opp')].map((c) => c.dataset.id));
      await page.locator('.opp h3 a').nth(6).click();
      const now = async () => `${new URL(page.url()).pathname.split('/')[2]} ${await page.locator('.pager span>[aria-hidden]').textContent()}`;
      for (const [press, i] of [[null, 6], ['.pager [rel=next]', 7], ['.onward a:not([hidden])', 8], ['.pager [rel=prev]', 7]]) {
        if (press) await page.locator(press).click();
        await page.waitForURL(`**${LIST}${ids[i]}/`);
        await page.waitForTimeout(250);
        expect(await now() === `${ids[i]} ${i + 1} / ${ids.length}`, `${press}: ${await now()}`);
      }
      if (name === 'no scripts') return;
      if (name === 'data saving') await page.route('**/assets/*.js', (route) => setTimeout(() => route.continue().catch(() => {}), 150));
      expect(await page.evaluate(() => !document.getAnimations().some((a) => /view-transition-group/.test(a.effect.pseudoElement || ''))), 'something still moves');
      await page.keyboard.press('Escape', { noWaitAfter: true });
      await page.waitForURL('**' + LIST);
      await page.waitForTimeout(600);
      expect(await sight(page, '#o-' + ids[7]) && (await focus(page)) === `t-${ids[7]} ringed`, 'not back at the listing shown last, but at ' + (await focus(page)));
    });
    await v.close();
  }
}

async function fits(browser) {
  await Promise.all([320, 390, 741, 961, 1440].map(async (width) => {
    const v = await visit(browser, { width, name: 'fits-', options: { height: 700, context: { deviceScaleFactor: 1 } } }), { page } = v;
    for (const lang of ['', ...cfg.languages.map((l) => l + '/')]) for (const kind of ['scholarship', 'volunteering', 'competition']) await v.step(`${lang}${kind}: the arrows stand free`, async () => {
      await page.goto(`${cfg.base}/${lang}opportunities/${cfg.listings[kind]}/`);
      const s = await page.evaluate(() => {
        const box = (e) => e.getBoundingClientRect(), pager = document.querySelector('.pager'), meet = (a, b) => a.width && b.width && a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5;
        const crumbs = [...document.querySelectorAll('.crumb>*')].filter((e) => e.offsetWidth), near = [...crumbs, document.querySelector('.page-head .eyebrow'), document.querySelector('h1'), document.querySelector('.page-head .lede')].filter(Boolean);
        return { meets: near.filter((e) => meet(box(e), box(pager))).map((e) => e.textContent), crumbs: crumbs.some((e, i) => i && meet(box(e), box(crumbs[i - 1]))), small: [...pager.querySelectorAll('a')].some((a) => a.offsetWidth < 44 || a.offsetHeight < 44), floats: ['.pager', '.onward'].some((q) => { for (let e = document.querySelector(q); e; e = e.parentElement) if (/fixed|sticky/.test(getComputedStyle(e).position)) return true; }), over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      expect(!s.meets.length && !s.crumbs && !s.small && !s.floats && s.over <= 0, JSON.stringify(s));
    });
    await v.axe('listing');
    await v.close();
  }));
}

run(async (browser) => {
  const full = await chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  const wanted = (part) => !cfg.parts || cfg.parts.includes(part);
  for (const [from, width, name] of [[browser, 1440, 'fresh'], [full, 1440, 'kept'], [browser, 390, 'fresh'], [full, 390, 'kept']].filter(([, width, name]) => wanted(name + '-' + width))) {
    const v = await visit(from, { width, name: name + '-', options: { height: width < 700 ? 664 : 900, context: { deviceScaleFactor: 1, isMobile: width < 700, hasTouch: width < 700 } } });
    await v.ctx.addInitScript(watch);
    await v.ctx.addInitScript(seams);
    await walk(v, name === 'fresh' ? '' : 'ar/', name === 'kept');
    await others(v);
    await v.axe('listing');
    await v.close();
  }
  if (wanted('late')) for (const width of [1440, 390]) await late(browser, width);
  if (wanted('loading')) await loading(full, 1440);
  if (wanted('without')) await without(browser);
  if (wanted('fits')) await fits(browser);
  await full.close();
});
