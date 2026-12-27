const { cfg, out, expect, visit, run } = require('./browser_kit');

const soon = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
const jump = (page, y) => page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
const rest = (page) => page.evaluate(() => new Promise((ok) => { const from = performance.now(); let was = scrollY, still = 0; const look = () => { still = scrollY === was ? still + 1 : 0; was = scrollY; if (still > 8 && performance.now() - from > 250) ok(); else requestAnimationFrame(look); }; look(); }));
const inside = (page, list) => page.evaluate((list) => list.filter((s) => { const b = document.querySelector(s).getBoundingClientRect(); return !(b.width && b.top >= 0 && b.bottom <= innerHeight); }), list);
const open = async (browser, name, width, height, lang = '', context = {}) => {
  const v = await visit(browser, { width, name, options: { height, context: { deviceScaleFactor: 1, hasTouch: width < 961, isMobile: width < 961, ...context } } });
  await v.page.goto(`${cfg.base}/${lang}opportunities/`);
  await v.page.waitForFunction(() => document.fonts.status === 'loaded');
  return v;
};

async function panel(browser) {
  for (const [lang, width, height] of [['', 1440, 900], ['ru/', 1440, 900], ['ar/', 1440, 900], ['', 1440, 620], ['fr/', 1366, 641], ['ur/', 1024, 1000]]) {
    const v = await open(browser, `panel-${lang.slice(0, 2)}${height}-`, width, height, lang), { page } = v;
    await v.step('the panel stands beside the list, or the way back to it does', async () => {
      const box = await page.evaluate(() => { const f = document.querySelector('#filters'); return { tall: f.offsetHeight, stays: f.classList.contains('stays'), scrolls: f.scrollHeight - f.clientHeight, over: getComputedStyle(f).overflowY }; });
      expect(box.over === 'visible' && box.scrolls <= 1, 'the panel has a scroll area of its own: ' + JSON.stringify(box));
      for (const y of [1700, 4200]) {
        await jump(page, y); await soon(page);
        const lost = await inside(page, box.stays ? ['#live', '#age', '[name=type]', '[name=cost]', '[name=open]', '#reset', '#again'] : ['#up']);
        expect(!lost.length, `at ${y} px, ${JSON.stringify(box)}, out of reach: ${lost}`);
        expect(await page.locator('#up').isVisible() !== box.stays, 'both the panel and the way back to it show');
      }
      out.data[`panel-${lang}${width}-${height}`] = [box.tall, box.stays];
      if (box.stays) return;
      await page.locator('#up').click(); await rest(page);
      const lost = await inside(page, ['#live']);
      expect(!lost.length && await page.evaluate(() => document.activeElement.id) === 'live', 'the button does not lead to the first field');
    });
    await v.step('every field can be reached with the keyboard and is seen', async () => {
      await page.focus('#live');
      for (let i = 0; i < 24; i++) {
        const s = await page.evaluate(() => { const e = document.activeElement, b = (e.closest('label') || e).getBoundingClientRect(), bar = document.querySelector('.hold > .glass').getBoundingClientRect(); return { id: e.id || e.name + ' ' + e.value, inside: !!e.closest('#filters'), seen: b.top >= 0 && b.bottom <= innerHeight + 1 && !(b.top < bar.bottom - 2 && b.left < bar.right && b.right > bar.left) }; });
        if (!s.inside) break;
        expect(s.seen, `${s.id} has the focus and is not seen`);
        await page.keyboard.press('Tab'); await rest(page);
      }
    });
    await v.close();
  }
  const v = await open(browser, 'folded-', 390, 664), { page } = v;
  await v.step('on a phone the open panel, the count and the bar with saved listings share the window', async () => {
    await page.locator('[data-compare]').first().tap();
    expect(await page.locator('#tray').isVisible(), 'the bar does not show');
    await page.locator('#filters-toggle').tap(); await rest(page);
    const at = () => page.evaluate(() => { const b = ['#tally', '#tray', '.menu summary'].map((s) => document.querySelector(s).getBoundingClientRect()), meet = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top; return { meet: meet(b[0], b[1]) || meet(b[0], b[2]) || meet(b[1], b[2]), tally: b[0].top >= 0 && b[0].bottom <= innerHeight, tray: b[1].top >= 0 && b[1].bottom <= innerHeight }; });
    const end = await page.evaluate(() => scrollY + document.querySelector('.side').getBoundingClientRect().bottom - innerHeight);
    for (const y of [end - 200, end - 40, end, end + 30, end + 60, end + 100, end + 160, end + 500]) {
      await jump(page, y); await soon(page);
      const s = await at();
      expect(!s.meet && (s.tally || s.tray || y > end) && (y < end + 160 || s.tray), `${Math.round(y - end)} px after the end of the panel: ${JSON.stringify(s)}`);
    }
    await jump(page, end - 200); await page.locator('#filters-toggle').evaluate((e) => e.focus()); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab');
    await v.axe('panel');
  });
  await v.close();
}

