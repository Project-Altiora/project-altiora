const fs = require('fs'), path = require('path');
const { cfg, out, expect, visit, run, settled } = require('./browser_kit.js');

const WIDE = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 }, TABLET = { width: 768, height: 1024 }, LYING = { width: 844, height: 390 };
const EDGE = () => {
  const P = WebGL2RenderingContext.prototype, real = P.copyTexSubImage2D;
  P.copyTexSubImage2D = function (...a) {
    if (window.edge) {
      const { at, dark } = window.edge, k = this.canvas.width / innerWidth, top = this.canvas.getBoundingClientRect().top, y = Math.round(this.canvas.height - (at - top) * k), [one, two] = dark ? [0, 1] : [1, 0];
      this.enable(this.SCISSOR_TEST);
      this.scissor(0, y, this.canvas.width, this.canvas.height - y);
      this.clearColor(one, one, one, 1);
      this.clear(this.COLOR_BUFFER_BIT);
      this.scissor(0, 0, this.canvas.width, y);
      this.clearColor(two, two, two, 1);
      this.clear(this.COLOR_BUFFER_BIT);
      this.disable(this.SCISSOR_TEST);
      this.clearColor(0, 0, 0, 0);
    }
    return real.apply(this, a);
  };
};

async function open(browser, address, size = WIDE, { context = {}, name = '', scripts = [], hand = true, allowed = [], before = null } = {}) {
  const small = size.width < 700, kit = await visit(browser, { width: size.width, name: name + (address.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'home') + '-', allowed: [[404, '/404'], ...allowed], options: { height: size.height, context: { userAgent: undefined, deviceScaleFactor: 1, hasTouch: small, isMobile: small, ...context } } });
  for (const s of scripts) await kit.page.addInitScript(s);
  if (before) await before(kit.page);
  await kit.page.goto(cfg.base + address, { waitUntil: before ? 'domcontentloaded' : 'load' });
  if (hand) await wake(kit.page);
  return Object.assign(kit, { size, low: size.width <= 1020 || size.height <= 500 });
}
async function wake(page) {
  await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
  await page.waitForFunction(() => window.altioraHeader && altioraHeader.glass.lens && altioraHeader.glass.shown === 1, null, { timeout: 60000 });
}
const frames = (page, n = 2) => page.evaluate((left) => new Promise((ok) => { const tick = () => (left-- > 0 ? requestAnimationFrame(tick) : ok()); tick(); }), n);
const style = (page, id, text) => page.evaluate(([i, t]) => { let e = document.getElementById(i); if (!e) { e = document.createElement('style'); e.id = i; document.head.append(e); } e.textContent = t; }, [id, text]);
const NO_INK = ':is(.bar,.dock) *{color:#0000!important;stroke:#0000!important;fill:#0000!important;text-decoration-color:#0000!important}.logo{background:none!important}.nav a::after,.sky{opacity:0!important}';
const shot = async (page, clip) => (await page.screenshot(clip ? { clip } : {})).toString('base64');
const read = (page, data, what, arg) => page.evaluate(async ([data, what, arg]) => {
  const image = new Image(), sheet = document.createElement('canvas');
  image.src = 'data:image/png;base64,' + data;
  await image.decode();
  [sheet.width, sheet.height] = [image.width, image.height];
  const pen = sheet.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  return new Function('pen', 'arg', what)(pen, arg);
}, [data, what, arg]);

const INKS = '.bar .name, .bar .byline, .nav a, .langs-bar summary > *, .dock .place, .dock .word';
const words = (page, list, all = false) => page.evaluate(([list, all]) => {
  const found = [];
  for (const e of document.querySelectorAll(list)) {
    const range = document.createRange(), css = getComputedStyle(e);
    range.selectNodeContents(e);
    const b = range.getBoundingClientRect(), cut = Math.max(0, ...(css.clipPath.match(/[\d.]+(?=px)/g) || []).map(Number));
    if (e.matches('.sr-only') || !e.checkVisibility() || !b.width || cut > b.width * .4 || css.visibility === 'hidden' || (!all && css.opacity < .5) || b.bottom < 0 || b.top > innerHeight) continue;
    if (e.closest('.menu-box, .langs-bar ul') && !e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))) continue;
    found.push({ name: e.textContent.trim().slice(0, 24) || 'sign', ink: css.color.match(/[\d.]+/g).slice(0, 3).map(Number), box: [b.x, b.y + b.height * .18, b.width, b.height * .64], need: e.matches('svg,.sign') || !e.textContent.trim() || parseFloat(css.fontSize) >= 24 ? 3 : 4.5 });
  }
  return found;
}, [list, all]);
const CONTRAST = `
  const light = (r, g, b) => [r, g, b].map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((s, v, k) => s + v * [.2126, .7152, .0722][k], 0);
  return arg.map(({ ink, box }) => { const from = light(...ink), d = pen.getImageData(...box.map((v, i) => Math.max(i > 1 ? 1 : 0, Math.round(v)))).data, seen = [];
    for (let k = 0; k < d.length; k += 4) { const to = light(d[k], d[k + 1], d[k + 2]); seen.push((Math.max(to, from) + .05) / (Math.min(to, from) + .05)); }
    return seen.sort((a, b) => a - b)[Math.floor(seen.length * .05)]; });`;
