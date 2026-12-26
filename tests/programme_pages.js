const { cfg, out, expect, visit, run } = require('./browser_kit.js');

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
  const box = (e) => e.getBoundingClientRect(), frame = box(document.querySelector('.planned.course')), wrong = [];
  const lines = (e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size; };
  const row = (list, wanted, what) => {
    const b = list.map(box), level = b.every((x) => Math.abs(x.top - b[0].top) < 2);
    if (level !== wanted) wrong.push(what + (wanted ? ' do not stand side by side' : ' do not stand below each other'));
    for (let i = 1; i < b.length; i++) if (level ? (rtl ? b[i].right > b[i - 1].left + 1 : b[i].left < b[i - 1].right - 1) : b[i].top < b[i - 1].bottom - 1) wrong.push(what + ' are out of order or overlap');
    for (const x of b) if (x.left < frame.left || x.right > frame.right + 1) wrong.push(what + ' run out of the frame');
  };
  const figures = [...document.querySelectorAll('.figures li')], lessons = [...document.querySelectorAll('.lessons li')];
  if (figures.length !== 3 || lessons.length !== 4) return ['there are ' + figures.length + ' figures and ' + lessons.length + ' lessons'];
  for (const e of figures) if (lines(e.querySelector('b')) !== 1) wrong.push('"' + e.querySelector('b').textContent + '" breaks');
  row(figures, innerWidth > 365, 'the figures'); row(lessons, innerWidth > 650, 'the lessons');
  return [...new Set(wrong)];
};

run(async (browser) => {
  for (const width of [390, 1440]) for (const slug of REBUILT) {
    const v = await visit(browser, { width, name: slug + '-' }), { page } = v;
    page.setDefaultTimeout(5000);
    await page.goto(cfg.base + '/programmes/' + slug + '/');
    await v.step('plans', async () => {
      expect(await page.locator('.initiative').count() === 4, 'there are not four initiatives');
      const wrong = await page.evaluate(plans, PLANS);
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
      expect(asked.length <= (width < 600 ? 0 : 1), asked.length + ' small pictures are fetched before anybody gets near them');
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

  const codes = [...cfg.codes];
  await Promise.all([0, 1, 2].map(async () => {
    for (let code; (code = codes.shift()) !== undefined;) {
      const v = await visit(browser, { width: 1440, name: 'course-' + (code || 'en') + '-' }), { page } = v;
      await page.goto(cfg.base + '/' + code + 'programmes/global-health-literacy/');
      await page.evaluate(() => document.fonts.ready);
      await v.step('figures and lessons', async () => {
        const wrong = [];
        for (const width of WIDTHS) {
          await page.setViewportSize({ width, height: 900 });
          await page.waitForFunction((w) => innerWidth === w, width);
          for (const x of await page.evaluate(course, /^(ar|ur)/.test(code))) wrong.push(x + ' at ' + width);
        }
        expect(!wrong.length, wrong.join('; '));
      });
      await v.close();
    }
  }));
  out.data.codes = cfg.codes.length;
});
