const http = require('http');
const { chromium } = require('playwright');
const { cfg, out, expect, visit, run } = require('./browser_kit');

const FILM = 1500;

const watch = () => {
  window.seen = {};
  addEventListener('pagereveal', (e) => {
    const main = document.getElementById('main'), many = () => (main ? main.getElementsByTagName('*').length : 0), first = many();
    window.seen = { kept: seen.kept, shown: performance.now(), moves: !!e.viewTransition, whole: () => first > 0 && many() <= first };
    if (!e.viewTransition) return;
    e.viewTransition.ready.then(() => Object.assign(seen, { began: performance.now(), kind: document.documentElement.dataset.passage }), () => {});
    e.viewTransition.finished.then(() => (seen.ended = performance.now()), () => {});
  });
  addEventListener('pageshow', (e) => (seen.kept = e.persisted));
  new MutationObserver(() => {
    const b = document.querySelector('.gauge b');
    if (b) (seen.said = seen.said || []).push(b.textContent);
  }).observe(document, { subtree: true, childList: true, characterData: true });
};
const left = () => ({
  things: document.querySelectorAll('.bank,.gauge,.ajar,.passage-frame').length,
  named: [...document.querySelectorAll('[style]')].filter((e) => e.style.viewTransitionName).length,
  set: (document.documentElement.getAttribute('style') || '').trim(),
  stored: localStorage.length + sessionStorage.length + document.cookie.length,
});

function ways(v) {
  const { page } = v;
  const at = (path, gone = path) => page.waitForFunction(([p]) => location.pathname === p && window.seen && seen.shown && (!seen.moves || seen.ended), [path], { timeout: 6000 }).catch(() => { throw new Error('never arrived at ' + gone); });
  const seen = () => page.evaluate(() => ({ ...window.seen, whole: window.seen.whole() }));
  return {
    at, seen,
    async go(path) {
      await page.goto(cfg.base + path);
      await page.waitForLoadState('networkidle');
      await page.mouse.move(6 + Math.random() * 5, 300);
      await page.waitForTimeout(250);
    },
    async press(selector, n = 0) {
      const l = page.locator(selector).nth(n);
      await l.scrollIntoViewIfNeeded();
      const b = await l.boundingBox();
      await page.mouse.move(b.x + Math.min(b.width / 2, 120), b.y + b.height / 2);
      await page.waitForTimeout(260);
      await page.mouse.down();
      await page.mouse.up();
    },
    async clean(what, kind, limit = 620) {
      const s = await seen();
      if (kind) expect(s.kind === kind, `${what}: moved ${s.kind}, not ${kind}`);
      if (s.moves) expect(s.ended - s.began < limit, `${what}: took ${Math.round(s.ended - s.began)} ms`);
      await page.waitForFunction(() => !document.querySelector('.gauge'), null, { timeout: 3000 }).catch(() => { throw new Error(what + ': the altimeter stays'); });
      const l = await page.evaluate(left);
      expect(!l.things && !l.named && !l.set && !l.stored, `${what}: left behind ${JSON.stringify(l)}`);
    },
    back: () => page.evaluate(() => history.back()),
    forward: () => page.evaluate(() => history.forward()),
    header: async (route) => {
      if (v.width > 1020) return page.locator(`.nav a[href$="${route}"]`).first();
      await page.locator('.menu>summary').click();
      await page.waitForTimeout(500);
      return page.locator(`.menu-box a[href$="${route}"]`).first();
    },
  };
}

