const { open } = require('./three.js');
const [engine = 'chromium', size = '1440x900', only = ''] = process.argv.slice(2), base = process.env.BASE || 'http://127.0.0.1:4820', [w, h] = size.split('x').map(Number), phone = w < 700, LANG = process.env.LANG_ || '';
const nav = (part) => `${phone ? '.menu-box' : '.nav'} > a[href*="${part}"]`;
let bad = 0, good = 0;
const ok = (name, yes, extra = '') => { if (yes) good++; else { bad++; console.log('  BAD', name, JSON.stringify(extra).slice(0, 400)); } };
(async () => {
  const b = await open(engine);
  const make = async (options = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, ...(phone && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {}), ...options }), p = await ctx.newPage();
    p.errors = [];
    p.on('pageerror', (e) => p.errors.push(e.stack.slice(0, 400)));
    p.on('console', (m) => { if (m.type() === 'error' && !/aus5/.test(m.text())) p.errors.push(m.text().slice(0, 300)); });
    return p;
  };
  const start = async (p, path) => {
    await p.goto(base + LANG + path);
    await p.mouse.move(w / 2, h * .7); await p.mouse.move(w / 2 + 9, h * .7 + 5);
    await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide, null, { timeout: 30000 });
    if (await p.evaluate(() => !!document.querySelector('.film .stage'))) await p.waitForFunction(() => document.querySelector('.drawn'), null, { timeout: 60000 });
    await p.evaluate(() => { document.__same = true; });
  };
  const still = (p) => p.waitForFunction(() => window.altioraPassage && !altioraPassage.goal && !altioraPassage.moving && altioraPassage.cloud.state === 'off' && altioraPassage.ways.every((w) => w.state === 'off'), null, { timeout: 40000 });
  const press = (p, s) => p.evaluate((s) => { const a = document.querySelector(s); a.focus({ preventScroll: true }); a.click(); }, s);
  const state = (p) => p.evaluate(() => ({ path: location.pathname + location.search + location.hash, same: !!document.__same, title: document.title, h1: (document.querySelector('h1') || {}).textContent, mains: document.querySelectorAll('main').length, foots: document.querySelectorAll('footer').length, heads: document.querySelectorAll('header').length, mark: [...document.querySelectorAll('header [aria-current="page"]')].map((a) => a.pathname), y: Math.round(scrollY), focus: document.activeElement.className + '|' + document.activeElement.textContent.slice(0, 60), base: document.querySelectorAll('base').length, titles: document.head.querySelectorAll('title').length, canon: document.querySelectorAll('link[rel=canonical]').length, sheets: [...document.querySelectorAll('link[rel=stylesheet],style')].filter((l) => l.media !== 'not all').map((l) => (l.href || 'home').split('/').pop().split('.')[0]).join(), glassy: document.querySelectorAll('.glassy').length, length: history.length }));
  const wait = (p, ms) => p.waitForTimeout(ms);
  const tests = {
    async links() {
      const p = await make(); await start(p, '/team/');
      await p.evaluate(() => scrollTo({ top: 260, behavior: 'instant' })); await wait(p, 400);
      const y = (await state(p)).y;
      await press(p, nav('programmes')); await still(p); let s = await state(p);
      ok('programmes', s.same && /programmes\/$/.test(s.path) && /What we do/.test(s.title + s.h1) || LANG, s); ok('one of each', s.mains === 1 && s.foots === 1 && s.heads === 1 && s.titles === 1 && s.canon === 1 && s.base === 0, s); ok('mark', s.mark.length >= 1 && s.mark.every((m) => /programmes/.test(m)), s.mark); ok('top', s.y === 0, s.y); ok('focus', /^sr-only/.test(s.focus), s.focus); ok('sheets', s.sheets === 'site,programmes', s.sheets);
      await press(p, 'main a[href*="global-health"]'); await still(p); s = await state(p);
      ok('programme', s.same && /global-health-literacy\/$/.test(s.path), s);
      await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('back', s.same && /programmes\/$/.test(s.path), s); ok('back focus', /Global Health/.test(s.focus) || LANG, s.focus);
      await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('back twice', s.same && /team\/$/.test(s.path), s); ok('back y', Math.abs(s.y - y) < 2, [s.y, y]);
      await p.evaluate(() => history.forward()); await wait(p, 60); await still(p); s = await state(p);
      ok('forward', s.same && /programmes\/$/.test(s.path), s);
      ok('no errors', !p.errors.length, p.errors); await p.context().close();
    },
    async change() {
      const p = await make(); await start(p, '/team/'); const n = (await state(p)).length;
      await press(p, nav('programmes')); await wait(p, 250); await press(p, nav('start')); await still(p); let s = await state(p);
      ok('second press wins', s.same && /start\/$/.test(s.path) && s.length === n + 1 && s.mains === 1, s);
      await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('back once is team', /team\/$/.test(s.path) && s.mains === 1, s);
      await press(p, nav('programmes')); await wait(p, 250); await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('back on the way in', s.same && /team\/$/.test(s.path) && s.mains === 1 && s.base === 0 && s.mark.every((m) => /team/.test(m)), s);
      await press(p, nav('programmes')); await p.waitForFunction(() => altioraPassage.cloud.state === 'out'); await press(p, nav('start')); await still(p); s = await state(p);
      ok('press on the way out', s.same && /start\/$/.test(s.path) && s.mains === 1, s);
      await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p); ok('then back', /programmes\/$/.test(s.path), s);
      await press(p, nav('start')); await p.waitForFunction(() => altioraPassage.cloud.state === 'out'); await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('back on the way out', /programmes\/$/.test(s.path) && s.mains === 1, s);
      for (const part of ['team', 'start', 'programmes', 'team', 'start', 'programmes', 'team']) { await press(p, nav(part)); await wait(p, 90); }
      await still(p); s = await state(p); ok('hammered', /team\/$/.test(s.path) && s.mains === 1 && s.foots === 1, s);
      ok('no errors', !p.errors.length, p.errors); await p.context().close();
    },
    async finder() {
      const p = await make(); await start(p, '/opportunities/');
      await p.evaluate(() => { const f = document.getElementById('filters'); f.age.value = '17'; document.getElementById('q').value = 'science'; f.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('q').dispatchEvent(new Event('input', { bubbles: true })); }); await wait(p, 500);
      let s = await state(p); ok('query', /q=science/.test(s.path), s.path);
      await press(p, nav('team')); await still(p); s = await state(p); ok('to team', s.same && /team\/$/.test(s.path), s);
      await p.evaluate(() => history.back()); await wait(p, 60); await still(p);
      const v = await p.evaluate(() => { const f = document.getElementById('filters'); return [f.age.value, document.getElementById('q').value, document.getElementById('count').textContent, location.search, T('Saved')]; });
      ok('age and words kept', v[0] === '17' && v[1] === 'science' && /science/.test(v[3]), v);
      await p.evaluate(() => { const f = document.getElementById('filters'); document.getElementById('q').value = ''; document.getElementById('q').dispatchEvent(new Event('input', { bubbles: true })); }); await wait(p, 500);
      ok('still works', !/q=/.test((await state(p)).path), (await state(p)).path);
      ok('no errors', !p.errors.length, p.errors); await p.context().close();
    },
    async home() {
      const p = await make(); await start(p, '/');
      await p.evaluate(() => altioraStage.go(2)); await p.waitForFunction(() => altioraStage.motion.x === 2, null, { timeout: 60000 }); await wait(p, 300);
      let s = await state(p); ok('stage address', s.path.endsWith('#knowledge'), s.path);
      await press(p, nav('team')); await still(p); s = await state(p); ok('team', s.same && /team\/$/.test(s.path) && s.sheets === 'site,team', s);
      const cls = await p.evaluate(() => [document.documentElement.className, document.documentElement.dataset.at || '']); ok('html is team', !/film|opened/.test(cls[0]) && !cls[1], cls);
      await p.keyboard.press('ArrowDown'); await p.evaluate(() => scrollTo({ top: 200, behavior: 'instant' })); await wait(p, 400);
      ok('film sleeps', await p.evaluate(() => altioraStage.away && altioraStage.motion.x === 2 && scrollY > 100), await p.evaluate(() => [altioraStage.away, altioraStage.motion.x, scrollY]));
      await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      const f = await p.evaluate(() => [altioraStage.motion.x, altioraStage.away, document.documentElement.className, document.documentElement.dataset.at, document.querySelectorAll('.here').length, document.querySelector('.place').textContent, scrollY]);
      ok('film back at its stage', s.path.endsWith('#knowledge') && f[0] === 2 && !f[1] && /film/.test(f[2]) && f[3] === 'knowledge' && f[6] === 0, [s.path, f]);
      await p.evaluate(() => altioraStage.lift()); await p.waitForFunction(() => altioraStage.motion.x === 4 && document.documentElement.classList.contains('lifted')); await p.evaluate(() => scrollTo({ top: 900, behavior: 'instant' })); await wait(p, 500);
      await press(p, 'main a[href*="global-health"]'); await still(p); s = await state(p); ok('card', s.same && /global-health/.test(s.path) && s.y === 0, s);
      await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('letter page again', Math.abs(s.y - 900) < 3 && await p.evaluate(() => altioraStage.motion.x === 4 && document.documentElement.classList.contains('opened')), [s, await p.evaluate(() => [altioraStage.motion.x, document.documentElement.className])]);
      await press(p, nav('start')); await still(p); await press(p, '.brand'); await still(p); s = await state(p);
      ok('logo to the top', /\/$/.test(s.path) && s.y === 0 && await p.evaluate(() => altioraStage.motion.x === 0 && !document.documentElement.classList.contains('opened')), [s, await p.evaluate(() => [altioraStage.motion.x, document.documentElement.className])]);
      ok('one stage', await p.evaluate(() => document.querySelectorAll('.stage').length) === 1);
      ok('no errors', !p.errors.length, p.errors); await p.context().close();
    },
    async sheets() {
      const p = await make(); await start(p, '/opportunities/');
      const A = 'cern-beamline-for-schools-2027', card = (id) => p.evaluate((id) => { const b = document.getElementById('o-' + id).getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), innerHeight]; }, id);
      const show = (id) => p.evaluate((id) => document.getElementById('o-' + id).scrollIntoView({ block: 'center', behavior: 'instant' }), id);
      await show(A); await wait(p, 400); const y = (await state(p)).y, n = (await state(p)).length;
      await press(p, '#t-' + A); await wait(p, 60); let way = await p.evaluate(() => altioraPassage.ways[1].state); ok('the sheet opens', way === 'in' || way === 'over', way);
      await still(p); let s = await state(p);
      ok('listing', s.same && s.path.endsWith('/opportunities/' + A + '/') && s.y === 0 && s.mains === 1 && s.length === n + 1, s); ok('focus on the page', /^sr-only/.test(s.focus), s.focus);
      const order = () => p.evaluate(() => document.querySelector('.pager span').textContent); const first = await order(); ok('its number', /2.*39/.test(first), first);
      await press(p, '.pager [data-step="next"]'); await still(p); s = await state(p); const B = s.path.split('/').slice(-2)[0];
      ok('next', s.same && B !== A && s.length === n + 1 && s.mains === 1, s); ok('number after next', /3.*39/.test(await order()), await order());
      ok('focus stays on next', await p.evaluate(() => document.activeElement.dataset.step === 'next'), s.focus);
      await press(p, '.onward'); await still(p); s = await state(p); const C = s.path.split('/').slice(-2)[0]; ok('next at the foot', /4.*39/.test(await order()) && s.length === n + 1, [C, await order()]);
      await press(p, '.pager [data-step="prev"]'); await still(p); s = await state(p); ok('previous', s.path.includes(B), s.path);
      await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p); let at = await card(B);
      ok('back folds into the last one', /opportunities\/$/.test(s.path) && s.mains === 1 && at[1] > 100 && at[0] < at[2] - 100, [s.path, at]);
      ok('focus on its title', await p.evaluate((id) => document.activeElement.id === 't-' + id || document.activeElement.id === 'd-' + id, B), s.focus);
      await show(A); await wait(p, 350); const y2 = (await state(p)).y;
      await press(p, '#d-' + A); await still(p); await p.keyboard.press('Escape'); await wait(p, 60); await still(p); s = await state(p);
      ok('Escape folds it', /opportunities\/$/.test(s.path) && Math.abs(s.y - y2) < 2, [s.path, s.y, y2]);
      await press(p, '#t-' + A); await wait(p, 200); await p.keyboard.press('Escape'); await wait(p, 60); await still(p); s = await state(p);
      ok('Escape halfway', /opportunities\/$/.test(s.path) && Math.abs(s.y - y2) < 2 && s.mains === 1 && s.base === 0, [s.path, s.y, y2, s.base]);
      await press(p, '#t-' + A); await wait(p, 200); await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('Back halfway', /opportunities\/$/.test(s.path) && Math.abs(s.y - y2) < 2, [s.path, s.y]);
      await press(p, '#t-' + A); await p.waitForFunction(() => altioraPassage.ways[1].state === 'out'); await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('Back as it settles', /opportunities\/$/.test(s.path) && Math.abs(s.y - y2) < 2, [s.path, s.y]);
      await press(p, '#t-' + A); await still(p); await press(p, '.pager [data-step="next"]'); await wait(p, 200); await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('Back while stepping', /opportunities\/$/.test(s.path) && s.mains === 1, s);
      await press(p, '#t-' + A); await still(p); for (let i = 0; i < 5; i++) { await p.evaluate(() => { const a = document.querySelector('.pager [data-step="next"][href]'); if (a) a.click(); }); await wait(p, 120); } await still(p); s = await state(p);
      ok('hammered next', s.mains === 1 && s.foots === 1 && s.path.includes('/opportunities/') && s.length === n + 1, s);
      await p.evaluate(() => { const c = [...document.querySelectorAll('.crumb a')].pop(); c.click(); }); await wait(p, 60); await still(p); s = await state(p);
      ok('the crumb goes back', /opportunities\/$/.test(s.path) && s.mains === 1, s.path);
      await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.fill('#q', 'science'); await wait(p, 900);
      const list = await p.evaluate(() => [...document.querySelectorAll('#cards .opp')].filter((c) => !c.hidden).map((c) => c.dataset.id));
      const y3 = await p.evaluate(() => { document.querySelector('.star.hit').scrollIntoView({ block: 'center', behavior: 'instant' }); return scrollY; }); await wait(p, 200);
      await press(p, '.star.hit'); await still(p); s = await state(p); ok('a star opens', list.some((id) => s.path.includes(id)), s.path); ok('counted in the filtered list', new RegExp(String(list.length)).test(await order()), [await order(), list.length]);
      await p.evaluate(() => history.back()); await wait(p, 60); await still(p); s = await state(p);
      ok('back keeps the search', /\?q=science$/.test(s.path) && await p.evaluate(() => document.getElementById('q').value) === 'science' && Math.abs(s.y - y3) < 2, [s.path, s.y, y3]);
      await p.evaluate(() => history.forward()); await wait(p, 60); await still(p); s = await state(p); ok('forward opens it again', list.some((id) => s.path.includes(id)), s.path);
      await press(p, nav('team')); await still(p); s = await state(p); ok('the menu leaves by the cloud', /team\/$/.test(s.path) && s.mains === 1, s.path);
      ok('no errors', !p.errors.length, p.errors); await p.context().close();
      const q = await make(); await start(q, '/opportunities/' + A + '/'); await q.keyboard.press('Escape'); await wait(q, 500); s = await state(q); ok('Escape does nothing on a page opened directly', s.path.includes(A), s.path); await q.context().close();
    },
    async doors() {
      const p = await make(); await start(p, '/programmes/');
      const ways = () => p.evaluate(() => [altioraPassage.ways[0].state, altioraPassage.cloud.state]);
      const rest = (p) => p.waitForFunction(() => !altioraPassage.goal && !altioraPassage.moving && altioraPassage.cloud.state === 'off' && altioraPassage.ways.every((w) => w.state === 'off'), null, { timeout: 40000 });
      const clean = async (name) => { const v = await p.evaluate(() => [...document.querySelectorAll('.prog-hero .art')].map((a) => getComputedStyle(a).visibility).concat(getComputedStyle(document.querySelector('.door')).visibility, document.querySelector('.door').className.replace(' cut', ''), document.querySelectorAll('header .cover a').length)); ok(name + ' clean', v.slice(-3).join() === 'hidden,cover door,0' && v.slice(0, -3).every((x) => x === 'visible'), v); };
      const row = '.programme-link[href*="global-health"]';
      await press(p, row); await wait(p, 150); let w = await ways(); ok('row opens by the door', w[0] === 'in' && w[1] === 'off', w); await rest(p); let s = await state(p); ok('there', s.same && /global-health/.test(s.path) && s.y === 0, s); await clean('there');
      await p.evaluate(() => scrollTo({ top: 700, behavior: 'instant' })); await wait(p, 400);
      await p.evaluate(() => history.back()); await wait(p, 80); w = await ways(); ok('back by the door', w[0] === 'in' && w[1] === 'off', w); await rest(p); s = await state(p); ok('folded', /programmes\/$/.test(s.path) && /row-link/.test(s.focus), s); await clean('folded');
      await p.evaluate(() => history.forward()); await wait(p, 80); w = await ways(); ok('forward by the door', w[0] === 'in', w); await rest(p); s = await state(p); ok('forward', /global-health/.test(s.path) && Math.abs(s.y - 700) < 3, s); await clean('forward');
      await p.evaluate(() => history.back()); await wait(p, 60); await rest(p);
      await press(p, row); await wait(p, 200); await p.evaluate(() => history.back()); await wait(p, 60); await rest(p); s = await state(p); ok('back while it opens', /programmes\/$/.test(s.path) && s.mains === 1 && s.base === 0, s); await clean('undone');
      await press(p, row); await wait(p, 200); await press(p, nav('team')); await rest(p); s = await state(p); ok('another page while it opens', /team\/$/.test(s.path) && s.mains === 1, s); await clean('other');
      await p.evaluate(() => history.back()); await wait(p, 60); await rest(p); s = await state(p); ok('back from there', /programmes\/$/.test(s.path), s);
      await press(p, row); await p.waitForFunction(() => altioraPassage.ways[0].state === 'out'); await p.evaluate(() => history.back()); await wait(p, 40); await rest(p); s = await state(p); ok('back while it lands', /programmes\/$/.test(s.path) && s.mains === 1, s); await clean('landed back');
      await press(p, row); await rest(p); await p.evaluate(() => history.back()); await p.waitForFunction(() => altioraPassage.ways[0].state === 'out'); await press(p, '.programme-link[href*="youth"]'); await rest(p); s = await state(p); ok('another row while it folds', /youth/.test(s.path) && s.mains === 1, s); await clean('second row');
      await p.evaluate(() => document.querySelector('.rows .row-link[href*="mental"]').scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(p, 400); await press(p, '.rows .row-link[href*="mental"]'); await rest(p); s = await state(p); ok('row at the end of a page', /mental/.test(s.path) && s.y === 0, s); await clean('chain');
      await p.evaluate(() => history.back()); await wait(p, 60); await rest(p); s = await state(p); ok('back down the chain', /youth/.test(s.path) && s.y > 300, s); await clean('chain back');
      await p.evaluate(() => history.back()); await wait(p, 90); await p.evaluate(() => history.forward()); await wait(p, 60); await rest(p); s = await state(p); ok('back and forward at once', /youth/.test(s.path) && s.mains === 1, s); await clean('at once');
      await press(p, '.crumbs a[href$="programmes/"], .crumb a[href$="programmes/"]'); await wait(p, 100); w = await ways(); ok('crumb takes the cloud', w[1] === 'in', w); await rest(p);
      ok('no errors', !p.errors.length, p.errors); await p.context().close();
    },
    async arrive() {
      const p = await make(); await start(p, '/team/');
      await press(p, nav('#knowledge')); await still(p); const s = await state(p);
      const f = await p.evaluate(() => [window.altioraStage && altioraStage.motion.x, document.documentElement.className, document.documentElement.dataset.at, document.querySelector('.place').textContent]);
      ok('straight to knowledge', s.same && s.path.endsWith('#knowledge') && f[0] === 2 && /film/.test(f[1]) && !/night|dawn/.test(f[1]), [s, f]); ok('home sheet', s.sheets === 'home', s.sheets);
      await p.waitForFunction(() => document.querySelector('.drawn'), null, { timeout: 60000 });
      if (engine === 'webkit' && w < 700) await p.evaluate(() => altioraStage.go(3)); else { await p.mouse.move(300, 400); await p.mouse.wheel(0, 120); } await p.waitForFunction(() => altioraStage.motion.x === 3, null, { timeout: 60000 }).catch(() => ok('film scrolls', false));
      ok('no errors', !p.errors.length, p.errors); await p.context().close();
    },
    async plain() {
      const p = await make({ reducedMotion: 'reduce' }); await p.goto(base + LANG + '/team/'); await wait(p, 1500); await p.evaluate(() => { document.__same = true; });
      await press(p, nav('programmes')); await p.waitForURL(/programmes\/$/); await wait(p, 500); ok('reduced motion loads', !(await state(p)).same);
      ok('no errors', !p.errors.length, p.errors); await p.context().close();
    },
    async others() {
      const p = await make(); await start(p, '/team/');
      const seen = await p.evaluate(() => { const out = {}; addEventListener('click', (e) => { out[e.target.closest('a').getAttribute('href')] = e.defaultPrevented; e.preventDefault(); }); const make = (href, more = {}) => { const a = Object.assign(document.createElement('a'), { href, textContent: 'x', ...more }); document.querySelector('main').append(a); return a; }; for (const h of ['../ar/team/', '../account/', 'https://example.org/', '#main', '../forms/volunteer/', 'mailto:a@example.org']) make(h).click(); make('../start/', { target: '_blank' }).click(); make('../about/').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })); return out; });
      ok('left alone', Object.values(seen).every((v) => v === false), seen); await p.context().close();
    },
    async broken() {
      const p = await make(); await start(p, '/team/');
      let block = true; await p.route(/programmes\/$/, (r) => (block && r.request().resourceType() !== 'document' ? r.abort() : r.continue()));
      await press(p, nav('programmes')); await p.waitForFunction(() => !document.__same, null, { timeout: 20000 }).catch(() => {}); await wait(p, 800); let s = await state(p);
      ok('falls back to a load', !s.same && /programmes\/$/.test(s.path) && s.mains === 1, s); block = false; await p.context().close();
      const q = await make(); await start(q, '/team/'); await q.route(/programmes\/$/, async (r) => { await new Promise((d) => setTimeout(d, 2500)); r.continue(); });
      await press(q, nav('programmes')); await wait(q, 1500); ok('waits in cloud', await q.evaluate(() => altioraPassage.cloud.state) === 'over'); await still(q); s = await state(q); ok('slow page comes', s.same && /programmes\/$/.test(s.path), s); await q.context().close();
    },
    async reload() {
      const p = await make(); await start(p, '/team/'); await p.evaluate(() => scrollTo({ top: 200, behavior: 'instant' })); await wait(p, 400);
      await press(p, nav('programmes')); await still(p); await p.evaluate(() => scrollTo({ top: 300, behavior: 'instant' })); await wait(p, 500);
      await p.reload(); await wait(p, 300); let s = await state(p); ok('reload keeps the place', Math.abs(s.y - 300) < 3 && !s.same, s);
      await p.evaluate(() => history.back()); await p.waitForFunction(() => /team\/$/.test(location.pathname) && document.querySelector('header [aria-current="page"]').pathname.includes('team'), null, { timeout: 20000 }).catch(() => {}); await wait(p, 2500); s = await state(p);
      ok('early back after a reload', /team\/$/.test(s.path) && s.mark.every((m) => /team/.test(m)) && Math.abs(s.y - 200) < 3, s); await p.context().close();
    },
  };
  for (const [name, run] of Object.entries(tests)) if (!only || only.split(',').includes(name)) { const t = Date.now(); try { await run(); } catch (e) { ok(name + ' ran', false, e.message.slice(0, 300)); } console.log(name, Math.round((Date.now() - t) / 100) / 10 + 's'); }
  console.log(engine, size, good, 'good', bad, 'bad');
  await b.close();
})();