async function readable(page, list, where, hide = NO_INK) {
  for (let left = 3; ; left--) {
    const found = await words(page, list);
    expect(found.length, where + ': there are no words to look at');
    await style(page, 'ink', hide);
    await page.waitForTimeout(120);
    const seen = await read(page, await shot(page), CONTRAST, found);
    await style(page, 'ink', '');
    const weak = found.findIndex((w, i) => seen[i] < w.need);
    if (weak < 0) {
      out.data.weakest = [...(out.data.weakest || []), ...found.flatMap((w, i) => (w.need > 4 ? [[+seen[i].toFixed(2), where, w.name, 4 - left]] : []))].sort((a, b) => a[0] - b[0]).slice(0, 24);
      return Math.min(...seen.filter((_, i) => found[i].need > 4));
    }
    expect(left > 1, `${where}: "${found[weak].name}" has ${seen[weak].toFixed(2)} to 1`);
    await page.waitForTimeout(700);
  }
}

const calm = (page, sel, open) => page.waitForFunction(([sel, open]) => {
  const d = document.querySelector(sel), p = d.querySelector('.menu-box, ul'), glass = altioraHeader.glass;
  return open ? d.open && !d.classList.contains('going') && !p.style.clipPath && +getComputedStyle(p).opacity === 1 : !d.open && !glass.shapes.three;
}, [sel, open], { timeout: 20000 });
const look = (page, sel) => page.evaluate((sel) => {
  const d = document.querySelector(sel), p = d.querySelector('.menu-box, ul'), b = p.getBoundingClientRect(), at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2), glass = altioraHeader.glass, f = document.activeElement;
  return { open: d.open, going: d.classList.contains('going'), opacity: +getComputedStyle(p).opacity, inert: p.inert, reach: !!at && p.contains(at), box: [b.left, b.top, b.right, b.bottom], three: glass.shapes.three && [glass.shapes.three.w, glass.shapes.three.h], focus: d.contains(f) ? f.tagName : '' };
}, sel);
const full = (s) => s.open && !s.going && s.opacity === 1 && !s.inert && s.reach, gone = (s) => !s.open && !s.going && !s.three && !s.inert;

