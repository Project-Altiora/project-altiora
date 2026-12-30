const { cfg, out, expect, visit, run, settled } = require('./browser_kit.js');
const { look, names, sizes } = require('./page_checks.js');

const rows = () => [...document.querySelectorAll('.group')].map((g) => {
  const at = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
  return {
    title: g.querySelector('h2').textContent, head: at(g.querySelector('h2')), list: at(g.querySelector('.team')),
    people: [...g.querySelectorAll('.member')].map((m) => {
      const button = m.querySelector('.profile-link'), face = m.querySelector('.avatar'), img = face.querySelector('img');
      return {
        who: m.id || m.dataset.person, own: !!m.id, name: m.querySelector('h3').textContent, called: button && document.getElementById(button.getAttribute('aria-labelledby')).textContent,
        works: [...m.querySelectorAll('.works li')].filter((x) => x.checkVisibility()).map((x) => x.textContent), row: at(m), face: at(face), words: at(m.querySelector('h3')), button: button && at(button), picture: img ? img.complete && img.naturalWidth > 0 : face.textContent.trim().length === 1,
      };
    }),
  };
});
const opened = (page) => page.evaluate(() => { const d = document.querySelector('dialog.profile'); return d && d.open ? { name: (d.querySelector('h2') || {}).textContent, text: d.querySelector('.profile-text').innerText } : null; });
const focused = (page) => page.evaluate(() => { const m = document.activeElement.closest('.member'); return m && document.activeElement.className === 'profile-link' ? (m.id ? 'own ' : 'again ') + (m.id || m.dataset.person) : document.activeElement.tagName; });
const same = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want));
const twice = (page) => page.evaluate(() => { const all = [...document.querySelectorAll('[id]')].map((e) => e.id); return all.filter((x, i) => all.indexOf(x) !== i); });
const there = (page, name) => page.waitForFunction((n) => { const d = document.querySelector('dialog.profile[open].full'); return d && (d.querySelector('h2') || {}).textContent === n; }, name);
async function closed(page, want) {
  let now;
  for (let i = 0; i < 60; i++) {
    now = [await opened(page), await focused(page), new URL(page.url()).hash];
    if (JSON.stringify(now) === JSON.stringify([null, want, ''])) return;
    await page.waitForTimeout(50);
  }
  same(now, [null, want, ''], 'after closing it');
}
const through = async (page) => { await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo({ top: y, behavior: 'instant' }); await new Promise((ok) => setTimeout(ok, 60)); } scrollTo({ top: 0, behavior: 'instant' }); }); await page.waitForLoadState('networkidle'); await settled(page); };