async function doors(v, lang, keeps) {
  const { page } = v, w = ways(v), at = `/${lang}programmes/`;
  for (const [name, selector, n, to] of [['a row', '.programme-link', 1, 'mental-health-wellbeing/'], ['an entry with its picture', '.programme h3 a', 0, 'global-health-literacy/'], ['the night page', '.programme-link', 3, 'youth-innovation-entrepreneurship/']]) await v.step(`${lang}${name} opens into its page and folds back`, async () => {
    await w.go(at);
    await w.press(selector, n);
    await w.at(at + to);
    await w.clean('opening ' + name, 'in');
    const was = await page.evaluate(() => navigation.entries()[navigation.currentEntry.index - 1].getState());
    expect(was.at === at && was.door === at + to, 'the list does not remember the door: ' + JSON.stringify(was));
    await w.back();
    await w.at(at);
    const s = await w.seen();
    expect(s.kept === keeps, 'the browser kept the page: ' + s.kept);
    await w.clean('folding back ' + name, 'out');
    await w.forward();
    await w.at(at + to);
    await w.clean('forward to ' + name, 'in');
  });
  await v.step(lang + 'a home card opens and folds back', async () => {
    await w.go('/' + lang);
    await page.evaluate(() => document.querySelector('[data-part=programmes]').scrollIntoView());
    await page.waitForTimeout(900);
    await w.press('.card', 1);
    await w.at(at + 'mental-health-wellbeing/');
    await w.clean('opening a home card', 'in');
    await w.back();
    await w.at('/' + lang);
    await w.clean('folding back a home card', 'out');
    expect(await page.evaluate(() => { const b = document.querySelectorAll('.card')[1].getBoundingClientRect(); return b.top > 0 && b.bottom < innerHeight; }), 'the card is not in view after going back');
  });
}

async function climbs(v, lang) {
  const { page } = v, w = ways(v);
  await v.step(lang + 'the pages rise and sink, and the numbers go', async () => {
    await w.go(`/${lang}programmes/`);
    await (await w.header('team/')).click();
    await w.at(`/${lang}team/`);
    await w.clean('rising', 'up');
    const said = (await w.seen()).said, both = await page.evaluate(() => [1800, 7200].map((n) => new Intl.NumberFormat(document.documentElement.lang, { style: 'unit', unit: 'meter' }).format(n)));
    expect(said[0] === both[0] && said[said.length - 1] === both[1], `the altimeter went from ${said[0]} to ${said[said.length - 1]}, not from ${both.join(' to ')}`);
    await w.back();
    await w.at(`/${lang}programmes/`);
    await w.clean('sinking', 'down');
    await (await w.header('start/')).click();
    await w.at(`/${lang}start/`);
    await w.clean('sinking to Start here', 'down');
  });
}

async function ground(v) {
  const { page } = v, w = ways(v), metres = (n) => page.evaluate((n) => new Intl.NumberFormat('en', { style: 'unit', unit: 'meter' }).format(n), n);
  const far = await page.evaluate(() => new Intl.NumberFormat('en', { style: 'unit', unit: 'kilometer' }).format(400));
  for (const [where, hash, from] of [['the letter', '', await metres(0)], ['the letter, after the film', '#opportunity', await metres(0)], ['the last stage of the film', '#opportunity', far]]) await v.step(`a climb from ${where} starts at ${from} and comes back to it`, async () => {
    await page.goto('about:blank');
    await w.go('/' + hash);
    await page.waitForTimeout(700);
    if (from !== far) {
      await page.evaluate(() => document.querySelector('[data-part=team]').scrollIntoView());
      await page.waitForFunction(() => (history.state || {}).below, null, { timeout: 4000 });
      await page.waitForTimeout(500);
    }
    await (await w.header('team/')).click();
    await w.at('/team/');
    await w.clean('leaving ' + where, from === far ? 'down' : 'up');
    let said = (await w.seen()).said;
    expect(said[0] === from && said[said.length - 1] === (await metres(7200)), `rose from ${said[0]} to ${said[said.length - 1]}`);
    await w.back();
    await w.at('/');
    await w.clean('coming back to ' + where, from === far ? 'up' : 'down', FILM);
    said = (await w.seen()).said;
    expect(said[0] === (await metres(7200)) && said[said.length - 1] === from, `came back from ${said[0]} to ${said[said.length - 1]}`);
  });
}

