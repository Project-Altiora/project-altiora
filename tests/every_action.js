const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const OFFLINE = 'The connection failed. Nothing was saved.', ODD = 'The site sent an answer this page could not read.';
const wait = (page, ms) => page.waitForTimeout(ms);

const PREPARE = {
  'Change role': (page) => page.selectOption('#account-role', 'editor'),
  'Read the file': (page) => page.setInputFiles('#i-file', { name: 'synthetic.csv', mimeType: 'text/csv', buffer: Buffer.from(cfg.sheet) }),
};

async function fresh(page) {
  return page.evaluate(() => {
    const seen = [...document.querySelectorAll('main button, dialog button')].filter((b) => b.offsetParent && !b.disabled && !b.hasAttribute('data-seen'));
    const n = (window.sweeps = (window.sweeps || 0) + 1);
    return seen.map((b, i) => {
      b.setAttribute('data-seen', n + '-' + i);
      const near = b.closest('section[id], form[id], div[id]');
      return { at: n + '-' + i, key: (near ? near.id : '') + ' / ' + (b.getAttribute('aria-label') || b.textContent.trim()), text: b.textContent.trim() };
    });
  });
}

async function open(browser, start) {
  const v = await visit(browser, { width: 1440, session: cfg.session, allowed: [[502, '/api/']] }), { page } = v;
  const net = { armed: false, mode: 'cut', hits: [], busy: true, pressed: null };
  page.on('dialog', (d) => d.accept());
  let flying = 0;
  const api = (r) => r.url().includes('/api/');
  page.on('request', (r) => { if (api(r)) flying++; });
  for (const end of ['requestfinished', 'requestfailed']) page.on(end, (r) => { if (api(r)) flying--; });
  net.calm = async (long) => { for (let i = 0, still = 0; i < 300 && still < (long ? 15 : 4); i++) { await wait(page, 40); still = flying ? 0 : still + 1; } };
  const gone = () => null;
  await page.route('**/api/**', async (r) => {
    if (!net.armed || r.request().method() !== 'POST' || r.request().url().endsWith('/members/username')) return r.continue().catch(gone);
    net.hits.push(new URL(r.request().url()).pathname);
    await wait(page, 120).catch(gone);
    net.busy = await page.evaluate((at) => { const b = document.querySelector(`[data-seen="${at}"]`); return !b || b.disabled; }, net.pressed).catch(gone);
    return (net.mode === 'cut' ? r.abort() : r.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' })).catch(gone);
  });
  await page.goto(cfg.base + start.url);
  await page.waitForSelector(start.ready);
  await net.calm(start.slow);
  if (start.before) await start.before(page);
  return { v, page, net };
}

async function press(s, b, twice) {
  const { page, net } = s;
  if (PREPARE[b.text]) await PREPARE[b.text](page);
  net.hits = []; net.busy = true; net.pressed = b.at; net.armed = true;
  await page.evaluate(([at, again]) => {
    const e = document.querySelector(`[data-seen="${at}"]`), f = e.form;
    if (f && e.type === 'submit') { const t = [...f.querySelectorAll('input[type=text], textarea')].find((x) => !x.readOnly && !x.disabled && x.offsetParent); if (t) { t.value += ' x'; t.dispatchEvent(new Event('input', { bubbles: true })); } }
    const box = e.closest('[data-confirm]'), why = box && box.querySelector('input'); if (why) why.value = 'Synthetic reason';
    const panel = e.closest('[data-confirm], form, .listing-row');
    if (panel) for (const c of panel.querySelectorAll('input[type=checkbox]:not(:checked)')) if (c.offsetParent && !c.disabled) c.click();
    e.click(); if (again) e.click();
  }, [b.at, twice]);
  await net.calm();
}
const says = (page, text) => page.evaluate((t) => [...document.querySelectorAll('main, dialog')].some((x) => x.innerText.includes(t)), text);

const steps = (list) => list.map((x, i) => ({ key: x.key, n: list.slice(0, i).filter((y) => y.key === x.key).length }));

async function find(page, want, list) {
  for (let i = 0; i < 600; i++) {
    const hit = list.filter((x) => x.key === want.key)[want.n];
    if (hit) return hit;
    await wait(page, 50);
    list.push(...await fresh(page));
  }
  const seen = await page.evaluate((id) => [location.pathname, ((id && document.getElementById(id)) || document.querySelector('main')).innerText.replace(/\s+/g, ' ').slice(0, 400), [...document.querySelectorAll('main .notice, main [role=status]')].map((x) => x.innerText.trim()).filter(Boolean).join(' | ').slice(0, 400)], want.key.split(' / ')[0]);
  throw new Error('lost the way to ' + want.key + ', number ' + (want.n + 1) + '. The page says: ' + JSON.stringify(seen));
}

async function explore(browser, start, route, names, jobs) {
  const s = await open(browser, Object.assign({ slow: !route.length }, start));
  let list = await fresh(s.page), b = null;
  for (let n = 0; n < route.length; n++) {
    b = await find(s.page, route[n], list);
    await press(s, b);
    if (n < route.length - 1) list = await fresh(s.page);
  }
  const what = start.name + ': ' + names.join(' > ');
  if (!route.length) steps(list).forEach((x) => { if (!start.only || x.key.startsWith(start.only)) jobs.push({ route: [x], names: [x.key] }); });
  else if (s.net.hits.length) {
    const wrong = (why) => out.problems.push(what + ' ' + why);
    if (s.net.hits.length !== 1) wrong('was sent ' + s.net.hits.length + ' times');
    if (!s.net.busy) wrong('can be pressed again while it runs');
    if (!(await says(s.page, OFFLINE))) wrong('says nothing when the connection fails');
    if (await s.page.evaluate((at) => { const e = document.querySelector(`[data-seen="${at}"]`); return !e || e.disabled; }, b.at)) wrong('cannot be pressed again after it failed');
    else {
      s.net.mode = 'odd'; await press(s, b, true);
      if (s.net.hits.length !== 1) wrong('was sent ' + s.net.hits.length + ' times by a double press');
      if (!(await says(s.page, ODD))) wrong('says nothing when the reply cannot be read');
    }
    out.data.sent.push(what + ' -> ' + s.net.hits[0]);
  } else {
    const more = await fresh(s.page), inside = names[names.length - 1];
    if (!more.length) out.data.quiet.push(what);
    else if (route.length < 4) steps(more).forEach((x, i) => jobs.push({ route: route.concat(x), names: names.concat(more[i].text) }));
    else out.problems.push(what + ' goes too deep: ' + inside);
  }
  await s.v.close();
}

run(async (browser) => {
  out.data = { sent: [], quiet: [] };
  const v = await visit(browser, { width: 1440, session: cfg.session });
  await v.page.goto(cfg.base + '/account/admin/'); await v.page.waitForSelector('#roster tbody tr'); await v.axe('sweep'); await v.close();
  for (const start of cfg.starts) {
    if (start.file) start.before = async (page) => { await PREPARE['Read the file'](page); await page.click('#input-form button[type=submit]'); await page.waitForSelector('#input-preview h3'); };
    const jobs = [{ route: [], names: [] }], done = new Set();
    const work = async () => {
      while (jobs.length || work.busy) {
        const job = jobs.shift();
        if (!job) { await new Promise((r) => setTimeout(r, 50)); continue; }
        const key = job.names.join(' > ');
        if (done.has(key) && job.route.length) continue;
        done.add(key); work.busy = (work.busy || 0) + 1;
        try { await explore(browser, start, job.route, job.names, jobs); }
        catch (e) { out.problems.push(start.name + ': ' + key + ': ' + String(e).slice(0, 1200)); }
        work.busy--;
      }
    };
    await Promise.all([work(), work(), work(), work()]);
  }
  expect(out.data.sent.length > 0, 'nothing was pressed');
});
