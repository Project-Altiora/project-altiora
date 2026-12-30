const three = require('./three.js');
(async () => {
  const [engine, size, path = 'opportunities/'] = process.argv.slice(2), [width, height] = size.split('x').map(Number), touch = width < 900 && engine !== 'firefox', say = (n, ok, more = '') => console.log(ok ? 'good' : 'BAD ', n, more);
  const b = await three.open(engine), ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, ...(touch ? { isMobile: true, hasTouch: true } : {}) }), p = await ctx.newPage();
  p.on('pageerror', (e) => say('no script error', false, e.message));
  await p.goto((process.env.BASE || 'http://127.0.0.1:4806/') + path); await p.waitForTimeout(3200);
  const info = () => p.evaluate(() => { const v = innerHeight, r = document.querySelector('.chart').getBoundingClientRect(); return { named: [...document.querySelectorAll('.star.named')].map((s) => s.dataset.star), over: document.querySelector('.star.over')?.dataset.star || null, hit: document.querySelectorAll('.star.hit').length, dim: document.querySelectorAll('.star.dim').length, cards: [...document.querySelectorAll('#cards .opp')].filter((c) => !c.hidden).length, echo: document.getElementById('echo')?.hidden ? null : document.getElementById('echo').textContent, url: location.pathname + location.search, y: scrollY, top: r.top }; });
  const place = (n) => p.evaluate((n) => { const s = document.querySelectorAll('.star')[n], r = s.getBoundingClientRect(); return { x: r.x, y: r.y, id: s.dataset.star }; }, n);
  if (touch) await p.evaluate(() => scrollTo({ top: document.querySelector('.chart').getBoundingClientRect().top + scrollY - 40, behavior: 'instant' }));
  await p.waitForTimeout(400);
  const n = 4, at = await place(n);
  if (touch) {
    await p.touchscreen.tap(at.x + 6, at.y + 4); await p.waitForTimeout(300);
    let i = await info(); say('first tap names the star', i.over === at.id && i.named.includes(at.id) && i.url.endsWith('/opportunities/'), JSON.stringify([i.over, at.id, i.url]));
    await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/cmp/use-${engine}-tap.png` });
    await p.touchscreen.tap(at.x, at.y); await p.waitForTimeout(2500);
    say('second tap opens it', (await p.evaluate(() => location.pathname)).includes(at.id), await p.evaluate(() => location.pathname));
  } else {
    await p.mouse.move(at.x + 14, at.y + 9); await p.waitForTimeout(700);
    let i = await info(); say('hover near names the star', i.over === at.id && i.named.includes(at.id), JSON.stringify([i.over, at.id]));
    await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/cmp/use-${engine}-hover.png` });
    await p.mouse.click(at.x + 10, at.y + 8); await p.waitForTimeout(2500);
    say('click near opens it', (await p.evaluate(() => location.pathname)).includes(at.id), await p.evaluate(() => location.pathname));
  }
  await p.evaluate(() => setTimeout(() => history.back())); await p.waitForTimeout(2500);
  say('Back returns', (await p.evaluate(() => location.pathname)).endsWith('/opportunities/'), await p.evaluate(() => location.pathname));
  await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForTimeout(200);
  await p.fill('#q', 'science'); await p.waitForTimeout(1500);
  let i = await info(); say('search shows the same number of stars and cards', i.hit === i.cards && i.hit > 0, JSON.stringify([i.hit, i.cards, i.echo, i.url]));
  const thread = await p.evaluate(() => document.querySelectorAll('.thread i').length); say('one line per star', thread === i.hit, thread);
  await p.fill('#q', ''); await p.waitForTimeout(900);
  i = await info(); say('empty again', i.hit === 0 && i.dim === 0 && i.echo === null, JSON.stringify([i.hit, i.dim, i.echo]));
  await p.fill('#q', 'zzzz'); await p.waitForTimeout(900);
  i = await info(); say('nothing found', i.hit === 0 && i.cards === 0 && i.dim > 0, JSON.stringify([i.hit, i.cards, i.dim, i.echo]));
  await p.screenshot({ path: `/tmp/claude-0/s/060437587266/scratchpad/cmp/use-${engine}-none.png` });
  await p.fill('#q', 'essay'); await p.waitForTimeout(100); await p.press('#q', 'Enter'); await p.waitForTimeout(1500);
  i = await info(); const found = await p.evaluate(() => Math.round(document.getElementById('found').getBoundingClientRect().top)); say('Enter goes to the list', i.y > 0 && found >= 0 && found < innerHeightOr(height), JSON.stringify([i.y, found]));
  await b.close();
  function innerHeightOr(h) { return h / 2; }
})().catch((e) => { console.log('FAILED', e.message.slice(0, 300)); process.exit(1); });