async function halfway(v) {
  const { page } = v, w = ways(v);
  const until = (path) => page.waitForFunction((p) => location.pathname === p && window.seen && seen.began && !seen.ended && performance.now() - seen.began > 70, path, { timeout: 6000, polling: 10 });
  await v.step('Back in the middle of opening, Forward in the middle of folding', async () => {
    await w.go('/programmes/');
    await w.press('.programme h3 a');
    await until('/programmes/global-health-literacy/');
    await w.back();
    await w.at('/programmes/');
    await w.clean('turning back halfway', 'out');
    await w.forward();
    await until('/programmes/global-health-literacy/');
    await w.back();
    await until('/programmes/');
    await w.forward();
    await w.at('/programmes/global-health-literacy/');
    await w.clean('turning round twice', 'in');
  });
  await v.step('Back in the middle of a climb', async () => {
    await w.go('/programmes/');
    await (await w.header('team/')).click();
    await until('/team/');
    await w.back();
    await w.at('/programmes/');
    await w.clean('sinking halfway', 'down');
  });
  await v.step('the wheel scrolls the new page while it is still arriving', async () => {
    await w.go('/programmes/');
    await w.press('.programme h3 a');
    await until('/programmes/global-health-literacy/');
    if (v.width > 700) {
      const first = page.evaluate(() => new Promise((done) => addEventListener('scroll', () => done(!seen.ended), { once: true })));
      await page.mouse.wheel(0, 300);
      expect(await first, 'the page moved only after it had arrived');
    }
    await w.at('/programmes/global-health-literacy/');
  });
  if (v.width > 1020) await v.step('a press in the header counts while a page is arriving', async () => {
    for (const [first, second] of [[() => w.press('.programme-link'), '/programmes/global-health-literacy/'], [async () => (await w.header('team/')).click(), '/team/']]) {
      await w.go('/programmes/');
      const b = await page.locator('.nav a[href$="start/"]').boundingBox();
      await first();
      await until(second);
      await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      await w.at('/start/');
      await w.clean('a press during ' + second);
    }
  });
}

async function plain(v, why) {
  const { page } = v, w = ways(v);
  await v.step(why + ': pages change at once', async () => {
    await w.go('/programmes/');
    await w.press('.programme-link');
    await w.at('/programmes/global-health-literacy/');
    const s = await w.seen();
    if (why === 'reduced motion') expect(!s.moves, 'the page still moves');
    await w.clean(why);
    await w.back();
    await w.at('/programmes/');
    await w.clean(why + ', back');
    await (await w.header('team/')).click();
    await w.at('/team/');
    await w.clean(why + ', another page');
    expect(!(await w.seen()).said, 'the altimeter shows');
  });
}

const pieces = (cut, late) => new Promise((ready) => {
  const server = http.createServer(async (ask, answer) => {
    try {
      const from = await fetch(cfg.base + ask.url), body = Buffer.from(await from.arrayBuffer()), type = from.headers.get('content-type') || '', at = body.indexOf(cut);
      answer.writeHead(from.status, { 'Content-Type': type, 'Cache-Control': from.headers.get('cache-control') || 'no-cache' });
      if (!type.includes('html') || at < 0) return answer.end(body);
      answer.write(body.subarray(0, at));
      setTimeout(() => answer.end(body.subarray(at)), late);
    } catch (e) {
      answer.destroy(e);
    }
  });
  server.listen(0, '127.0.0.1', () => ready({ base: 'http://127.0.0.1:' + server.address().port, close: () => (server.closeAllConnections(), server.close()) }));
});