const table = () => {
  const box = document.querySelector('#compare-box'), t = box.querySelector('table'), broken = [], range = document.createRange();
  const walk = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) for (const m of n.data.matchAll(/[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Arabic}\p{M}\p{Nd}]+/gu)) {
    range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
    const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
    if (tops.size > 1) broken.push(m[0]);
  }
  const rows = [...t.tBodies].map((b) => { const th = b.querySelector('th'); return { label: th.textContent, scope: th.scope, values: [...b.querySelectorAll('td')].map((c) => c.textContent.trim()), line: getComputedStyle(b.rows[b.rows.length - 1].cells[b.rows[b.rows.length - 1].cells.length - 1]).borderBottomStyle }; });
  return { broken, rows, heads: [...t.querySelectorAll('thead th')].map((e) => e.scope), over: box.scrollWidth - box.clientWidth, wide: t.scrollWidth - t.parentNode.clientWidth };
};

async function compare(browser) {
  for (const [lang, width, height, n] of [['', 1440, 900, 3], ['', 390, 664, 3], ['', 320, 640, 2], ['ru/', 1024, 800, 3], ['ru/', 390, 844, 2], ['ar/', 390, 664, 2], ['zh/', 390, 664, 3]]) {
    const v = await open(browser, `compare-${lang.slice(0, 2)}${n}-`, width, height, lang), { page } = v;
    await v.step('whole words, lines, the same words as the cards, and Close in reach', async () => {
      const cards = await page.evaluate((n) => {
        const kinds = new Map();
        for (const c of document.querySelectorAll('#cards .opp')) { const k = c.querySelector('.badge:not([data-status-badge])').textContent; if (!kinds.has(k)) kinds.set(k, c); }
        return [...kinds.values()].slice(0, n).map((c) => { c.querySelector('[data-compare]').click(); return { kind: c.querySelector('.badge:not([data-status-badge])').textContent, status: c.querySelector('[data-status-badge]').textContent, facts: [...c.querySelectorAll('.facts-row > span')].map((s) => s.textContent.slice(s.firstElementChild.textContent.length).trim()) }; });
      }, n);
      if (await page.locator('#tray-open').isVisible()) await page.locator('#tray-open').click();
      await page.locator('#show-compare').click();
      const s = await page.evaluate(table);
      expect(!s.broken.length, 'broken in the middle: ' + s.broken.slice(0, 5));
      expect(s.over <= 0 && s.wide <= 1, `too wide by ${s.over} and ${s.wide} px`);
      expect(s.rows.length === 8 && s.rows.every((r) => r.label && r.scope === (width > 640 ? 'row' : 'rowgroup') && r.line === 'solid' && r.values.length === n && r.values.every(Boolean)) && s.heads.length === n && s.heads.every((x) => x === 'col'), JSON.stringify(s.rows).slice(0, 700));
      const [who, age, where, cost, deadline] = [0, 1, 2, 3, 4].map((i) => cards.map((c) => c.facts[i]));
      const told = [cards.map((c) => c.kind), cards.map((c) => c.status), deadline, who, age, where, cost];
      told.forEach((values, i) => expect(JSON.stringify(values) === JSON.stringify(s.rows[i].values), `${s.rows[i].label}: ${s.rows[i].values} and not ${values}`));
      if (lang) expect(!s.rows[7].values.some((x) => /^[A-Za-z ]+$/.test(x)), 'funding is in English: ' + s.rows[7].values);
      await v.shot('compare');
      await page.evaluate(() => { document.querySelector('#compare-box').scrollTop = 9999; });
      expect(!(await inside(page, ['#compare-close'])).length, 'Close leaves the window');
      await v.axe('compare');
      await page.locator('#compare-close').click();
      expect(!(await page.locator('#compare-box').isVisible()), 'it does not close');
    });
    await v.close();
  }
}

const parts = { panel, compare };
run(async (browser) => { await Promise.all(cfg.parts.map((name) => parts[name](browser))); });
