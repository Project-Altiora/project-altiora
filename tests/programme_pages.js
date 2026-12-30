const { cfg, out, expect, visit, run, arrived } = require('./browser_kit.js');
const { SPACED } = require('./page_checks.js');

const PLANS = ['What we’re developing', 'Potential areas of education'];
const SLUGS = ['global-health-literacy', 'mental-health-wellbeing', 'financial-digital-literacy', 'youth-innovation-entrepreneurship'];
const WIDTHS = [320, 366, 390, 430, 650, 651, 820, 1000, 1001, 1440];

const closed = () => [...document.querySelectorAll('.initiative')].flatMap((one) => {
  const name = one.querySelector('h3'), line = one.querySelector('.line'), what = name.textContent, wrong = [], box = (e) => e.getBoundingClientRect();
  if (one.open || one.querySelector('.inside').checkVisibility({ contentVisibilityAuto: true })) wrong.push('shows its detail to people who did not open it');
  if (!name.checkVisibility() || !line.checkVisibility() || box(line).top < box(name).top - 2) wrong.push('does not show its name first and its sentence after it');
  if ((line.textContent.match(/[.!?](?=\s|$)/g) || []).length !== 1) wrong.push('says more than one sentence: ' + line.textContent);
  if (box(one.querySelector('summary')).height < 44) wrong.push('is too low to press');
  return wrong.map((x) => what + ' ' + x);
});
const opened = (named) => [...document.querySelectorAll('.initiative')].flatMap((one) => {
  const what = one.querySelector('h3').textContent, wrong = [], inside = one.querySelector('.inside'), intro = one.querySelector('.intro'), plan = one.querySelector('.planned'), box = (e) => e.getBoundingClientRect();
  if (!one.open || !inside.checkVisibility() || !intro || !intro.checkVisibility()) return [what + ' does not show its detail'];
  if (box(intro).top < box(one.querySelector('summary')).bottom - 1) wrong.push('its detail lies over its name');
  if (plan && !plan.classList.contains('course')) {
    const title = plan.querySelector('h4'), first = plan.querySelector('li'), look = title && getComputedStyle(title);
    if (!title || !named.includes(title.textContent)) wrong.push('nothing says that this is a plan');
    else if (!title.checkVisibility() || parseFloat(look.fontSize) < 16 || +look.fontWeight < 600 || box(title).bottom > box(first).top) wrong.push('the title of the plan is easy to miss');
  }
  if (inside.querySelector('a,button,input,select,summary,[tabindex],[role=button],[onclick]')) wrong.push('something in it can be pressed');
  if ([inside, ...inside.querySelectorAll('*')].some((e) => getComputedStyle(e).cursor === 'pointer')) wrong.push('it looks as if it can be pressed');
  if (inside.scrollWidth > inside.clientWidth + 1) wrong.push('its detail runs out of its place');
  return wrong.map((x) => what + ': ' + x);
});
const openAll = () => { for (const d of document.querySelectorAll('.initiative')) d.open = true; };

