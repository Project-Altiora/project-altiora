const { chromium } = require('playwright');

const cfg = JSON.parse(process.argv[2]);
const out = { problems: [] };

function watch(page) {
  page.on('pageerror', e => out.problems.push('pageerror: ' + e));
  page.on('console', m => { if (m.type() === 'error') out.problems.push('console: ' + m.text()); });
}

const frame = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

async function centre(page, crop) {
  await frame(page);
  return crop.evaluate(el => { const d = el.querySelector('canvas').getContext('2d').getImageData(360, 360, 1, 1).data; return [d[0], d[1]]; });
}

async function digest(page, crop) {
  await frame(page);
  return crop.evaluate(el => {
    const d = el.querySelector('canvas').getContext('2d').getImageData(0, 0, 720, 720).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0;
    return h;
  });
}

async function moves(page, crop) {
  const r = {};
  await crop.focus();
  for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
    const a = await centre(page, crop);
    await page.keyboard.press(key);
    const b = await centre(page, crop);
    r[key] = [b[0] - a[0], b[1] - a[1]];
  }
  const box = await crop.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
  for (const [name, dx, dy] of [['mouseRight', 30, 0], ['mouseDown', 0, 30]]) {
    const a = await centre(page, crop);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 5 });
    await page.mouse.up();
    const b = await centre(page, crop);
    r[name] = [b[0] - a[0], b[1] - a[1]];
  }
  return r;
}

