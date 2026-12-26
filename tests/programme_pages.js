const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { SPACED } = require('./page_checks.js');

const PLANS = ['What we’re developing', 'Potential areas of education'];
const REBUILT = ['global-health-literacy', 'mental-health-wellbeing', 'financial-digital-literacy'];
const WIDTHS = [320, 366, 375, 390, 412, 430, 820, 1024, 1440];

const plans = (named) => [...document.querySelectorAll('.initiative')].flatMap((one) => {
  const what = one.querySelector('h3 span').textContent, wrong = [], frame = one.querySelector('.planned');
  const box = (e) => e.getBoundingClientRect();
  if (!frame || getComputedStyle(frame).borderTopStyle !== 'dashed' || parseFloat(getComputedStyle(frame).borderTopWidth) < 1) return [what + ': the plan has no dashed frame'];
  if (!frame.classList.contains('course')) {
    const title = frame.querySelector('h4'), first = frame.querySelector('li'), look = title && getComputedStyle(title);
    if (!title || !named.includes(title.textContent)) wrong.push('nothing says that this is a plan');
    else {
      if (!title.checkVisibility() || parseFloat(look.fontSize) < 16 || +look.fontWeight < 600) wrong.push('the title of the plan is easy to miss');
      if (box(title).top < box(frame).top || box(title).bottom > box(first).top) wrong.push('the title does not stand above its list');
    }
  }
  if (one.querySelector('a,button,input,select,summary,[tabindex],[role=button],[onclick]')) wrong.push('something in it can be pressed');
  if ([one, ...one.querySelectorAll('*')].some((e) => getComputedStyle(e).cursor === 'pointer')) wrong.push('it looks as if it can be pressed');
  return wrong.map((x) => what + ': ' + x);
});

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
  const needs = figures.map((e) => Math.max(box(e.querySelector('b')).width, ...[...e.lastChild.data.matchAll(/\S+/g)].map((m) => box(e.lastChild, m.index, m.index + m[0].length).width)));
  const room = right - left - 2 * parseFloat(getComputedStyle(figures[0].parentNode).columnGap || 0);
  if (innerWidth <= 365 && level(figures)) wrong.push('the figures do not stand below each other');
  if (innerWidth > 365 && !level(figures) && needs.reduce((a, b) => a + b) < room - 1) wrong.push('the figures do not stand side by side, although there is room');
  if (level(lessons) !== innerWidth > 650) wrong.push('the lessons do not stand ' + (innerWidth > 650 ? 'side by side' : 'below each other'));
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
    if (box.getBoundingClientRect().top - title.getBoundingClientRect().bottom < 8) wrong.push('stands too close to its heading');
    if (box.scrollHeight > box.clientHeight + 1) wrong.push('hides its last ' + (box.scrollHeight - box.clientHeight) + 'px');
    return wrong.map((x) => 'the message "' + title.textContent + '" ' + x);
  }));
};

run(async (browser) => {
  for (const width of [390, 1440]) for (const slug of REBUILT) {
    const v = await visit(browser, { width, name: slug + '-' }), { page } = v;
    page.setDefaultTimeout(5000);
    await page.goto(cfg.base + '/programmes/' + slug + '/');
    await v.step('plans', async () => {
      expect(await page.locator('.initiative').count() === 4, 'there are not four initiatives');
      const wrong = [...await page.evaluate(plans, PLANS), ...await page.evaluate(leftOver)];
      expect(!wrong.length, wrong.join('; '));
    });
    await v.step('connect with us', async () => {
      await page.click('.join a.btn');
      await page.waitForURL('**/contact/#partner');
      const at = await page.evaluate(() => [document.querySelector('header').getBoundingClientRect().bottom, document.querySelector('#partner :is(h2, h3)').getBoundingClientRect().top, innerHeight]);
      expect(at[1] >= at[0] && at[1] < at[2] / 2, 'the part about partnerships is not what one sees: ' + at.map(Math.round));
      await page.goBack();
    });
    await v.step('find local help', async () => {
      const button = page.locator('main a.btn[href$="/help/"]'), many = await button.count();
      expect(many === (slug.startsWith('financial') ? 0 : 1), many + ' links to Find local help');
      if (many) { await button.click(); await page.waitForURL('**/help/'); }
    });
    await v.close();
  }

  for (const width of [390, 1440]) {
    const v = await visit(browser, { width, name: 'what-we-do-' }), { page } = v, asked = [];
    page.on('request', (r) => { if (/-small\.\w+\.(avif|webp)$/.test(r.url())) asked.push(r.url()); });
    await page.goto(cfg.base + '/programmes/', { waitUntil: 'networkidle' });
    await v.step('pictures', async () => {
      expect(!asked.length, asked.length + ' small pictures are fetched before anybody scrolls to them');
      const all = page.locator('.programme');
      expect(await all.count() === 4, 'there are not four programmes');
      for (let i = 0; i < 4; i++) {
        await all.nth(i).scrollIntoViewIfNeeded();
        await page.waitForFunction((i) => { const p = document.querySelectorAll('.programme img')[i]; return p.checkVisibility() && p.complete && p.naturalWidth > 0; }, i, { timeout: 5000 });
      }
      expect(new Set(asked).size === 4, new Set(asked).size + ' of four small pictures were fetched');
    });
    await v.axe('all');
    await v.close();
  }
  const tall = await visit(browser, { width: 1440, name: 'what-we-do-tall-', options: { height: 1500 } });
  await tall.page.goto(cfg.base + '/programmes/');
  await tall.step('a picture that stands in the first window', () => tall.page.waitForFunction(() => { const p = document.querySelector('.programme img'); return p.checkVisibility() && p.complete && p.naturalWidth > 0; }, null, { timeout: 5000 }));
  await tall.close();

  const codes = [...cfg.codes];
  await Promise.all([0, 1, 2].map(async () => {
    for (let code; (code = codes.shift()) !== undefined;) {
      const v = await visit(browser, { width: 1440, name: 'course-' + (code || 'en') + '-' }), { page } = v;
      await page.goto(cfg.base + '/' + code + 'programmes/global-health-literacy/');
      await page.evaluate(() => document.fonts.ready);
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
