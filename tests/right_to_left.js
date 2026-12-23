const { cfg, out, visit, run } = require('./browser_kit.js');
const { look, all, sizes, borders, names, tall, walk, USE } = require('./page_checks.js');

async function side(v, rtl) {
  if (!rtl) return;
  await v.page.route((u) => u.origin === cfg.base && !u.pathname.startsWith('/assets/') && !u.pathname.startsWith('/api/'), async (r) => {
    if (r.request().resourceType() !== 'document') return r.continue();
    const got = await r.fetch(), body = (await got.text()).replace(/<html lang="en" dir="ltr"/, '<html lang="ar" dir="rtl"');
    return r.fulfill({ response: got, body });
  });
}

const check = async (page, what) => { const bad = await page.evaluate(look); if (bad.length) out.problems.push(what + ' ' + bad.slice(0, 12).join('\n   ') + (bad.length > 12 ? '\n   and ' + (bad.length - 12) + ' more' : '')); };

const each = (list) => [360, 1280].flatMap((width) => [true, false].flatMap((rtl) => list.map((it) => ({ width, rtl, it }))));

const everyPage = (browser) => all(each(cfg.pages), async ({ width, rtl, it: at }) => {
  const shoot = cfg.shoot[at], name = (rtl ? 'rtl-' : 'ltr-') + (shoot ? shoot + '-' : ''), what = at + ' ' + name + width, use = USE[at];
  const v = await visit(browser, { width, name, allowed: [[404, '/api/'], [501, '/api/']] });
  await side(v, rtl);
  await v.step(at, async () => {
    await v.page.goto(cfg.base + at); await v.page.waitForLoadState('networkidle');
    await check(v.page, what); if (rtl) await v.axe(at); if (shoot) await v.shot('page');
    if (!use) return;
    await use(v.page); await v.page.waitForTimeout(300);
    await check(v.page, what + ' in use'); if (rtl) await v.axe(at + ' in use'); if (shoot) await v.shot('used');
  });
  await v.close();
});

async function sameAsTheBuild(browser) {
  const v = await visit(browser, { width: 1280 }), { page } = v;
  await page.goto(cfg.base + '/start/'); await page.waitForLoadState('networkidle');
  for (const c of cfg.cases) {
    const got = await page.evaluate(async ([built, tag, dir, text]) => {
      const put = document.createElement(tag); if (dir) put.dir = dir; put.textContent = text; document.querySelector('main').append(put);
      await new Promise((r) => setTimeout(r));
      const t = document.createElement('template'); t.innerHTML = built;
      const mine = put.cloneNode(true); mine.removeAttribute('data-arabic'); const same = mine.isEqualNode(t.content.firstElementChild), html = mine.outerHTML;
      put.textContent = 'English again'; await new Promise((r) => setTimeout(r));
      const back = put.outerHTML; put.remove();
      return { same, html, back };
    }, c);
    if (!got.same) out.problems.push('the script says ' + got.html + ' and the build ' + c[0]);
    if (got.back !== `<${c[1]}${c[2] ? ` dir="${c[2]}"` : ''}>English again</${c[1]}>`) out.problems.push('marks are left behind: ' + got.back);
  }
  await v.axe('marked'); await v.close();
}

const signedIn = (browser) => all(each(cfg.desks), async ({ width, rtl, it: s }) => {
  const v = await visit(browser, { width, session: cfg.sessions[s.who], name: (rtl ? 'rtl-' : 'ltr-') + s.name + '-' }), { page } = v;
  page.setDefaultTimeout(15000);
  await side(v, rtl);
  await v.step(s.name, async () => {
    await page.goto(cfg.base + s.at); await page.waitForSelector(s.ready); await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.querySelectorAll('main details').forEach((d) => { d.open = true; }));
    if (s.pick) await page.selectOption(s.pick[0], s.pick[1]);
    for (const press of s.press || []) { await page.locator(press).first().click(); await page.waitForTimeout(400); }
    await page.waitForLoadState('networkidle'); await page.evaluate(() => window.scrollTo(0, 0));
    await check(page, s.name + (rtl ? ' rtl ' : ' ltr ') + width);
    if (rtl) await v.axe('desk');
    await v.shot('desk', s.shot);
    if (rtl) return;
    const say = (list) => { for (const x of list) out.problems.push(s.name + ' ' + width + ' ' + x); };
    say((await page.evaluate(sizes)).found); say((await names(page)).filter((x) => !/2 times .*"Read it, then verify"/.test(x))); say(await borders(page)); if (width === 360) say(await page.evaluate(tall));
    say((await walk(page)).found);
  });
  await v.close();
});

run(cfg.desks ? signedIn : async (browser) => { await sameAsTheBuild(browser); await everyPage(browser); });