async function inPieces(browser) {
  for (const [where, cut] of [['the head', '<body'], ['the skip link', '<header class="top bar"'], ['the header', '<main id="main"'], ['the first words of a page', '</h1>'], ['the list', '<footer']]) {
    const server = await pieces(cut, 420), v = await visit(browser, { width: 1440, name: 'pieces-' }), { page } = v, w = ways(v);
    await v.ctx.addInitScript(watch);
    await v.step(`a page that stops after ${where} is shown whole`, async () => {
      await page.goto(server.base + '/programmes/');
      await page.mouse.move(8, 300);
      await page.waitForTimeout(300);
      for (const [turn, path, kind] of [[() => w.press('.programme-link', 1), '/programmes/mental-health-wellbeing/', 'in'], [() => w.back(), '/programmes/', 'out'], [async () => (await w.header('team/')).click(), '/team/', 'up']]) {
        await turn();
        await w.at(path);
        const s = await w.seen();
        expect(s.whole, `${path} was shown before its content was there`);
        await w.clean(path, kind);
      }
    });
    if (cut === '<footer') await v.axe('team');
    await v.close();
    server.close();
  }
  for (const [where, cut] of [['the skip link', '<header class="top bar"'], ['the first words of a page', '</h1>']]) {
    const server = await pieces(cut, 2600), v = await visit(browser, { width: 1440, name: 'pieces-' }), { page } = v;
    await v.step(`a page that stays stuck after ${where} does not make anyone wait for its end`, async () => {
      await page.goto(server.base + '/programmes/');
      await page.mouse.move(8, 300);
      await page.waitForTimeout(300);
      const pressed = Date.now();
      await page.locator('.programme-link').nth(1).click({ noWaitAfter: true });
      await page.waitForURL('**/mental-health-wellbeing/', { waitUntil: 'commit' });
      const shown = await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(document.readyState))));
      expect(shown === 'loading', 'the page was shown only when all of it had come');
      if (cut === '</h1>') expect(Date.now() - pressed < 1700 && (await page.locator('h1').isVisible()), `the first words came after ${Date.now() - pressed} ms`);
      await page.waitForLoadState('load');
      await page.waitForTimeout(700);
      const l = await page.evaluate(left);
      expect(!l.things && !l.named && !l.set, 'left behind ' + JSON.stringify(l));
    });
    await v.close();
    server.close();
  }
}

async function places(browser, width) {
  const v = await visit(browser, { width, name: 'places-' }), { page } = v;
  await v.step('Back returns to the exact place', async () => {
    for (const path of ['/programmes/', '/about/', '/help/', '/team/']) for (const y of [0, 260]) {
      await page.goto(cfg.base + path);
      await page.waitForTimeout(350);
      await page.evaluate((to) => scrollTo(0, to), y);
      await page.waitForTimeout(200);
      const was = await page.evaluate(() => scrollY);
      await page.evaluate(() => (location.href = '/terms/'));
      await page.waitForURL('**/terms/');
      await page.waitForTimeout(300);
      await page.evaluate(() => history.back());
      await page.waitForURL('**' + path);
      await page.waitForTimeout(500);
      const now = await page.evaluate(() => scrollY);
      expect(now === was, `${path}: left at ${was}, back at ${now}`);
    }
  });
  await v.close();
}

run(async (browser) => {
  const full = await chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  const open = async (from, width, name, options = {}) => {
    const v = await visit(from, { width, name: name + '-', options });
    await v.ctx.addInitScript(watch);
    return v;
  };
  const wanted = (part) => !cfg.parts || cfg.parts.includes(part);
  for (const [from, width, name] of [[browser, 1440, 'fresh'], [full, 1440, 'kept'], [browser, 390, 'fresh'], [full, 390, 'kept']].filter(([, width, name]) => wanted(name + '-' + width))) {
    const v = await open(from, width, name, { height: width < 700 ? 844 : 900 });
    await doors(v, '', name === 'kept');
    await climbs(v, '');
    await ground(v);
    await halfway(v);
    await v.axe('programmes');
    await v.close();
  }
  if (wanted('pieces')) await inPieces(browser);
  if (wanted('others')) for (const width of [390, 1440]) {
    const v = await open(browser, width, 'ar');
    await doors(v, 'ar/', false);
    await climbs(v, 'ar/');
    await v.axe('start');
    await v.close();
    const calm = await open(browser, width, 'calm', { context: { reducedMotion: 'reduce' } });
    await plain(calm, 'reduced motion');
    await calm.close();
    const light = await open(browser, width, 'light', { context: { extraHTTPHeaders: { 'Save-Data': 'on' } } }), asked = [];
    light.page.on('request', (r) => r.resourceType() === 'image' && asked.push(r.url()));
    await plain(light, 'data saving');
    if (asked.some((u) => /bank|portrait|aerial/.test(u))) out.problems.push('data saving still fetches ' + asked.join());
    await light.close();
    await places(browser, width);
  }
  await full.close();
});