async function page_(browser, width, code) {
  const v = await visit(browser, { width, name: 'team-groups-' + code.replace('/', '-') }), { page } = v, wide = width > 900, names_ = cfg.people, rtl = code === 'ar/';
  page.setDefaultTimeout(8000);
  await page.goto(cfg.base + '/' + code + 'team/');
  await through(page);
  const facts = (seen) => {
    same(seen.map((g) => g.people.map((p) => p.who)), cfg.groups, 'the groups');
    for (const g of seen) for (const p of g.people) {
      const what = g.title + ', ' + p.who;
      same([p.name, p.called], [names_[p.who], names_[p.who]], what + ': the name shown and of its button');
      same(p.works, (cfg.works[p.who] || []).map((w) => (code ? cfg.words[w] : w)), what + ': the programmes on the card');
      expect(p.picture, what + ' has no picture and no letter');
      expect(p.button && p.button[0] <= p.row[0] + 1 && p.button[2] >= p.row[2] - 1 && p.button[3] - p.button[1] > 60, what + ' cannot be opened from the whole card: ' + p.button + ' in ' + p.row);
    }
  };
  const both = Object.keys(names_).filter((who) => cfg.groups.flat().filter((x) => x === who).length > 1).map((who) => 'is there 2 times with nothing to tell them apart: button "' + names_[who] + '"');
  const check = async (what) => { for (const x of [...await page.evaluate(look), ...(await page.evaluate(sizes)).found, ...await names(page)]) if (!both.includes(x)) out.problems.push(what + ' ' + code + width + ' ' + x); };
  await v.step('everybody stands on a ring around the Earth, under the name of their group', async () => {
    const seen = await page.evaluate(rows);
    facts(seen);
    for (const g of seen) {
      expect(Math.min(...g.people.map((p) => p.face[1])) >= g.head[3], g.title + ' does not stand above its people: ' + g.head);
      for (const p of g.people) expect(p.words[1] >= p.face[3] && Math.abs(p.words[0] + p.words[2] - p.face[0] - p.face[2]) < 6, g.title + ', ' + p.who + ': the name does not stand under the picture: ' + p.words + ' and ' + p.face);
    }
  });
  await check('orbit'); await v.fits('orbit'); await v.axe('orbit'); await v.shot('orbit', '.crew');
  await v.step('one press shows the plain list, and it stays after a reload and after coming back', async () => {
    const button = page.locator('.view'), list = () => page.evaluate(() => !document.querySelector('.crew').classList.contains('orbit'));
    same(await list(), false, 'the list before the press');
    await button.click(); await settled(page);
    const seen = await page.evaluate(rows);
    facts(seen);
    for (const g of seen) {
      expect(wide ? (rtl ? g.head[0] >= g.list[2] : g.head[2] <= g.list[0]) && Math.abs(g.head[1] - g.list[1]) < 60 : g.head[3] <= g.list[1], g.title + ' does not stand ' + (wide ? 'beside' : 'above') + ' its people: ' + g.head + ' and ' + g.list);
      for (const p of g.people) expect(p.face[3] <= p.row[3] && p.words[1] < p.face[3] && (rtl ? p.words[2] <= p.face[0] : p.words[0] >= p.face[2]), g.title + ', ' + p.who + ': the name does not stand beside the picture: ' + p.words + ' and ' + p.face);
    }
    await check('list'); await v.fits('list'); await v.axe('list'); await v.shot('list', '.crew');
    await page.reload(); same(await list(), true, 'the list after a reload');
    await page.goto(cfg.base + '/' + code + 'about/'); await page.goBack(); await page.waitForSelector('.crew.set'); same(await list(), true, 'the list after coming back');
    await button.click(); await settled(page); same(await list(), false, 'the list after a second press');
    same((await page.evaluate(rows)).map((g) => g.people.map((p) => p.who)), cfg.groups, 'the groups after both presses');
  });
  await v.step('the second card of a person opens the same profile, and Next shows everybody once', async () => {
    await page.locator('.member[data-person="' + cfg.twice + '"] .profile-link').click();
    await there(page, names_[cfg.twice]);
    const first = await opened(page), all = [];
    expect(first.text.includes(cfg.statement), 'the profile misses words: ' + JSON.stringify(first));
    same(await twice(page), [], 'ids that are there twice while a profile is open');
    for (let i = 0; i < Object.keys(names_).length; i++) { const { name } = await opened(page); all.push(name); await page.click('.profile-next'); await page.waitForFunction((n) => (document.querySelector('dialog.profile h2') || {}).textContent !== n, name); }
    same([...all].sort(), Object.values(names_).sort(), 'everybody once');
    await there(page, names_[cfg.twice]);
    await settled(page); await check('profile'); await v.fits('profile'); await v.shot('profile'); await v.axe('profile');
    await page.keyboard.press('Escape');
    await closed(page, 'again ' + cfg.twice);
  });
  await v.step('a leader’s profile names the programmes', async () => {
    const [who, works] = Object.entries(cfg.works)[1];
    await page.locator('.member[data-person="' + who + '"] .profile-link').click();
    await there(page, names_[who]);
    const { text } = await opened(page);
    for (const w of works) expect(text.includes(code ? cfg.words[w] : w), 'the profile does not name ' + w);
    await page.keyboard.press('Escape');
    await closed(page, 'again ' + who);
  });
  await v.step('a link to a person opens their profile', async () => {
    await page.goto(cfg.base + '/' + code + 'team/#' + cfg.twice); await page.reload();
    await there(page, names_[cfg.twice]);
    await page.click('.profile-close');
    await closed(page, 'own ' + cfg.twice);
  });
  await v.step('the people on the home page and on a programme page are there once, and open over the page they stand on', async () => {
    for (const [at, list, want] of [['', '.faces a', Object.keys(names_)], [cfg.programme[0], '.people a', cfg.programme[1]]]) {
      await page.goto(cfg.base + '/' + code + at);
      same((await page.$$eval(list, (a) => a.map((x) => x.hash.slice(1)))).sort(), [...want].sort(), 'the people on /' + at);
      const last = page.locator(list + '[href$="#' + cfg.twice + '"]'), title = await page.textContent('h1');
      await last.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForFunction(() => window.altioraPerson); await last.focus(); await page.keyboard.press('Enter');
      await there(page, names_[cfg.twice]);
      same([new URL(page.url()).pathname + new URL(page.url()).hash, await page.textContent('h1')], ['/' + code + 'team/#' + cfg.twice, title], 'the address and the page under the profile');
      expect((await opened(page)).text.includes(cfg.statement), 'the profile opened from /' + at + ' misses words');
      await page.click('.profile-next'); await page.waitForFunction((n) => (document.querySelector('dialog.profile h2') || {}).textContent !== n, names_[cfg.twice]);
      await page.click('.profile-prev'); await there(page, names_[cfg.twice]);
      await page.keyboard.press('Escape');
      await page.waitForFunction((want) => !document.querySelector('dialog[open]') && location.pathname === want && document.activeElement.hash, '/' + code + at);
      same(await page.evaluate(() => [document.activeElement.hash.slice(1), document.querySelector('base') === null]), [cfg.twice, true], 'after closing it on /' + at);
      const links = await page.$$eval('a[href]', (all) => [...new Set(all.map((a) => a.href.split('#')[0]))].filter((x) => x.startsWith(location.origin) && /\/team\/team\//.test(x)));
      same(links, [], 'addresses the profile has bent');
    }
  });
  await v.close();
}

async function plain(browser, width) {
  const v = await visit(browser, { width, name: 'team-plain-', options: { context: { javaScriptEnabled: false } } }), { page } = v;
  await page.goto(cfg.base + '/team/');
  await v.step('without scripts every card is there to read', async () => {
    const seen = await page.$$eval('.group', (all) => all.map((g) => [...g.querySelectorAll('.member')].map((m) => [m.id || m.dataset.person, [...m.querySelectorAll('h3, .statement')].every((e) => e.checkVisibility() && e.getBoundingClientRect().height > 10)])));
    same(seen.map((g) => g.map(([who]) => who)), cfg.groups, 'the groups');
    expect(seen.flat().every(([, there]) => there), 'words are missing: ' + JSON.stringify(seen));
  });
  await v.fits('plain'); await v.shot('plain'); await v.close();
}

async function printed(browser) {
  const v = await visit(browser, { width: 1440, name: 'team-print-' }), { page } = v;
  await page.goto(cfg.base + '/team/'); await page.waitForSelector('.crew.set');
  await v.step('on paper the whole list is there, whatever the screen shows', async () => {
    await page.emulateMedia({ media: 'print' });
    const seen = await page.$$eval('.member', (all) => all.map((m) => { const b = m.getBoundingClientRect(); return [m.id || m.dataset.person, [...m.querySelectorAll('h3, .statement')].every((e) => e.checkVisibility() && e.getBoundingClientRect().height > 10), Math.round(b.top), Math.round(b.bottom)]; }));
    same(seen.map(([who]) => who), cfg.groups.flat(), 'the people');
    expect(seen.every(([, there]) => there), 'words are missing: ' + JSON.stringify(seen));
    seen.forEach((a, i) => { if (i) expect(a[2] >= seen[i - 1][3] - 1, a[0] + ' lies over ' + seen[i - 1][0]); });
  });
  await v.close();
}

run(async (browser) => {
  for (const code of ['', 'ar/']) for (const width of [390, 1440]) await page_(browser, width, code);
  for (const width of [390, 1440]) await plain(browser, width);
  await printed(browser);
});