const course = (rtl) => {
  const frame = document.querySelector('.planned.course'), look = getComputedStyle(frame), edge = frame.getBoundingClientRect(), wrong = [];
  const left = edge.left + frame.clientLeft + parseFloat(look.paddingLeft), right = edge.left + frame.clientLeft + frame.clientWidth - parseFloat(look.paddingRight);
  const text = (node, from, to) => { const r = document.createRange(); r.selectNodeContents(node); if (to) { r.setStart(node, from); r.setEnd(node, to); } return r; };
  const box = (...at) => text(...at).getBoundingClientRect(), top = (e) => e.firstElementChild.getBoundingClientRect().top;
  const lines = (e) => new Set([...text(e).getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size;
  const level = (list) => list.every((e) => Math.abs(top(e) - top(list[0])) < 2);
  const placed = (list, what) => list.map((e) => box(e)).forEach((x, i, all) => {
    const over = Math.max(left - x.left, x.right - right), before = all[i - 1];
    if (over > 1) wrong.push(what + ' run out of the frame by ' + Math.ceil(over) + 'px');
    if (before && x.top < before.bottom - 1 && !(Math.abs(top(list[i]) - top(list[i - 1])) < 2 && (rtl ? x.right <= before.left + 1 : x.left >= before.right - 1))) wrong.push(what + ' are out of order or overlap');
  });
  const figures = [...document.querySelectorAll('.figures li')], lessons = [...document.querySelectorAll('.lessons li')];
  if (figures.length !== 3 || lessons.length !== 4) return ['there are ' + figures.length + ' figures and ' + lessons.length + ' lessons'];
  for (const e of figures) if (lines(e.querySelector('b')) !== 1) wrong.push('"' + e.querySelector('b').textContent + '" breaks');
  const needs = figures.map((e) => Math.max(box(e.querySelector('b')).width, e.offsetWidth));
  const room = right - left - 2 * parseFloat(getComputedStyle(figures[0].parentNode).columnGap || 0);
  if (!level(figures) && needs.reduce((a, b) => a + b) < room - 1) wrong.push('the figures do not stand side by side, although there is room');
  const columns = new Set(lessons.map((e) => Math.round(e.getBoundingClientRect().left))).size, wanted = innerWidth > 1000 ? 4 : innerWidth > 650 ? 2 : 1;
  if (columns !== wanted) wrong.push('the lessons stand in ' + columns + ' columns instead of ' + wanted);
  placed(figures, 'the figures'); placed(lessons, 'the lessons');
  return [...new Set(wrong)];
};

const leftOver = () => [...document.querySelectorAll('main :is(p,li,dd,.row-link span)')].filter((e) => e.checkVisibility() && !e.children.length).flatMap((e) => {
  const node = e.firstChild, text = node.data.trimEnd(), last = text.lastIndexOf(' ') + 1, before = text.lastIndexOf(' ', last - 2) + 1, range = document.createRange();
  const box = (from, to) => { range.setStart(node, from); range.setEnd(node, to); return range.getBoundingClientRect(); };
  if (!before) return [];
  const word = box(last, text.length);
  return word.top > box(before, last - 1).top + 2 && word.width < .2 * e.getBoundingClientRect().width ? ['"' + text.slice(last) + '" is left over on a line of its own: ' + text.slice(0, 40)] : [];
});

const messages = () => {
  const boxes = [...document.querySelectorAll('.section textarea')];
  return (boxes.length === 5 ? [] : ['there are ' + boxes.length + ' ready messages']).concat(boxes.flatMap((box) => {
    const title = box.closest('.section').querySelector('h2'), wrong = [];
    const a = title.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (Math.max(b.top - a.bottom, b.left - a.right, a.left - b.right) < 8) wrong.push('stands too close to its heading');
    if (box.scrollHeight > box.clientHeight + 1) wrong.push('hides its last ' + (box.scrollHeight - box.clientHeight) + 'px');
    return wrong.map((x) => 'the message "' + title.textContent + '" ' + x);
  }));
};

run(async (browser) => {
  for (const width of [390, 1440]) for (const slug of SLUGS) {
    const v = await visit(browser, { width, name: slug + '-' }), { page } = v, many = slug.startsWith('youth') ? 3 : 4;
    page.setDefaultTimeout(5000);
    await page.goto(cfg.base + '/programmes/' + slug + '/');
    await v.step('initiatives', async () => {
      expect(await page.locator('.initiative').count() === many, 'there are not ' + many + ' initiatives');
      const wrong = await page.evaluate(closed);
      for (let i = 0; i < many; i++) {
        const line = page.locator('.initiative > summary').nth(i), at = () => line.evaluate((e) => Math.round(e.getBoundingClientRect().top));
        await line.scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
        const before = await at();
        if (i % 2) await line.press('Enter'); else await line.click();
        await page.waitForTimeout(100);
        const after = await at();
        if (Math.abs(before - after) > 1) wrong.push('opening number ' + (i + 1) + ' moves its name by ' + (after - before) + 'px');
      }
      wrong.push(...await page.evaluate(opened, PLANS), ...await page.evaluate(leftOver));
      expect(!wrong.length, wrong.join('; '));
    });
    await v.axe('open'); await v.shot('open', '.initiatives'); await v.fits('open');
    await v.step('connect with us', async () => {
      await page.click('.join .way a');
      await arrived(page, '/contact/#partner');
      const at = await page.evaluate(() => [document.querySelector('header').getBoundingClientRect().bottom, document.querySelector('#partner :is(h2, h3)').getBoundingClientRect().top, innerHeight]);
      expect(at[1] >= at[0] && at[1] < at[2] / 2, 'the part about partnerships is not what one sees: ' + at.map(Math.round));
      await page.evaluate(() => { setTimeout(() => history.back(), 0); });
      await arrived(page, '/' + slug + '/');
    });
    await v.step('find local help', async () => {
      const button = page.locator('main a.btn[href$="/help/"]'), many = await button.count();
      expect(many === (/health/.test(slug) ? 1 : 0), many + ' links to Find local help');
      if (many) { await button.click(); await arrived(page, '/help/'); }
    });
    await v.close();
  }

  for (const width of [390, 1440]) {
    const v = await visit(browser, { width, name: 'what-we-do-' }), { page } = v, asked = [];
    page.on('request', (r) => { if (/\/print-\w+\.\w+\.svg$/.test(r.url())) asked.push(r.url().replace(/.*\/print-(\w+)\..*/, '$1')); });
    await page.goto(cfg.base + '/programmes/', { waitUntil: 'networkidle' });
    await v.step('four programmes', async () => {
      const seen = await page.evaluate(() => ['.programme-link', '.programme h3 a'].map((q) => [...document.querySelectorAll(q)].map((a) => a.pathname.split('/')[2])));
      for (const list of seen) expect(JSON.stringify([...list].sort()) === JSON.stringify([...SLUGS].sort()), 'the programmes are ' + list);
      expect(asked.join() === 'three', 'the pictures asked for before anybody pressed anything: ' + asked);
      expect(await page.evaluate(() => { const p = document.querySelector('.prog-hero img'); return p.checkVisibility() && p.complete && p.naturalWidth > 0; }), 'the picture at the top is not there');
      const names = await page.evaluate(() => [...document.querySelectorAll('.programme')].map((p) => p.querySelectorAll('ol li').length));
      expect(names.join() === '4,4,4,3', 'the initiatives named: ' + names);
    });
    await v.axe('all'); await v.fits('all');
    await v.close();
  }

  const codes = [...cfg.codes];
  await Promise.all([0, 1, 2].map(async () => {
    for (let code; (code = codes.shift()) !== undefined;) {
      const v = await visit(browser, { width: 1440, name: 'course-' + (code || 'en') + '-' }), { page } = v;
      await page.goto(cfg.base + '/' + code + 'programmes/global-health-literacy/');
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(openAll);
      await v.step('figures and lessons', async () => {
        const wrong = [];
        for (const spaced of [false, true]) {
          if (spaced) await page.addStyleTag({ content: SPACED });
          for (const width of WIDTHS) {
            await page.setViewportSize({ width, height: 900 });
            await page.waitForFunction((w) => innerWidth === w, width);
            for (const x of await page.evaluate(course, /^(ar|ur)/.test(code))) wrong.push(x + ' at ' + width + (spaced ? ' with wide spacing' : ''));
          }
        }
        expect(!wrong.length, wrong.join('; '));
      });
      await page.goto(cfg.base + '/' + code + 'contact/');
      await page.evaluate(() => document.fonts.ready);
      await v.step('ready messages', async () => {
        const wrong = [];
        for (const spaced of [false, true]) {
          if (spaced) await page.addStyleTag({ content: SPACED });
          for (const width of [320, 390, 1440]) {
            await page.setViewportSize({ width, height: 900 });
            await page.waitForFunction((w) => innerWidth === w, width);
            for (const x of await page.evaluate(messages)) wrong.push(x + ' at ' + width + (spaced ? ' with wide spacing' : ''));
          }
        }
        expect(!wrong.length, wrong.join('; '));
      });
      await v.close();
    }
  }));
  out.data.codes = cfg.codes.length;
});
