const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { look, names, sizes } = require('./page_checks.js');

const rows = () => [...document.querySelectorAll('.group')].map((g) => {
  const at = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); };
  return {
    title: g.querySelector('h2').textContent, head: at(g.querySelector('h2')), list: at(g.querySelector('.team')),
    people: [...g.querySelectorAll('.member')].map((m) => {
      const button = m.querySelector('.profile-link'), face = m.querySelector('.avatar'), img = face.querySelector('img');
      return {
        who: m.id || m.dataset.person, own: !!m.id, name: m.querySelector('h3').textContent, called: button && document.getElementById(button.getAttribute('aria-labelledby')).textContent,
        works: [...m.querySelectorAll('.works li')].map((x) => x.textContent), row: at(m), face: at(face), words: at(m.querySelector('h3')), button: button && at(button), picture: img ? img.complete && img.naturalWidth > 0 : face.textContent.trim().length === 1,
      };
    }),
  };
});
const opened = (page) => page.evaluate(() => { const d = document.querySelector('dialog.profile'); return d && d.open ? { name: d.querySelector('h2').textContent, text: d.querySelector('.profile-text').innerText } : null; });
const focused = (page) => page.evaluate(() => { const m = document.activeElement.closest('.member'); return m && document.activeElement.className === 'profile-link' ? (m.id ? 'own ' : 'again ') + (m.id || m.dataset.person) : document.activeElement.tagName; });
const same = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), what + ': ' + JSON.stringify(got) + ' instead of ' + JSON.stringify(want));
const twice = (page) => page.evaluate(() => { const all = [...document.querySelectorAll('[id]')].map((e) => e.id); return all.filter((x, i) => all.indexOf(x) !== i); });
async function closed(page, want) {
  let now;
  for (let i = 0; i < 40; i++) {
    now = [await opened(page), await focused(page), new URL(page.url()).hash];
    if (JSON.stringify(now) === JSON.stringify([null, want, ''])) return;
    await page.waitForTimeout(50);
  }
  same(now, [null, want, ''], 'after closing it');
}
const through = async (page) => { await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((ok) => setTimeout(ok, 60)); } scrollTo(0, 0); }); await page.waitForLoadState('networkidle'); };

async function page_(browser, width, code) {
  const v = await visit(browser, { width, name: 'team-groups-' + code.replace('/', '-') }), { page } = v, wide = width > 900, names_ = cfg.people;
  page.setDefaultTimeout(8000);
  await page.goto(cfg.base + '/' + code + 'team/');
  await through(page);
  await v.step('the groups and their rows', async () => {
    const seen = await page.evaluate(rows), rtl = code === 'ar/';
    same(seen.map((g) => g.people.map((p) => p.who)), cfg.groups, 'the groups');
    for (const g of seen) {
      expect(wide ? (rtl ? g.head[0] >= g.list[2] : g.head[2] <= g.list[0]) && Math.abs(g.head[1] - g.list[1]) < 60 : g.head[3] <= g.list[1], g.title + ' does not stand ' + (wide ? 'beside' : 'above') + ' its people: ' + g.head + ' and ' + g.list);
      for (const p of g.people) {
        const what = g.title + ', ' + p.who;
        same([p.name, p.called], [names_[p.who], names_[p.who]], what + ': the name on the row and of its button');
        same(p.works, (cfg.works[p.who] || []).map((w) => (code ? cfg.words[w] : w)), what + ': the programmes on the card');
        expect(p.picture, what + ' has no picture and no letter');
        expect(p.face[3] <= p.row[3] && p.words[1] < p.face[3] && (rtl ? p.words[2] <= p.face[0] : p.words[0] >= p.face[2]), what + ': the name does not stand beside the picture: ' + p.words + ' and ' + p.face);
        expect(p.button && p.button[0] <= p.row[0] + 1 && p.button[2] >= p.row[2] - 1 && p.button[3] - p.button[1] > 60, what + ' cannot be opened from the whole row: ' + p.button + ' in ' + p.row);
      }
    }
  });
  const both = Object.keys(names_).filter((who) => cfg.groups.flat().filter((x) => x === who).length > 1).map((who) => 'is there 2 times with nothing to tell them apart: button "' + names_[who] + '"');
  for (const x of [...await page.evaluate(look), ...(await page.evaluate(sizes)).found, ...await names(page)]) if (!both.includes(x)) out.problems.push('team ' + code + width + ' ' + x);
  await v.fits('page'); await v.axe('page');
  await v.step('the second row of a person opens the same profile, and Next shows everybody once', async () => {
    await page.locator('.member[data-person="' + cfg.twice + '"] .profile-link').click();
    const first = await opened(page), all = [];
    same(first && first.name, names_[cfg.twice], 'the profile that opens');
    expect(first.text.includes(cfg.statement), 'the profile misses words: ' + JSON.stringify(first));
    same(await twice(page), [], 'ids that are there twice while a profile is open');
    for (let i = 0; i < Object.keys(names_).length; i++) { all.push((await opened(page)).name); await page.click('.profile-next'); }
    same([...all].sort(), Object.values(names_).sort(), 'everybody once');
    same((await opened(page)).name, names_[cfg.twice], 'the profile after the last one');
    await v.fits('profile'); await v.shot('profile'); await v.axe('profile');
    await page.keyboard.press('Escape');
    await closed(page, 'again ' + cfg.twice);
  });
  await v.step('a leader’s profile names the programmes', async () => {
    const [who, works] = Object.entries(cfg.works)[1];
    await page.locator('.member[data-person="' + who + '"] .profile-link').click();
    const { text } = await opened(page);
    for (const w of works) expect(text.includes(code ? cfg.words[w] : w), 'the profile does not name ' + w);
    await page.keyboard.press('Escape');
  });
  await v.step('a link to a person opens their profile', async () => {
    await page.goto(cfg.base + '/' + code + 'team/#' + cfg.twice); await page.reload();
    same((await opened(page))?.name, names_[cfg.twice], 'the profile behind the link');
    await page.click('.profile-close');
    await closed(page, 'own ' + cfg.twice);
  });
  await v.step('the lists on the home page and a programme page show each person once and lead to their profile', async () => {
    for (const [at, list, want] of [['', '.roster li a', Object.keys(names_)], [cfg.programme[0], 'main a[href*="team/#"]', cfg.programme[1]]]) {
      await page.goto(cfg.base + '/' + code + at);
      same((await page.$$eval(list, (a) => a.map((x) => x.hash.slice(1)))).sort(), [...want].sort(), 'the people on /' + at);
      const last = page.locator(list + '[href$="#' + cfg.twice + '"]');
      await last.focus(); await page.keyboard.press('Enter');
      await page.waitForURL('**/team/#' + cfg.twice); await page.waitForSelector('dialog.profile[open]');
      same((await opened(page)).name, names_[cfg.twice], 'the profile opened from /' + at);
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

run(async (browser) => {
  for (const code of ['', 'ar/']) for (const width of [390, 1440]) await page_(browser, width, code);
  for (const width of [390, 1440]) await plain(browser, width);
});