const CHECKS = {
  async bending(browser) {
    for (const [address, size] of [['/about/', WIDE], ['/about/', PHONE], ['/ar/about/', WIDE], ['/', WIDE], ['/', PHONE]]) {
      const kit = await open(browser, address, size, { scripts: [EDGE] }), { page, low } = kit, film = address === '/';
      await kit.step('the rim bends and splits the light, the middle does not', async () => {
        if (film) await page.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 60000 });
        await style(page, 'ink', NO_INK);
        const bar = await page.evaluate((low) => { const b = document.querySelector(low ? '.dock' : '.bar').getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }, low);
        const x = Math.round(bar.x + bar.w * (low ? .5 : address.startsWith('/ar/') ? .65 : .35));
        const across = async (deep, dark = true) => {
          await page.evaluate(([at, dark, film]) => {
            if (film) { window.edge = { at, dark }; for (const wait of [0, 100, 200]) setTimeout(() => { altioraStage.redraw(); altioraStage.wake(); }, wait); return; }
            let e = document.querySelector('.edge-behind');
            if (!e) { e = document.createElement('div'); e.className = 'edge-behind'; document.querySelector('main').append(e); }
            e.style.cssText = `position:absolute;left:0;top:0;width:100%;height:${innerHeight + 200}px;z-index:5;background:linear-gradient(${dark ? '#000' : '#fff'} ${at}px,${dark ? '#fff' : '#000'} ${at}px)`;
          }, [bar.y + deep, dark, film]);
          await page.waitForTimeout(700);
          return read(page, await shot(page, { x: x - 4, y: Math.floor(bar.y), width: 8, height: Math.ceil(bar.h) }), `
            const { width, height } = pen.canvas, d = pen.getImageData(0, 0, width, height).data;
            return [0, 1, 2].map((c) => {
              const v = Array.from({ length: height }, (_, y) => { let s = 0; for (let x = 0; x < width; x++) s += d[(y * width + x) * 4 + c]; return s / width; }), half = (Math.min(...v.slice(3, -3)) + Math.max(...v.slice(3, -3))) / 2, at = [];
              for (let y = 0; y < height - 6; y++) if ((v[y] < half) !== (v[y + 1] < half)) at.push(y + .5 + (half - v[y]) / (v[y + 1] - v[y]));
              return at;
            });`);
        };
        const [red, green, blue] = await across(12), say = JSON.stringify([red, green, blue].map((v) => v.map((n) => +n.toFixed(1))));
        expect([red, green, blue].every((v) => v.length === 2), 'the rim does not bend an edge that lies 12 px inside it: ' + say);
        expect(green[0] > 1.5 && green[0] < 5, 'the rim shows an edge 12 px further in at ' + say);
        expect(green[0] - red[0] > .5 && blue[0] - green[0] > .5, 'the rim does not split the light into red, green and blue: ' + say);
        expect(Math.abs(green[1] - 12) < 1.6, 'behind the rim an edge does not stay where it is: ' + say);
        const middle = bar.h / 2, both = [await across(middle), await across(middle, false)].map((v) => v.map((c) => c[c.length - 1])), [r, g, b] = [0, 1, 2].map((c) => (both[0][c] + both[1][c]) / 2);
        expect(Math.abs(g - middle) < 2.5, `the middle moves what lies behind it from ${middle} to ${g.toFixed(1)}`);
        expect(Math.max(r, g, b) - Math.min(r, g, b) < 1.6, 'the middle splits the light: ' + JSON.stringify(both));
        out.data['bending ' + size.width + address] = say + ' and ' + [r, g, b].map((v) => v.toFixed(1)) + ' for ' + middle;
      });
      await kit.close();
    }
  },

  async painter(browser) {
    for (const size of [WIDE, PHONE]) {
      const jobs = [...cfg.painted], one = async () => {
        for (let address; (address = jobs.shift());) {
          const kit = await open(browser, address, size, { hand: false, name: 'paint-' }), { page } = kit, HIGH = 256;
          await kit.step('the glass paints what the page shows', async () => {
            await style(page, 'still', '.bar,.dock,.tray{visibility:hidden!important}*,*::before,*::after{animation:none!important;transition:none!important}.finder>div{position:static!important}');
            await settled(page);
            await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, '../src/header/echo.js'), 'utf8') + ';window.painter = createEcho({ tile: 256 });' });
            const total = await page.evaluate(() => document.documentElement.scrollHeight), seen = [];
            for (let y = 0; y < total; y += size.height) { await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(60); }
            const last = Math.floor((total - size.height) / HIGH), steps = [...new Set([0, 1, 2, .25, .5, .75, 1].map((v) => (v === 0 || v >= 1 ? Math.min(last, v) : Math.round(v * last))).concat(last))];
            for (const i of steps) {
              await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), i * HIGH);
              await page.waitForTimeout(80);
              const paint = () => page.evaluate(([i, w]) => { painter.forget(); painter.paint(i, 0, w, 1); return painter.canvas.toDataURL('image/png').split(',')[1]; }, [i, size.width]);
              await paint();
              await page.waitForTimeout(80);
              const picture = await paint(), real = await shot(page, { x: 0, y: 0, width: size.width, height: HIGH });
              const [mean, far] = await read(page, real, `
                return (async () => {
                  const image = new Image();
                  image.src = 'data:image/png;base64,' + arg;
                  await image.decode();
                  const K = 4, small = (from) => {
                    const c = document.createElement('canvas'), o = c.getContext('2d');
                    [c.width, c.height] = [pen.canvas.width / K | 0, pen.canvas.height / K | 0];
                    o.imageSmoothingQuality = 'high';
                    o.drawImage(from, 0, 0, c.width * K, c.height * K, 0, 0, c.width, c.height);
                    return o.getImageData(0, 0, c.width, c.height).data;
                  }, a = small(pen.canvas), b = small(image);
                  let sum = 0, far = 0;
                  for (let k = 0; k < a.length; k += 4) { const by = Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2]); sum += by / 3; if (by > 150) far++; }
                  return [sum / (a.length / 4), far / (a.length / 4)];
                })();`, picture);
              seen.push([i, mean, far]);
            }
            const [i, mean, far] = seen.sort((a, b) => b[1] - a[1])[0];
            out.data['paint ' + size.width + address] = +mean.toFixed(2);
            expect(mean < 6 && far < .05, `strip ${i} is ${mean.toFixed(1)} of 255 away from the page, ${(far * 100).toFixed(1)} % of it far off`);
          });
          await kit.close();
        }
      };
      await Promise.all([one(), one(), one()]);
    }
  },

  async follows(browser) {
    for (const size of [WIDE, PHONE]) {
      const kit = await open(browser, '/about/', size, { name: 'follows-' }), { page, low } = kit;
      await kit.step('the glass follows what moves behind it', async () => {
        await style(page, 'ink', NO_INK);
        const bar = await page.evaluate((low) => {
          const b = document.querySelector(low ? '.dock' : '.bar').getBoundingClientRect(), sheet = document.createElement('div'), block = document.createElement('i');
          sheet.style.cssText = `position:absolute;left:0;top:${scrollY + b.top - 60}px;width:${innerWidth}px;height:${b.height + 120}px;background:#fff`;
          block.style.cssText = 'position:absolute;left:0;top:0;width:90px;height:100%;background:#000';
          sheet.append(block);
          document.querySelector('main').append(sheet);
          window.mover = block.animate([{ transform: 'none' }, { transform: `translateX(${innerWidth - 90}px)` }], { duration: 4000, fill: 'both' });
          mover.playbackRate = .002;
          return { x: b.x, y: b.y, width: b.width, height: b.height };
        }, low);
        for (const at of [.3, .5, .7]) {
          await page.evaluate((v) => { mover.currentTime = v * 4000; }, at);
          await page.waitForTimeout(600);
          const seen = await read(page, await shot(page, { ...bar, y: bar.y + bar.height / 2 - 2, height: 4 }), `
            const { width } = pen.canvas, d = pen.getImageData(0, 1, width, 1).data, v = Array.from({ length: width }, (_, x) => 765 - d[x * 4] - d[x * 4 + 1] - d[x * 4 + 2]).map((n, x) => (x < 30 || x > width - 30 ? 0 : n)), low = Math.min(...v.slice(30, -30)), all = v.map((n) => Math.max(0, n - low - 120)), sum = all.reduce((s, n) => s + n, 0);
            return sum ? all.reduce((s, n, x) => s + n * x, 0) / sum : -1;`), real = 45 + at * (size.width - 90) - bar.x;
          expect(Math.abs(seen - real) < 8, `a block that moves behind the bar stands at ${real.toFixed(0)} and is seen at ${seen.toFixed(0)}`);
        }
      });
      await kit.close();
    }
  },

  async inside(browser) {
    for (const address of ['/about/', '/opportunities/', '/ar/start/']) for (const width of [1021, 1060, 1120, 1180, 1280]) {
      const kit = await open(browser, address, { width, height: 760 }, { name: 'inside-' }), { page } = kit;
      await kit.step('the glass stays inside the window', async () => {
        for (const y of [0, 400]) {
          await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
          await page.waitForTimeout(400);
          const [over, ...sides] = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('canvas.lens')].map((c) => { const b = c.getBoundingClientRect(); return [b.left, b.right]; })]);
          expect(over <= 0, `the page can be pushed ${over} px sideways`);
          expect(sides.length === 1 && sides.every(([a, b]) => a >= -.5 && b <= width + .5), 'the glass reaches out of the window: ' + JSON.stringify(sides));
        }
      });
      await kit.close();
    }
  },

  async sound(browser) {
    for (const size of [WIDE, PHONE]) {
      const kit = await open(browser, '/about/', size, { name: 'sound-' });
      await kit.axe('glass');
      await kit.close();
    }
  },

  async readable(browser) {
    let worst = 99;
    const jobs = cfg.pages.flatMap((address) => [WIDE, PHONE].map((size) => [address, size]));
    const one = async () => {
      for (let job; (job = jobs.shift());) {
        const [address, size] = job, kit = await open(browser, address, size, { name: 'words-', allowed: [[503, '/api/']] }), { page } = kit;
        await kit.step('the words in the bar', async () => {
          const film = await page.evaluate(() => document.documentElement.classList.contains('film'));
          if (film) await page.waitForFunction(() => altioraStage.ready, null, { timeout: 60000 });
          const far = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), spots = [...new Set([0, .08, .17, .3, .45, .6, .75, .88, 1].map((v) => Math.round(v * far)))];
          for (const y of film ? [0, 1, 2, 3, ...spots.slice(1)] : spots) {
            if (film && y < 4) { await page.evaluate((x) => altioraStage.go(x), y); await page.waitForFunction((x) => altioraStage.motion.x === x && !altioraStage.motion.v, y, { timeout: 60000 }); await page.waitForTimeout(1500); }
            else await page.evaluate((y) => { if (window.altioraStage) altioraStage.lift(); scrollTo({ top: y, behavior: 'instant' }); }, y);
            await page.waitForTimeout(500);
            worst = Math.min(worst, await readable(page, INKS, `${address} at ${size.width}, ${film && y < 4 ? 'stage ' : ''}${y}`));
          }
        });
        await kit.close();
      }
    };
    await Promise.all([one(), one(), one(), one()]);
    out.data.contrast = worst;
  },

  async menus(browser) {
    for (const [size, sel] of [[WIDE, '.langs-bar'], [TABLET, '.menu'], [PHONE, '.menu'], [LYING, '.menu']]) {
      const { width: w, height: h } = size, kit = await open(browser, '/about/', size, { name: 'menu-' }), { page } = kit, button = page.locator(sel + ' > summary'), press = () => button.click({ position: { x: 20, y: 20 } });
      await page.evaluate(() => document.querySelector('main').addEventListener('click', (e) => e.preventDefault()));
      await kit.step('the menu', async () => {
        const is = async (what, test) => { const s = await look(page, sel); expect(test(s), what + ' ' + JSON.stringify(s)); return s; };
        await page.evaluate(() => { window.grown = []; const note = () => { const s = altioraHeader.glass.shapes.three; if (s) grown.push([s.h / s.full.h, s.w / s.full.w]); requestAnimationFrame(note); }; note(); });
        await press();
        await calm(page, sel, true);
        const grown = await page.evaluate(() => grown.splice(0));
        expect(grown[0][0] < .5 && grown.some(([tall]) => tall > .2 && tall < .95) && grown.every(([tall, wide]) => tall < 1.05 && wide < 1.05), 'the glass does not grow into the menu: ' + JSON.stringify(grown.slice(0, 12)));
        const s = await is('a press does not open the menu', full);
        expect(s.box[0] >= 0 && s.box[1] >= 0 && s.box[2] <= w && s.box[3] <= h, 'the menu leaves the window: ' + s.box);
        await readable(page, sel + ' :is(.menu-box, ul) a, ' + sel + ' .menu-box summary', 'the open menu', NO_INK);
        await kit.axe('menu');
        await press();
        await page.waitForTimeout(50);
        await is('a second press does not start closing it at once', (s) => (s.going && s.inert) || gone(s));
        await calm(page, sel, false);
        await is('it does not go', gone);
        expect((await page.evaluate(() => grown.splice(0))).some(([tall]) => tall > .15 && tall < .95), 'the glass does not shrink back into the bar');
        await press();
        await calm(page, sel, true);
        await page.keyboard.press('Escape');
        await calm(page, sel, false);
        await is('Escape does not close it or the focus is lost', (s) => gone(s) && s.focus === 'SUMMARY');
        await page.keyboard.press('Enter');
        await calm(page, sel, true);
        await page.mouse.click(...(sel === '.menu' ? [w < 700 ? w / 2 - 30 : 6, h < 500 ? 200 : 130] : [w / 2 - 30, h - 40]));
        await calm(page, sel, false);
        await is('a press outside does not close it', gone);
        await press();
        await page.waitForTimeout(50);
        await press();
        await page.waitForTimeout(40);
        await press();
        await calm(page, sel, true);
        await is('three quick presses do not leave it open', full);
        await press();
        await page.waitForTimeout(80);
        await press();
        await calm(page, sel, true);
        await is('pressed again while it closes it does not open again', full);
        await page.evaluate((sel) => document.querySelector(sel + ' a').addEventListener('click', (e) => { e.preventDefault(); window.pressed = true; }), sel);
        await page.locator(sel + ' a').first().click();
        await calm(page, sel, false);
        expect(await page.evaluate(() => window.pressed), 'a press on a link does nothing');
        await button.focus();
        await page.keyboard.press('Space');
        await calm(page, sel, true);
        await page.keyboard.press('Tab');
        await is('Tab does not lead to the first link', (s) => full(s) && s.focus === 'A');
        await page.keyboard.press('Shift+Tab');
        await page.keyboard.press('Shift+Tab');
        await calm(page, sel, false);
        await is('it stays open without the focus', gone);
        await page.evaluate((sel) => { document.querySelector(sel).open = true; }, sel);
        await calm(page, sel, true);
        await is('opened by the browser itself it is not whole', full);
        if (sel === '.menu') {
          await page.setViewportSize({ width: w + 40, height: h + 60 });
          await page.waitForTimeout(700);
          await is('another window size closes it', full);
          expect(await page.evaluate(() => { const s = altioraHeader.glass.shapes.three, p = document.querySelector('.menu-box').getBoundingClientRect(), b = document.querySelector('.dock').getBoundingClientRect(); return s && [b.top + s.y - p.top, b.left + s.x - p.left, s.w - p.width, s.h - p.height].every((v) => Math.abs(v) < 1.5); }), 'the glass does not fit the menu in another window size');
        }
        await page.setViewportSize(sel === '.menu' ? { width: 1200, height: 800 } : PHONE);
        await page.waitForTimeout(800);
        await is('it is still open in the other layout', gone);
        expect(await page.evaluate(() => document.querySelectorAll('.sky').length === 1 && document.querySelectorAll('canvas.lens').length === 1), 'there is more than one sun or one lens after that');
      });
      await kit.close();
    }
    const kit = await open(browser, '/about/', PHONE, { name: 'languages-' }), { page } = kit;
    await kit.step('the glass grows with the languages', async () => {
      await page.locator('.menu > summary').click({ position: { x: 300, y: 20 } });
      await calm(page, '.menu', true);
      const small = await look(page, '.menu');
      await page.locator('.langs-box > summary').click();
      await page.waitForFunction((h) => altioraHeader.glass.shapes.three.h > h + 60, small.three[1], { timeout: 5000 });
      await page.waitForTimeout(900);
      const large = await look(page, '.menu');
      expect(full(large) && Math.abs(large.three[1] - (large.box[3] - large.box[1])) < 2, 'the glass is ' + JSON.stringify([small, large]));
    });
    await kit.close();
  },

  async first(browser) {
    for (const [address, size, sel] of [['/about/', PHONE, '.menu'], ['/about/', WIDE, '.langs-bar'], ['/ar/about/', LYING, '.menu'], ['/', PHONE, '.menu']]) {
      let free = null;
      const held = new Promise((ok) => { free = ok; }), before = (page) => page.route(/\/glass\.[^/]*\.js/, async (r) => { await held; await r.continue(); });
      const kit = await open(browser, address, size, { name: 'first-', hand: false, before }), { page } = kit, button = page.locator(sel + ' > summary');
      await kit.step('a menu opened before the glass is there', async () => {
        await page.evaluate((sel) => { window.shut = 0; document.querySelector(sel).addEventListener('toggle', (e) => { if (!e.target.open) window.shut++; }); }, sel);
        await button.click();
        await page.waitForFunction((sel) => document.querySelector(sel).open, sel);
        expect(await page.evaluate(() => !window.altioraHeader), 'the glass is there already');
        free();
        await page.waitForFunction(() => window.altioraHeader && altioraHeader.glass.lens, null, { timeout: 30000 });
        await calm(page, sel, true);
        await page.waitForTimeout(700);
        const s = await look(page, sel);
        expect(full(s) && !await page.evaluate(() => window.shut), 'the arriving glass closes it: ' + JSON.stringify(s));
        expect(s.three && Math.abs(s.three[0] - s.box[2] + s.box[0]) < 2 && Math.abs(s.three[1] - s.box[3] + s.box[1]) < 2, 'the glass does not lie under it: ' + JSON.stringify(s));
        await button.click();
        await calm(page, sel, false);
        expect(gone(await look(page, sel)), 'a second press does not close it');
      });
      await kit.close();
    }
  },

  async pill(browser) {
    for (const address of ['/about/', '/ar/about/']) for (const [name, context] of [['glass', {}], ['contrast', { contrast: 'more' }], ['forced', { forcedColors: 'active' }]]) for (const size of [PHONE, LYING]) {
      const kit = await open(browser, address, size, { name: 'pill-' + name + '-', context, hand: name === 'glass' }), { page } = kit;
      await kit.step('the small bar is a button as big as it looks', async () => {
        await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
        await page.waitForFunction(() => window.altioraHeader, null, { timeout: 30000 });
        const whole = await page.evaluate(() => document.querySelector('.menu > summary').offsetWidth === document.querySelector('.dock').clientWidth);
        await page.evaluate(() => scrollTo({ top: 700, behavior: 'instant' }));
        await page.waitForFunction(() => document.querySelector('.dock').classList.contains('slim'));
        await page.waitForTimeout(1200);
        const s = await page.evaluate(() => {
          const button = document.querySelector('.menu > summary'), dock = document.querySelector('.dock'), lens = altioraHeader.glass.lens, { one, two } = altioraHeader.glass.shapes, b = button.getBoundingClientRect(), d = dock.getBoundingClientRect(), w = document.querySelector('.word').getBoundingClientRect(), p = getComputedStyle(dock, '::before');
          const y = b.top + b.height / 2, hit = (x) => { const e = document.elementFromPoint(x, y); return !!e && button.contains(e); }, rtl = document.documentElement.dir === 'rtl', shown = lens ? [d.left + one.x, d.top + one.y, one.w, one.h] : [d.left + parseFloat(p.left), d.top + parseFloat(p.top), parseFloat(p.width), parseFloat(p.height)];
          return { box: [b.left, b.top, b.width, b.height], shown, lens: !!lens, two: !!two, word: w.left > b.left + 8 && w.right < b.right - 8, inside: [b.left + 8, b.left + b.width / 2, b.right - 8].map(hit), beside: [rtl ? b.right + 14 : b.left - 14, rtl ? d.right - 24 : d.left + 24].map(hit), wide: b.width / d.width };
        });
        expect(whole, 'the bar at the top of the page is not all button');
        expect(s.lens === (name === 'glass') && !s.two && s.box.every((v, i) => Math.abs(v - s.shown[i]) < 1.5), 'the button is not what shows: ' + JSON.stringify(s));
        expect(s.inside.every(Boolean) && !s.beside.some(Boolean) && s.word && s.box[3] >= 44 && s.wide < .5, 'a press goes elsewhere: ' + JSON.stringify(s));
        await page.locator('.menu > summary').click();
        await page.waitForFunction(() => document.querySelector('.menu').open);
        await page.waitForTimeout(500);
        expect(full(await look(page, '.menu')), 'the small bar does not open the menu');
      });
      await kit.close();
    }
  },

  async solid(browser) {
    for (const [name, context] of [['contrast', { contrast: 'more' }], ['forced', { forcedColors: 'active' }], ['calm', { reducedMotion: 'reduce' }]]) for (const size of [WIDE, PHONE]) {
      const kit = await open(browser, '/about/', size, { name: name + '-', context, hand: false }), { page, low } = kit, sel = low ? '.menu' : '.langs-bar';
      await kit.step('the bar for ' + name, async () => {
        await page.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { clientX: 5, clientY: 5 })));
        await page.waitForFunction(() => window.altioraHeader, null, { timeout: 20000 });
        await page.waitForTimeout(500);
        await page.locator(sel + ' > summary').click({ position: { x: 20, y: 20 } });
        await page.waitForTimeout(80);
        let s = await look(page, sel);
        expect(s.open && s.opacity === 1 && s.reach, 'the menu is not there at once: ' + JSON.stringify(s));
        const lens = await page.evaluate(() => !!altioraHeader.glass.lens);
        expect(lens === (name === 'calm'), lens ? 'the glass shows although it should be solid' : 'the glass is gone with less motion');
        if (!lens) for (const q of [low ? '.dock' : '.bar', sel + ' :is(.menu-box, ul)']) {
          const alpha = await page.evaluate((q) => { const all = [getComputedStyle(document.querySelector(q)), getComputedStyle(document.querySelector(q), '::before')].map((c) => (c.backgroundColor.match(/[\d.]+/g) || [0, 0, 0, 0]).map(Number)); return Math.max(...all.map((c) => (c.length > 3 ? c[3] : 1))); }, q);
          expect(alpha === 1, q + ' can be seen through');
        }
        await page.locator(sel + ' > summary').click({ position: { x: 20, y: 20 } });
        await page.waitForTimeout(80);
        s = await look(page, sel);
        expect(!s.open, 'the menu is not gone at once');
      });
      await kit.close();
    }
  },

  async lost(browser) {
    const kit = await open(browser, '/about/', WIDE, { name: 'lost-' }), { page } = kit, lose = () => altioraHeader.glass.lens.gl.getExtension('WEBGL_lose_context').loseContext();
    await kit.step('a lost picture', async () => {
      await page.evaluate(lose);
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => !altioraHeader.glass.lens && !document.querySelector('.bar').classList.contains('glassy')), 'the bar does not notice that its picture is lost');
      await page.locator('.langs-bar > summary').click({ position: { x: 10, y: 10 } });
      const s = await look(page, '.langs-bar');
      expect(s.open && s.opacity === 1, 'the menu does not open without the glass');
      await page.locator('.langs-bar > summary').click({ position: { x: 10, y: 10 } });
      await page.waitForFunction(() => altioraHeader.glass.lens && document.querySelectorAll('.bar canvas.lens').length === 1, null, { timeout: 5000 });
      await page.locator('.langs-bar > summary').click({ position: { x: 10, y: 10 } });
      await page.waitForTimeout(60);
      await page.evaluate(lose);
      await page.waitForTimeout(400);
      const open = await look(page, '.langs-bar');
      expect(open.open && open.opacity === 1 && !open.three, 'a picture lost while the menu opens: ' + JSON.stringify(open));
    });
    await kit.close();
  },

  async still(browser) {
    for (const [address, size] of [['/about/', WIDE], ['/ar/about/', WIDE], ['/about/', { width: 1100, height: 800 }], ['/about/', PHONE], ['/opportunities/', PHONE]]) {
      const kit = await open(browser, address, size, { name: 'still-', hand: false }), { page, low } = kit;
      const where = () => page.evaluate((low) => [...document.querySelectorAll(low ? '.dock .word' : '.bar .name, .bar .logo, .nav a, .langs-bar summary > *')].map((e) => { const b = e.getBoundingClientRect(); return [e.textContent.trim(), +b.x.toFixed(1), +b.y.toFixed(1)]; }), low);
      await kit.step('no word in the bar ever moves', async () => {
        const plain = await where();
        await wake(page);
        await page.waitForTimeout(500);
        expect(JSON.stringify(await where()) === JSON.stringify(plain), 'the words move when the glass arrives');
        const far = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
        for (const y of [30, 120, 700, far]) {
          await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
          for (const wait of [60, 200, 500]) {
            await page.waitForTimeout(wait);
            expect(JSON.stringify(await where()) === JSON.stringify(plain), 'the words move at ' + y);
          }
          const s = await page.evaluate(() => { const g = altioraHeader.glass.shapes, r = altioraHeader.state; return { one: g.one.w, two: g.two && g.two.w, small: r.small, wide: document.documentElement.scrollWidth - innerWidth }; });
          expect(s.small === (y > 90) && (low ? !s.two && (y > 90 ? s.one < size.width / 2 : s.one > size.width / 2) : !!s.two === (y > 90)), `at ${y} the glass is ${JSON.stringify(s)}`);
          expect(s.wide <= 0, 'the page can be pushed sideways');
        }
        if (low) {
          const last = await page.evaluate(() => { const links = [...document.querySelectorAll('footer a')].filter((a) => a.getClientRects().length), dock = document.querySelector('.word').getBoundingClientRect(); return links.every((a) => { const b = a.getBoundingClientRect(); return b.right < dock.left || b.left > dock.right || b.bottom <= dock.top || b.top >= dock.bottom; }); });
          expect(last, 'the bar covers a link at the end of the page');
        }
      });
      await kit.close();
    }
  },

  async sun(browser) {
    const place = (page) => page.evaluate(() => { const s = altioraHeader.state, host = document.querySelector('.dock').offsetHeight ? '.dock' : '.bar', b = document.querySelector(host).getBoundingClientRect(), i = document.querySelector('.sky i').getBoundingClientRect(); return { x: b.left + s.at, y: b.top + b.height / 2, seen: i.left + i.width / 2, stops: s.stops.map((v) => v + b.left), goal: s.goal, up: s.up, suns: document.querySelectorAll('.sky').length }; });
    for (const [address, size] of [['/team/', WIDE], ['/ar/team/', WIDE], ['/team/', PHONE], ['/ur/start/', PHONE], ['/team/', LYING], ['/ar/team/', LYING]]) {
      const kit = await open(browser, address, size, { name: 'sun-' }), { page, low } = kit;
      await kit.step('the sun', async () => {
        await page.waitForTimeout(900);
        const s = await place(page), links = await page.evaluate((low) => [...document.querySelectorAll(low ? '.menu-box > a' : '.nav > a')].map((a) => [a.textContent.trim(), a.pathname + a.hash, a.matches('[aria-current=page]')]), low);
        expect(s.suns === 1 && s.up === 1 && links[s.goal][2], 'the sun is not at the page that is open: ' + JSON.stringify([s, links[s.goal]]));
        expect(Math.abs(s.x - s.stops[s.goal]) < 1 && Math.abs(s.seen - s.x) < 2, 'the sun rests somewhere else: ' + JSON.stringify(s));
        const to = s.goal > 3 ? s.goal - 2 : s.goal + 1;
        await page.mouse.move(s.x, s.y);
        await page.mouse.down();
        await page.mouse.move((s.x + s.stops[to]) / 2, s.y, { steps: 5 });
        await page.mouse.move(s.stops[to] + 3, s.y, { steps: 5 });
        await page.waitForTimeout(400);
        const held = await place(page);
        expect(Math.abs(held.x - s.stops[to] - 3) < 2, 'the sun does not follow the hand: ' + JSON.stringify(held));
        if (low) expect((await page.locator('.dock .place').textContent()).trim() === links[to][0], 'the bar does not name the place under the sun');
        await page.mouse.up();
        await page.waitForFunction((to) => location.pathname + location.hash === to, links[to][1], { timeout: 15000 }).catch(() => { throw new Error('letting go does not open ' + links[to][1]); });
      });
      await kit.close();
    }
    for (const size of [PHONE, LYING]) {
      const kit = await open(browser, '/#knowledge', size, { name: 'sun-' }), { page } = kit;
      await kit.step('the bar names the stage a visit begins with', async () => {
        const [name, stage] = await page.evaluate(() => [document.querySelector('.dock .place').textContent.trim(), document.querySelector('.menu-box > [data-scene="knowledge"]').textContent.trim()]);
        expect(name === stage, 'the bar says ' + name + ' at ' + stage);
      });
      await kit.close();
    }
    const kit = await open(browser, '/privacy/', WIDE, { name: 'sun-' }), { page } = kit;
    await kit.step('no sun where the menu has no such place', async () => {
      await page.waitForTimeout(600);
      const s = await place(page);
      expect(s.goal === -1 && s.up === 0, 'the sun stands somewhere on Privacy: ' + JSON.stringify(s));
    });
    await kit.close();
  },

  async rest(browser) {
    const COUNT = () => {
      const count = window.count = { frames: 0, draws: 0, reads: 0 }, raf = window.requestAnimationFrame.bind(window), P = WebGL2RenderingContext.prototype;
      window.requestAnimationFrame = (f) => raf((t) => { count.frames++; f(t); });
      for (const n of ['drawArrays', 'drawElements']) { const real = P[n]; P[n] = function (...a) { count.draws++; return real.apply(this, a); }; }
      const real = P.readPixels;
      P.readPixels = function (...a) { if (!this.getParameter(this.PIXEL_PACK_BUFFER_BINDING)) count.reads++; return real.apply(this, a); };
      for (const n of ['getImageData']) { const real = CanvasRenderingContext2D.prototype[n]; CanvasRenderingContext2D.prototype[n] = function (...a) { count.reads++; return real.apply(this, a); }; }
    };
    for (const [address, y] of [['/', 0], ['/#opportunity', 0], ['/about/', 500], ['/opportunities/', 0], ['/team/', 200], ['/programmes/', 300]]) for (const size of [WIDE, PHONE]) {
      const kit = await open(browser, address, size, { name: 'rest-', scripts: [COUNT] }), { page } = kit;
      await kit.step('nothing runs while the page rests', async () => {
        if (address.startsWith('/') && address.length < 14 && !address.includes('/', 1)) await page.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 60000 });
        if (y) await page.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y);
        let quiet = 0;
        for (let i = 0; i < 30 && !quiet; i++) {
          const before = await page.evaluate(() => ({ ...count }));
          await page.waitForTimeout(1000);
          const after = await page.evaluate(() => ({ ...count }));
          if (after.frames - before.frames <= 1 && after.draws === before.draws) quiet = i + 1;
        }
        expect(quiet && quiet < 12, quiet ? `it takes ${quiet} seconds until nothing runs` : 'something runs for ever');
        expect(await page.evaluate(() => !count.reads), 'a frame waits for the graphics chip or for a picture');
      });
      await kit.close();
    }
  },

  async saved(browser) {
    for (const size of [WIDE, PHONE, { width: 1100, height: 800 }]) {
      const kit = await open(browser, '/opportunities/', size, { name: 'saved-' }), { page, low } = kit;
      await kit.step('the saved listings', async () => {
        const save = page.locator('.opp button[data-save]').first(), press = async () => { await save.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(200); await save.click(); };
        await press();
        await page.waitForFunction(() => { const t = document.querySelector('.tray'); return t && !t.hidden && t.classList.contains('glassy') && t.querySelector('canvas.lens'); }, null, { timeout: 10000 });
        await page.waitForTimeout(900);
        const [bar, dock] = await page.evaluate(() => ['.tray', '.dock'].map((q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }));
        expect(bar[0] >= 0 && bar[2] <= size.width && bar[3] <= size.height, 'the saved bar leaves the window: ' + bar);
        if (low) expect(bar[3] <= dock[1] + 1, 'the saved bar lies on the bar with the menu: ' + JSON.stringify([bar, dock]));
        const buttons = await page.evaluate(() => [...document.querySelectorAll('.tray button')].filter((b) => b.checkVisibility()).map((b) => { const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }));
        expect(buttons.length > 1 && buttons.every(Boolean), 'a button of the saved bar cannot be pressed: ' + buttons);
        const far = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), hide = '.tray :not(canvas){color:#0000!important;background:none!important;border-color:#0000!important;stroke:#0000!important}';
        let looks = 0;
        for (const y of [0, .1, .2, .35, .5, .7, .9, 1].map((v) => Math.round(v * far))) {
          await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), y);
          await page.waitForTimeout(500);
          if (await page.evaluate(() => { const b = document.querySelector('.tray').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; })) { await readable(page, '#tray-text, .tray button', 'the saved bar at ' + y, hide); looks++; }
        }
        expect(looks > 2, 'the saved bar is seen only ' + looks + ' times on the way down');
        await kit.axe('saved');
        await press();
        await page.waitForFunction(() => { const t = document.querySelector('.tray'); return !t || t.hidden || !t.checkVisibility(); }, null, { timeout: 5000 });
      });
      await kit.close();
    }
  },
};

run(async (browser) => {
  for (const n of [...cfg.check.split(','), 'sound']) await CHECKS[n](browser);
});