async function touch(cdp, type, points) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
}

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 1300 }, hasTouch: true });

  const form = await ctx.newPage();
  watch(form);
  await form.goto(cfg.base + cfg.link);
  await form.waitForSelector('#the-form:not([hidden])');
  await form.setInputFiles('#f-photo', cfg.wide);
  await form.waitForSelector('[data-edit]:not([hidden])');
  const mcrop = form.locator('[data-crop]');
  await mcrop.focus();
  for (let i = 0; i < 5; i++) await form.keyboard.press('+');
  out.member = await moves(form, mcrop);
  for (let i = 0; i < 40; i++) await form.keyboard.press('+');
  out.member.zoomMax = await form.inputValue('[data-zoom]');

  const page = await ctx.newPage();
  watch(page);
  await page.addInitScript(() => {
    const made = new Map(), make = URL.createObjectURL;
    URL.createObjectURL = function (b) { const u = make.call(URL, b); made.set(u, b); return u; };
    window.__blobOf = u => made.get(u);
  });
  page.on('dialog', d => d.dismiss());
  const cdp = await ctx.newCDPSession(page);
  await page.goto(cfg.base + '/admin/');
  await page.fill('#pw', cfg.admin);
  await page.locator('#login').getByRole('button', { name: 'Open', exact: true }).click();
  await page.waitForSelector('#waiting .box');
  const card = name => page.locator('#waiting .box', { hasText: name });
  const view = sid => page.evaluate(id => window.AltioraAvatar.all()['review-' + id].view(), sid);
  async function open(name) {
    const c = card(name);
    await c.locator('button', { hasText: /^Edit (picture|again)$/ }).click();
    await page.waitForFunction(n => {
      const box = [...document.querySelectorAll('#waiting .box')].find(b => b.textContent.includes(n));
      const use = box && [...box.querySelectorAll('button')].find(b => b.textContent === 'Use this picture');
      return use && !use.disabled && !box.querySelector('.picture-edit').hidden;
    }, name);
    return c;
  }
  async function shown(c) {
    return c.evaluate(async box => {
      const read = async im => { const b = new Uint8Array(await window.__blobOf(im.src).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
      const ims = box.querySelectorAll(':scope > div:not(.picture-edit) img');
      return { full: await read(ims[0]), small: await read(ims[1]) };
    });
  }
  async function decided(name) {
    await page.waitForFunction(n => {
      const box = [...document.querySelectorAll('#decided .box')].find(b => b.textContent.includes(n));
      return box && box.querySelector('img') && box.querySelector('img').src;
    }, name);
    return page.locator('#decided .box', { hasText: name }).evaluate(async box => {
      const im = box.querySelector('img'), note = box.querySelector('.pic-note'), copies = box.querySelector('.copies');
      const b = new Uint8Array(await window.__blobOf(im.src).arrayBuffer()); let s = ''; for (const x of b) s += String.fromCharCode(x);
      return { full: btoa(s), note: note && note.textContent, small: !copies.hidden, buttons: [...box.querySelectorAll('button')].map(x => x.textContent) };
    });
  }
  async function approve(c) {
    await c.locator('select').selectOption('new');
    await c.locator('button', { hasText: 'Approve and publish' }).click();
    await page.waitForFunction(() => /rebuilt|could not|Saved|Finish/.test(document.getElementById('msg').textContent), null, { timeout: 240000 });
    return page.textContent('#msg');
  }

  const a = await open('Synthetic Edited');
  const crop = a.locator('[data-crop]');
  out.admin = { focusOnOpen: await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-crop')) };
  const atOpen = await digest(page, crop);
  await crop.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('+');
  Object.assign(out.admin, await moves(page, crop));
  const box = await crop.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
  let before = await centre(page, crop);
  await touch(cdp, 'touchStart', [[x, y]]);
  for (let i = 1; i <= 5; i++) await touch(cdp, 'touchMove', [[x + 6 * i, y]]);
  await touch(cdp, 'touchEnd', []);
  let after = await centre(page, crop);
  out.admin.touchRight = [after[0] - before[0], after[1] - before[1]];
  const zooms = {};
  await crop.focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press('+');
  zooms.keys = (await view(cfg.ids.edited)).zoom;
  await page.keyboard.press('0');
  await page.mouse.move(x, y);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -100);
  await frame(page);
  zooms.wheel = (await view(cfg.ids.edited)).zoom;
  await page.keyboard.press('0');
  await a.locator('[data-zoom]').evaluate(el => { el.value = '4'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  zooms.slider = (await view(cfg.ids.edited)).zoom;
  zooms.sliderMax = await a.locator('[data-zoom]').getAttribute('max');
  await page.keyboard.press('0');
  await touch(cdp, 'touchStart', [[x - 20, y], [x + 20, y]]);
  for (let i = 1; i <= 8; i++) await touch(cdp, 'touchMove', [[x - 20 - 15 * i, y], [x + 20 + 15 * i, y]]);
  await touch(cdp, 'touchEnd', []);
  await frame(page);
  zooms.pinch = (await view(cfg.ids.edited)).zoom;
  zooms.api = (await page.evaluate(id => window.AltioraAvatar.all()['review-' + id].view({ zoom: 9, x: 0, y: 0 }), cfg.ids.edited)).zoom;
  out.admin.zooms = zooms;
  await a.locator('button', { hasText: 'Back to the sent picture' }).click();
  out.admin.resetView = await view(cfg.ids.edited);
  out.admin.resetSamePixels = (await digest(page, crop)) === atOpen;
  await crop.focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press('+');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await page.evaluate(() => {
    window.__draws = [];
    const orig = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (im, dx, dy, dw, dh) {
      if (arguments.length === 5 && im && im.naturalWidth) window.__draws.push({ canvas: this.canvas.width, source: im.naturalWidth, drawn: dw });
      return orig.apply(this, arguments);
    };
  });
  await a.locator('button', { hasText: 'Use this picture' }).click();
  await page.waitForFunction(n => {
    const box = [...document.querySelectorAll('#waiting .box')].find(b => b.textContent.includes(n));
    return box && box.querySelector('.pic-note.edited') && box.querySelector('.picture-edit').hidden;
  }, 'Synthetic Edited');
  out.admin.draws = await page.evaluate(() => window.__draws.filter(d => d.canvas === 512 || d.canvas === 128));
  out.admin.focusAfterUse = await page.evaluate(() => document.activeElement && document.activeElement.textContent);
  out.edited = { shown: await shown(a), note: await a.locator('.pic-note').textContent() };
  out.edited.message = await approve(a);
  out.edited.decided = await decided('Synthetic Edited');

  const b = await open('Synthetic Reset');
  const bcrop = b.locator('[data-crop]');
  await bcrop.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press('+');
  await page.keyboard.press('ArrowRight');
  await b.locator('button', { hasText: 'Use this picture' }).click();
  await page.waitForFunction(n => { const box = [...document.querySelectorAll('#waiting .box')].find(x => x.textContent.includes(n)); return box && box.querySelector('.pic-note.edited'); }, 'Synthetic Reset');
  out.reset = { afterEdit: await b.locator('.pic-note').textContent() };
  await open('Synthetic Reset');
  out.reset.reopenedView = await view(cfg.ids.reset);
  await b.locator('button', { hasText: 'Back to the sent picture' }).click();
  await b.locator('button', { hasText: 'Use this picture' }).click();
  await page.waitForFunction(n => { const box = [...document.querySelectorAll('#waiting .box')].find(x => x.textContent.includes(n)); return box && !box.querySelector('.pic-note.edited') && box.querySelector('.picture-edit').hidden; }, 'Synthetic Reset');
  out.reset.afterReset = await b.locator('.pic-note').textContent();
  out.reset.shown = await shown(b);
  out.reset.message = await approve(b);
  out.reset.decided = await decided('Synthetic Reset');

  const c = await open('Synthetic Open Editor');
  await c.locator('[data-crop]').focus();
  await page.keyboard.press('+');
  await c.locator('select').selectOption('new');
  await c.locator('button', { hasText: 'Approve and publish' }).click();
  out.open = { message: await page.textContent('#msg'), focus: await page.evaluate(() => document.activeElement && document.activeElement.textContent) };
  await c.locator('button', { hasText: 'Cancel' }).click();
  out.open.afterCancel = await c.locator('.pic-note').textContent();

  await browser.close();
}

main().then(() => { process.stdout.write(JSON.stringify(out)); }, e => { console.error(e); process.exit(1); });
