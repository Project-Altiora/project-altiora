const { cfg, out, expect, visit, run } = require('./browser_kit.js');
const { follow, loaded } = require('./film_ready.js');
const { HOLD } = require('./held_clock.js');

const TRIPS = [['', 'ArrowDown'], ['health', 'ArrowDown'], ['knowledge', 'ArrowDown'], ['opportunity', 'ArrowUp'], ['knowledge', 'ArrowUp'], ['health', 'ArrowUp']];
const SIZES = [{ width: 1440, height: 900 }, { width: 390, height: 844 }], TABLET = { width: 820, height: 1100 };

const RAMP = () => {
  const P = WebGL2RenderingContext.prototype, { drawArrays, texImage2D } = P, PAD = 10, glass = () => document.querySelector('.hold>.glass').getBoundingClientRect();
  let size = null;
  P.texImage2D = function (...a) {
    if (a.length === 9 && a[8] === null) size = [a[3], a[4]];
    return texImage2D.apply(this, a);
  };
  P.drawArrays = function (mode, ...a) {
    if (window.level && mode === this.TRIANGLE_STRIP) {
      const [w, h] = size, b = glass(), data = new Uint8Array(w * h * 4), flip = this.getParameter(this.UNPACK_FLIP_Y_WEBGL);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const v = window.level(b.x - PAD + (i + .5) / w * (b.width + 2 * PAD), b.y - PAD + (1 - (j + .5) / h) * (b.height + 2 * PAD));
        data.set([v, v, v, 255], (j * w + i) * 4);
      }
      this.pixelStorei(this.UNPACK_FLIP_Y_WEBGL, false);
      this.texSubImage2D(this.TEXTURE_2D, 0, 0, 0, w, h, this.RGBA, this.UNSIGNED_BYTE, data);
      this.pixelStorei(this.UNPACK_FLIP_Y_WEBGL, flip);
    }
    drawArrays.call(this, mode, ...a);
    if (window.level && mode === this.TRIANGLES && !this.getParameter(this.FRAMEBUFFER_BINDING) && this.getParameter(this.VIEWPORT)[2] > 8) {
      const k = this.canvas.height / innerHeight, { x, top, bottom } = glass(), left = x - PAD, from = Math.max(0, Math.floor((top - 45) * k)), to = Math.min(this.canvas.height, Math.ceil((bottom + 45) * k));
      this.enable(this.SCISSOR_TEST);
      for (let j = from; j < to; j++) {
        const v = window.level(left, (j + .5) / k) / 255;
        this.scissor(0, this.canvas.height - 1 - j, this.canvas.width, 1);
        this.clearColor(v, v, v, 1);
        this.clear(this.COLOR_BUFFER_BIT);
      }
      this.disable(this.SCISSOR_TEST);
    }
  };
};
const COUNT = () => {
  window.calls = {};
  for (const [on, names] of [[WebGL2RenderingContext, ['drawArrays', 'readPixels', 'getBufferSubData', 'finish']], [CanvasRenderingContext2D, ['getImageData']], [HTMLCanvasElement, ['toDataURL']], [Document, ['elementsFromPoint']]]) for (const n of names) {
    const real = on.prototype[n];
    window.calls[n] = 0;
    on.prototype[n] = function (...a) {
      const of = n === 'drawArrays' && this.getParameter(this.VIEWPORT);
      if (!of || of[2] > 8) window.calls[n]++;
      if (of && of[2] > 8 && a[0] === this.TRIANGLES) window.calls[of[2] === this.canvas.width ? 'whole' : 'strip']++;
      return real.apply(this, a);
    };
  }
  window.calls.whole = window.calls.strip = 0;
  const raf = window.requestAnimationFrame;
  window.calls.frames = 0;
  window.requestAnimationFrame = (f) => raf((t) => { window.calls.frames++; f(t); });
};
const LAB = () => {
  const linear = (v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const bright = (c) => .2126 * linear(c[0]) + .7152 * linear(c[1]) + .0722 * linear(c[2]);
  const light = (y) => (y > .008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y);
  const each = (im, [x, y, w, h], f) => {
    for (let j = Math.max(0, Math.round(y * im.k)); j < Math.min(im.h, Math.round((y + h) * im.k)); j++) for (let i = Math.max(0, Math.round(x * im.k)); i < Math.min(im.w, Math.round((x + w) * im.k)); i++) f(im.at(i, j), i, j);
  };
  const read = async ({ data, k }) => {
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob()), c = new OffscreenCanvas(image.width, image.height), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(image, 0, 0);
    const d = x.getImageData(0, 0, image.width, image.height).data;
    return { k, w: image.width, h: image.height, at: (i, j) => { const o = (j * image.width + i) * 4; return [d[o], d[o + 1], d[o + 2]]; } };
  };
  const metrics = {
    lightness(im, rect) {
      let s = 0, n = 0;
      each(im, rect, (c) => { s += bright(c); n++; });
      return light(s / n);
    },
    contrast: (im, inks) => inks.map(({ name, colour, rects, on }) => {
      const ink = bright(colour);
      let worst = 99;
      for (const r of rects) each(im, r, (c) => { const b = bright(c); worst = Math.min(worst, (Math.max(ink, b) + .05) / (Math.min(ink, b) + .05)); });
      return { name, worst, on, ink: light(ink) };
    }),
    gray(im, { rect, down }) {
      const sum = [], n = [];
      each(im, rect, (c, i, j) => { const a = down ? j : i; sum[a] = (sum[a] || 0) + (c[0] + c[1] + c[2]) / 3; n[a] = (n[a] || 0) + 1; });
      return sum.map((s, a) => [(a + .5) / im.k, s / n[a]]).filter(Boolean);
    },
    detail(im, rect) {
      let s = 0, n = 0, was = null, row = -1;
      each(im, rect, (c, i, j) => { const v = c[0] * .3 + c[1] * .6 + c[2] * .1; if (j === row) { s += Math.abs(v - was); n++; } row = j; was = v; });
      return s / n;
    },
    spread(im, rect) {
      const low = [255, 255, 255], high = [0, 0, 0];
      each(im, rect, (c) => c.forEach((v, k) => { low[k] = Math.min(low[k], v); high[k] = Math.max(high[k], v); }));
      return Math.max(...high.map((v, k) => v - low[k]));
    },
    peak(im, [x, y, w, h]) {
      const line = [];
      each(im, [x, y, w, h], (c, i) => (line[i] = Math.max(line[i] || 0, bright(c))));
      const from = line.findIndex((v) => v !== undefined), wide = Math.round(20 * im.k);
      let best = -1, at = 0;
      for (let i = from + wide; i < line.length - wide; i++) { let s = 0; for (let j = -wide; j <= wide; j++) s += line[i + j]; if (s > best) best = s, at = i; }
      return at / im.k;
    },
  };
  window.measure = async (picture, what, arg) => metrics[what](await read(picture), arg);
  window.change = async (one, two, rect) => {
    const [a, b] = await Promise.all([read(one), read(two)]);
    let s = 0, n = 0;
    each(a, rect, (c, i, j) => { const o = b.at(i, j); s += Math.abs(c[0] - o[0]) + Math.abs(c[1] - o[1]) + Math.abs(c[2] - o[2]); n += 3; });
    return s / n;
  };
  window.stain = async (one, two, [x, y, w, h]) => {
    const [a, b] = await Promise.all([read(one), read(two)]), S = 8, wide = Math.floor(w / S), high = Math.floor(h / S), cells = [], found = { plain: 0, worst: 0, at: null };
    for (let j = 0; j < high; j++) for (let i = 0; i < wide; i++) {
      const low = [255, 255, 255], top = [0, 0, 0];
      each(b, [x + i * S, y + j * S, S, S], (c) => c.forEach((v, k) => { low[k] = Math.min(low[k], v); top[k] = Math.max(top[k], v); }));
      cells.push({ i, j, low, top });
    }
    const differ = (some) => Math.max(...[0, 1, 2].map((k) => Math.max(...some.map((c) => c.top[k])) - Math.min(...some.map((c) => c.low[k]))));
    for (const { i, j } of cells) {
      const rows = [-2, -1, 0, 1, 2].map((by) => cells.filter((c) => c.j === j + by && Math.abs(c.i - i) < 3)).filter((r) => r.length);
      if (rows.some((r, n) => differ(r) > 4 || (n && differ([...rows[n - 1], ...r]) > 7))) continue;
      const at = [x + (i + .5) * S, y + (j + .5) * S], [from, to] = [a, b].map((im) => im.at(...at.map((v) => Math.floor(v * im.k)))), by = Math.max(...from.map((v, k) => Math.abs(v - to[k])));
      found.plain++;
      if (by > found.worst) Object.assign(found, { worst: by, at });
    }
    return found;
  };
};

async function open(browser, path, { width, height, name, context = {}, init, scripts = [] } = SIZES[0]) {
  const small = width < 600, kit = await visit(browser, { width, name: name || 'glass-', allowed: [[404, '/'], [503, '/api/']], options: { height, context: { userAgent: undefined, deviceScaleFactor: 1, hasTouch: small, isMobile: small, ...context } } });
  for (const s of [HOLD, ...scripts]) await kit.page.addInitScript(s);
  await follow(kit.page);
  if (init) await init(kit);
  await kit.page.goto(cfg.base + path);
  await kit.page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length, null, { polling: 50 });
  return Object.assign(kit, { height, k: (context.deviceScaleFactor || 1), film: () => film(kit.page), snap: (high = 130) => snap(kit, high) });
}
async function film(page) {
  await page.evaluate(() => dispatchEvent(new Event('pointermove')));
  await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
  await page.keyboard.press('Shift');
  await loaded(page);
}
const frames = (page, n) => page.evaluate((left) => new Promise((ok) => {
  const tick = () => (left-- > 0 ? requestAnimationFrame(tick) : ok());
  tick();
}), n);
const snap = async ({ page, width, height, k }, high) => ({ data: (await page.screenshot({ clip: { x: 0, y: 0, width, height: width < 600 ? height : Math.min(high, height) } })).toString('base64'), k });
const drawn = (kit) => kit.page.screenshot({ clip: { x: 0, y: 0, width: 8, height: 8 } });
const rest = async (kit, high) => {
  for (let i = 0, same = 0, was = ''; i < 60; i++) {
    const { data } = await kit.snap(high);
    same = data === was ? same + 1 : 0;
    if (same === 2) return;
    was = data;
    await kit.page.waitForTimeout(200);
  }
  throw new Error('the bar never comes to rest');
};
const lab = async (browser) => {
  const page = await (await browser.newContext()).newPage();
  await page.evaluate(LAB);
  return { measure: (picture, what, arg) => page.evaluate(([p, w, a]) => measure(p, w, a), [picture, what, arg]), change: (a, b, rect) => page.evaluate(([x, y, r]) => change(x, y, r), [a, b, rect]), stain: (a, b, rect) => page.evaluate(([x, y, r]) => stain(x, y, r), [a, b, rect]) };
};
const style = (page, id, text) => page.evaluate(([i, t]) => {
  let e = document.getElementById(i);
  if (!e) { e = document.createElement('style'); e.id = i; document.head.append(e); }
  e.textContent = t;
}, [id, text]);
const HEADER = '.hold>.glass';
const NO_INK = '.bar .brand>*,.hold>:not(.glass),.langs-bar ul{visibility:hidden!important}.langs-bar .glass{visibility:visible!important}';
const NO_HEADER = 'header,header *{visibility:hidden!important}';
const NO_SUN = '.sun,.track{visibility:hidden!important}', NO_TINT = NO_SUN + '.edge,.glass::before,.glass i{display:none!important}.glass{background:none!important;box-shadow:none!important}';
const rect = (page, q = HEADER) => page.evaluate((s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }, q);
const inks = (page) => page.evaluate(() => {
  const list = [];
  for (const e of document.querySelectorAll('header :is(.brand, .nav a, summary, .menu-box a, .langs-bar ul a)')) {
    if (!e.checkVisibility()) continue;
    const range = document.createRange(), rects = [], words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n = words.nextNode(); n; n = words.nextNode()) if (n.data.trim() && +getComputedStyle(n.parentElement).opacity) range.selectNodeContents(n), rects.push(...range.getClientRects());
    rects.push(...[...e.querySelectorAll('svg, i')].filter((x) => +getComputedStyle(x).opacity).map((x) => x.getBoundingClientRect()));
    if (rects.length) list.push({ name: e.textContent.trim().slice(0, 20), on: !!e.closest('.hold'), colour: getComputedStyle(e).color.match(/[\d.]+/g).slice(0, 3).map(Number), rects: rects.filter((b) => b.width && b.height > 4).map((b) => [b.x, b.y, b.width, b.height]), box: [e.getBoundingClientRect()].map((b) => [b.x, b.y, b.width, b.height])[0] });
  }
  return list;
});
const around = async (kit, tools, [x, y, w, h]) => {
  const picture = await kit.snap();
  if (kit.width < 600 && await kit.page.evaluate((v) => document.querySelector('.page').getBoundingClientRect().top < v, y)) return tools.measure(picture, 'lightness', [x, y, w, h]);
  const [above, below] = await Promise.all([kit.width < 600 ? [x + 20, y - 18, w - 40, 16] : [x + 40, 0, w - 80, y - 2], kit.width < 600 ? [x + 20, y + h + 1, w - 40, 8] : [x + 40, y + h + 4, w - 80, 16]].map((r) => tools.measure(picture, 'lightness', r)));
  return (above + below) / 2;
};
const calm = async (page, most = 60) => { for (let i = 0; i < most; i++) if (!await page.evaluate(() => pass(100))) return; };
const freeze = (page) => page.evaluate(() => hold());

async function shift(kit, tools, ramp) {
  const { page } = kit, [x, y, w, h] = await rect(page), STEP = 2, LOW = 40;
  const levels = async (area, down) => tools.measure(await kit.snap(), 'gray', { rect: area, down });
  const free = await page.evaluate(([l, r]) => {
    const taken = [...document.querySelectorAll('header :is(.brand, .nav a, summary)')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()).map((b) => [b.left, b.right]).sort((a, b) => a[0] - b[0]);
    let best = [0, 0], from = l;
    for (const [a, b] of [...taken, [r, r]]) { if (a - from > best[1] - best[0]) best = [from, a]; from = Math.max(from, b); }
    return best;
  }, [x + h / 2, x + w - h / 2]);
  const middle = free[1] > free[0] ? (free[0] + free[1]) / 2 : x + w / 2;
  await ramp((LOW - y * STEP) + ' + ' + STEP + ' * y', { low: y, high: y + (255 - LOW) / STEP, way: 'to bottom', LOW });
  await rest(kit);
  const across = (await levels([middle - 6, y, 12, h], true)).map(([at, v]) => [at - y, (v - LOW) / STEP + y - at]);
  await ramp((LOW - x * STEP) + ' + ' + STEP + ' * x', { low: x, high: x + (255 - LOW) / STEP, way: 'to right', LOW });
  await rest(kit);
  const along = (await levels([x, y + h / 2 - 3, Math.min(90, w / 2), 6], false)).map(([at, v]) => [at - x, (v - LOW) / STEP + x - at]);
  return { across, along, h };
}
const under = (page) => async (text, { low, high, way, LOW }) => {
  await page.evaluate(([a, b, w, l]) => {
    let e = document.querySelector('.ramp');
    if (!e) { e = document.createElement('div'); e.className = 'ramp'; document.querySelector('main').prepend(e); }
    e.style.cssText = `animation:none;position:fixed;left:0;top:0;width:${innerWidth}px;height:${innerHeight}px;z-index:5;background:linear-gradient(${w},rgb(${l} ${l} ${l}) ${a}px,#fff ${b}px)`;
    dispatchEvent(new Event('scroll'));
  }, [low, high, way, LOW]);
};
const inside = (page) => async (text) => {
  await page.evaluate((f) => {
    const at = new Function('x', 'y', 'return ' + f);
    window.level = (x, y) => Math.max(0, Math.min(255, Math.round(at(x, y))));
    dispatchEvent(new Event('resize'));
  }, text);
};

const CHECKS = {
  async bending(browser) {
    const tools = await lab(browser);
    const cases = [['about/', SIZES[0]], ['about/', SIZES[1]], ['about/', { width: 320, height: 640 }], ['about/', { width: 2560, height: 1200 }], ['ar/about/', SIZES[0]], ['', SIZES[0]], ['', SIZES[1]]];
    for (const [path, size] of cases) {
      const kit = await open(browser, path, { ...size, name: path.replace(/\W/g, '') || 'film', scripts: path ? [] : [RAMP] }), { page } = kit;
      await kit.step('the rim bends and the middle does not', async () => {
        if (path) await rest(kit); else await kit.film();
        const boxes = await inks(page), [x, y, w, h] = await rect(page);
        await style(page, 'ink', NO_INK + NO_TINT);
        const { across, along } = await shift(kit, tools, path ? under(page) : inside(page));
        const deep = (line) => Math.max(...line.filter(([d]) => d > 1 && d < 4).map(([, by]) => Math.abs(by)));
        expect(deep(across) > h * .12, 'the top edge moves what is behind it by only ' + deep(across).toFixed(1) + 'px');
        expect(deep(along) > h * .12, 'the side edge moves what is behind it by only ' + deep(along).toFixed(1) + 'px');
        const still = Math.max(...across.filter(([d]) => d > h * .3 && d < h * .7).map(([, by]) => Math.abs(by)));
        expect(still < 1, 'the middle does not show what is behind it in its place: off by ' + still.toFixed(1) + 'px');
        const clear = across.filter(([d, by]) => d < h / 2 && Math.abs(by) > 1).map(([d]) => d).concat(0).reduce((a, b) => Math.max(a, b));
        const side = along.filter(([, by]) => Math.abs(by) > 1).map(([d]) => d).concat(0).reduce((a, b) => Math.max(a, b));
        for (const { name, rects } of boxes.filter((b) => b.on || size.width > 600)) for (const [l, t, ww, hh] of rects) {
          const room = Math.min(t - y, y + h - t - hh), ends = Math.min(l - x, x + w - l - ww);
          expect(room > clear - 1.5, name + ' reaches into the bending rim: ' + room.toFixed(1) + 'px from the edge, the rim is ' + clear.toFixed(1) + 'px');
          expect(ends > side - 1.5, name + ' reaches into the bending end: ' + ends.toFixed(1) + 'px from the end, the rim is ' + side.toFixed(1) + 'px');
        }
      });
      if (path === 'about/' && size.width < 2000) { await style(page, 'ink', ''); await page.evaluate(() => document.querySelector('.ramp')?.remove()); await kit.axe('about'); }
      await kit.close();
    }
  },

  async light(browser) {
    const tools = await lab(browser), FLAT = 'main::before{content:"";position:fixed;inset:0 0 auto;height:300px;z-index:5;background:#20161d}';
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const kit = await open(browser, 'about/', { ...SIZES[0], name: reducedMotion, context: { reducedMotion } }), { page } = kit;
      await page.mouse.move(700, 800);
      await style(page, 'ink', NO_INK + FLAT);
      await freeze(page);
      const [x, , w] = await rect(page), seen = {};
      let y = 0, h = 0;
      const say = async (name) => {
        await page.evaluate(() => dispatchEvent(new Event('scroll')));
        await calm(page);
        const picture = await kit.snap(), [left, top, wide, high] = await rect(page);
        [y, h] = [top, high];
        seen[name] = { peak: await tools.measure(picture, 'peak', [left + high / 2, top - 1, wide - high, 4]), glow: await tools.measure(picture, 'lightness', [860, top + 10, 80, high - 20]), size: [wide, high], picture };
      };
      await say('rest');
      await page.evaluate(() => scrollTo(0, 700));
      await say('scrolled');
      await page.mouse.move(500, y + h / 2);
      await say('left');
      await page.mouse.move(900, y + h / 2);
      await say('right');
      await page.mouse.down();
      await say('pressed');
      await page.mouse.up();
      await page.mouse.move(700, 800);
      await say('after');
      const gone = (a, b) => Math.abs(seen[a].peak - seen[b].peak);
      if (reducedMotion === 'reduce') await kit.step('nothing moves with reduced motion', async () => {
        for (const n of ['scrolled', 'left', 'right', 'pressed', 'after']) {
          expect(gone('rest', n) < 2, n + ': the light moved by ' + gone('rest', n));
          expect(Math.abs(seen[n].size[1] - seen.rest.size[1]) < .01, n + ': the bar changed its size');
          expect(await tools.change(seen.scrolled.picture, seen[n].picture, [x, y, w, h]) < .01, n + ': the bar looks different');
        }
      });
      else await kit.step('the light follows scroll, pointer and press', async () => {
        expect(gone('rest', 'scrolled') > 100, 'scrolling moves the light by ' + gone('rest', 'scrolled') + 'px');
        expect(Math.abs(seen.left.peak - 500) < 60 && Math.abs(seen.right.peak - 900) < 60, 'the light is at ' + seen.left.peak + ' and ' + seen.right.peak + ' with the pointer at 500 and 900');
        expect(seen.right.glow - seen.scrolled.glow > 2, 'pointing at the bar lights it up by only ' + (seen.right.glow - seen.scrolled.glow).toFixed(2));
        expect(seen.pressed.glow - seen.right.glow > 4, 'a press lights it up by only ' + (seen.pressed.glow - seen.right.glow).toFixed(2));
        expect(seen.pressed.size[1] - seen.scrolled.size[1] > 1, 'a press does not flex the bar');
        expect(gone('after', 'scrolled') < 2 && Math.abs(seen.after.size[1] - seen.scrolled.size[1]) < .01, 'the bar does not go back to rest');
      });
      await style(page, 'ink', '');
      await kit.axe('light');
      await kit.close();
    }
  },

  async tones(browser) {
    const tools = await lab(browser), worst = { text: 99 }, jobs = [];
    for (const path of cfg.pages) for (const size of SIZES) jobs.push([path, size]);
    const one = async ([path, size]) => {
      const kit = await open(browser, path, { ...size, name: path.replace(/\W+/g, '-') }), { page } = kit;
      await kit.step('light over dark and dark over light', async () => {
        await page.waitForTimeout(300);
        await freeze(page);
        const far = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), stops = [...new Set([0, .12, .3, .55, .8, 1].map((v) => Math.round(v * far)))];
        for (const y of stops) {
          await page.evaluate((v) => { scrollTo(0, v); dispatchEvent(new Event('scroll')); }, y);
          await page.waitForTimeout(40);
          await calm(page);
          const bar = await rect(page), text = await inks(page);
          await style(page, 'ink', NO_INK);
          const got = await tools.measure(await kit.snap(), 'contrast', text);
          await style(page, 'ink', NO_HEADER);
          const behind = await tools.measure(await kit.snap(), 'lightness', bar);
          await style(page, 'ink', '');
          for (const g of got) {
            expect(g.worst >= 4.5, 'at ' + y + ' "' + g.name + '" has a contrast of only ' + g.worst.toFixed(2));
            worst.text = Math.min(worst.text, g.worst);
          }
          const lit = got.find((g) => g.on).ink > 50;
          expect(lit ? behind < 60 : behind > 40, 'at ' + y + ' the text is ' + (lit ? 'light' : 'dark') + ' over a ' + (behind > 50 ? 'light' : 'dark') + ' part of the page (' + behind.toFixed() + ')');
        }
      });
      await kit.close();
    };
    await Promise.all([0, 1].map(async () => { while (jobs.length) await one(jobs.shift()); }));
    out.data.contrast = +worst.text.toFixed(2);
    const kit = await open(browser, cfg.pages[0], SIZES[1]);
    await kit.axe('tones');
    await kit.close();
  },

  async edge(browser) {
    const tools = await lab(browser);
    for (const size of SIZES) {
      const kit = await open(browser, 'privacy/', size), { page } = kit, sum = { bar: [0, 0], near: [0, 0], far: [0, 0], beside: [0, 0] };
      await kit.step('text softens on its way under the bar', async () => {
        await page.waitForTimeout(300);
        await freeze(page);
        for (let s = 300; s < 900; s += 53) {
          await page.evaluate((v) => { scrollTo(0, v); dispatchEvent(new Event('scroll')); }, s);
          await page.waitForTimeout(30);
          await calm(page);
          const [x, y, w, h] = await rect(page), areas = { bar: [x + 30, y + 8, w - 60, h - 16], ...(size.width < 600 ? { near: [x - 24, y + 8, 22, h - 16], far: [20, y - 38, size.width - 40, 24], beside: [20, y, x - 100, h] } : { near: [x + 30, y + h + 1, w - 60, 9], far: [x + 30, y + h + 34, w - 60, 24] }) };
          await style(page, 'ink', NO_INK);
          const now = await kit.snap(160);
          await style(page, 'ink', NO_HEADER);
          const bare = await kit.snap(160);
          for (const n in areas) { sum[n][0] += await tools.measure(now, 'detail', areas[n]); sum[n][1] += await tools.measure(bare, 'detail', areas[n]); }
        }
        const left = Object.fromEntries(Object.entries(sum).filter(([, [, b]]) => b).map(([n, [a, b]]) => [n, a / b]));
        out.data['edge' + size.width] = left;
        expect(left.bar < .2, 'the text keeps ' + (left.bar * 100).toFixed() + '% of its detail under the bar');
        expect(left.near < (size.width < 600 ? .5 : .8), 'the text keeps ' + (left.near * 100).toFixed() + '% of its detail next to the bar');
        expect(left.far > .97, 'the text loses detail far from the bar: ' + (left.far * 100).toFixed() + '% left');
        expect(size.width > 600 || left.beside > .97, 'the phone\'s bar takes detail from the line beside it: ' + (left.beside * 100).toFixed() + '% left');
      });
      await style(page, 'ink', '');
      await kit.axe('edge');
      await kit.step('the soft edge leaves every plain part of a page in its colour', async () => {
        const seen = out.data['plain' + size.width] = {}, off = [];
        for (const [path, places] of [['about/', [40, 90, 360, 900]], ['programmes/', [270, 360, 450]], ['#letter-title', size.width < 600 ? [180, 1100, 1920] : [180, 540, 900]]]) {
          await page.goto(cfg.base + path);
          await page.waitForTimeout(300);
          await freeze(page);
          const [, y, , h] = await rect(page), from = await page.evaluate(() => { const p = document.querySelector('.page'); return p ? Math.round(p.getBoundingClientRect().top + scrollY) : 0; });
          for (const s of places) {
            await page.evaluate((v) => { scrollTo(0, v); dispatchEvent(new Event('scroll')); }, from + s);
            await page.waitForTimeout(30);
            await calm(page);
            const see = async (hidden) => { await style(page, 'ink', hidden + '{visibility:hidden!important}'); return kit.snap(); };
            const { plain, worst, at } = await tools.stain(await see('header>:not(.edge),header>:not(.edge) *'), await see('header,header *'), size.width < 600 ? [0, size.height - 96, size.width, 96] : [0, 0, size.width, y + h + 32]);
            seen[path + s] = [plain, worst];
            expect(plain > 40, 'only ' + plain + ' plain places on ' + path + ' at ' + s);
            if (worst > 5) off.push('by ' + worst + ' of 255 on ' + path + ' scrolled by ' + s + ' (at ' + at + ')');
            await style(page, 'ink', '');
          }
        }
        expect(!off.length, 'the soft edge changes the plain page ' + off.join(', '));
      });
      await kit.close();
    }
  },

  async menu(browser) {
    const parts = () => {
      const glass = document.querySelector('.hold>.glass'), box = document.querySelector('.menu-box'), hold = document.querySelector('.hold'), of = (e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; };
      const s = getComputedStyle(glass), b = getComputedStyle(box), up = !!hold.offsetWidth;
      return {
        shape: of(glass), bar: of(up ? hold : document.querySelector('header')), box: of(box), up, thick: +s.getPropertyValue('--thick'),
        corners: (up ? [s.borderTopLeftRadius, s.borderTopRightRadius] : [s.borderBottomLeftRadius, s.borderBottomRightRadius]).map((v) => parseFloat(v)), words: b.clipPath, own: b.backgroundColor !== 'rgba(0, 0, 0, 0)' || b.backdropFilter !== 'none' || b.boxShadow !== 'none',
      };
    };
    const far = (s, b = s.shape) => (s.up ? -b[1] : b[1] + b[3]), root = (s, b = s.shape) => (s.up ? b[1] + b[3] : b[1]);
    const shown = (s) => {
      const [top = 0, right = top, bottom = top, left = right] = ((s.words.match(/inset\(([^)]*?)(?: round|\))/) || [0, ''])[1].match(/-?[\d.]+/g) || []).map(Number);
      return { none: top + bottom >= s.box[3], far: far(s, [s.box[0], s.box[1] + top, s.box[2], s.box[3] - top - bottom]), left: s.box[0] + left, right: s.box[0] + s.box[2] - right };
    };
    for (const [path, name, size] of [['about/', 'page', SIZES[1]], ['ar/about/', 'mirrored', SIZES[1]], ['', 'film', SIZES[1]], ['opportunities/', 'mild', SIZES[1]], ['about/', 'tablet', TABLET], ['ar/about/', 'tablet-mirrored', TABLET], ['', 'tablet-film', TABLET], ['opportunities/', 'tablet-mild', TABLET]]) {
      const quick = !name.endsWith('mild'), kit = await open(browser, path, { ...size, name, context: { reducedMotion: quick ? 'no-preference' : 'reduce' } }), { page } = kit;
      if (!path) await kit.film(); else await page.waitForTimeout(600);
      if (path) await page.evaluate(() => scrollTo(0, 300));
      await freeze(page);
      await calm(page);
      await kit.step(quick ? 'the menu grows out of the bar as one shape' : 'the menu is there at once with reduced motion', async () => {
        const slim = await page.evaluate(parts), seen = [];
        await page.evaluate(() => (document.querySelector('.menu').open = true));
        await drawn(kit);
        for (let i = 0; i < (quick ? 90 : 3); i++) { await page.evaluate(() => pass(16)); seen.push(await page.evaluate(parts)); }
        const last = seen[seen.length - 1], full = far(last, last.box), wide = last.up ? last.box : last.bar;
        expect(last.up === (size === SIZES[1]), 'the menu is on the wrong side of the screen');
        expect(!last.own, 'the menu is a second panel with its own background');
        expect(Math.abs(far(last) - full) < 1.5 && Math.abs(root(last) - root(last, last.bar)) < .5 && Math.abs(last.shape[2] - wide[2]) < .5 && Math.abs(last.shape[0] - wide[0]) < .5, 'the open menu and the bar are not one shape: ' + JSON.stringify([last.shape, last.bar, last.box]));
        expect(last.thick === 1 && slim.thick === 0, 'the menu is not thicker than the slim bar');
        if (!quick) return expect(Math.abs(far(seen[0]) - full) < 1.5 && Math.abs(seen[0].shape[2] - last.shape[2]) < .5, 'the menu still grows with reduced motion');
        const most = full - far(slim), growing = seen.filter((s) => far(s) > far(slim) + 1 && far(s) < full - 1), away = path.startsWith('ar') ? 1 : 0;
        expect(growing.length > 6, 'the menu is there after only ' + growing.length + ' steps');
        expect(growing.every((s, i) => !i || far(s) >= far(growing[i - 1]) - .5 || far(s) > full - most * .03), 'the menu does not grow steadily');
        expect(Math.max(...seen.map((s) => far(s))) < full + most * .04, 'the menu overshoots by ' + (Math.max(...seen.map((s) => far(s))) - full).toFixed(1) + 'px');
        expect(growing.filter((s) => s.corners[away] > s.corners[1 - away] + 20).length > 3, 'the menu does not grow from the side of its button');
        const outside = seen.map((s) => { const w = shown(s); return w.none ? 0 : Math.max(w.far - far(s), s.shape[0] - w.left, w.right - s.shape[0] - s.shape[2]); });
        expect(Math.max(...outside) < 1.5, `${outside.filter((v) => v >= 1.5).length} steps show up to ${Math.max(...outside).toFixed()}px of the menu without glass behind it`);
        await kit.shot('glass-menu');
        await kit.axe('menu');
        await page.evaluate(() => (document.querySelector('.menu').open = false));
        await drawn(kit);
        await page.evaluate(() => pass(1500));
        const shut = await page.evaluate(parts);
        expect(Math.abs(shut.shape[3] - slim.shape[3]) < .5 && Math.abs(shut.shape[2] - slim.shape[2]) < .5 && shut.thick === 0, 'the closed menu does not go back into the bar');
      });
      await kit.close();
    }
    for (const size of [TABLET, SIZES[1]]) {
      const tools = await lab(browser), kit = await open(browser, 'programmes/', { ...size, name: 'scrolling' }), { page } = kit;
      if (size === TABLET) await kit.step('the open menu draws a line under the page you are on', async () => {
        await page.evaluate(() => (document.querySelector('.menu').open = true));
        await page.waitForTimeout(900);
        const marked = await page.$$eval('.menu-box>a', (all) => all.filter((a) => getComputedStyle(a).textDecorationLine === 'underline').map((a) => a.textContent.trim()));
        await kit.shot('glass-menu-here');
        await page.evaluate(() => (document.querySelector('.menu').open = false));
        expect(marked.join() === 'What we do', 'a line is under ' + (marked.join(', ') || 'nothing'));
      });
      await kit.step('opened in the middle of scrolling, the menu is light or dark like the page behind it', async () => {
        await page.waitForTimeout(300);
        await freeze(page);
        for (const y of [700, 0]) {
          await calm(page);
          await page.evaluate((v) => { scrollTo(0, v); document.querySelector('.menu').open = true; }, y);
          await drawn(kit);
          await calm(page);
          const tone = await page.evaluate(() => document.documentElement.dataset.tone || 'light');
          await kit.shot('glass-menu-' + y);
          await style(page, 'ink', NO_HEADER);
          const behind = await tools.measure(await kit.snap(), 'lightness', await page.evaluate(() => { const e = document.querySelector('.hold'), b = (e.offsetWidth ? e : document.querySelector('header')).getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; }));
          await style(page, 'ink', '');
          expect(tone === (behind > 50 ? 'light' : 'dark'), 'opened at ' + y + ' the menu is ' + tone + ' over a part of the page with the lightness ' + behind.toFixed());
          await page.evaluate(() => (document.querySelector('.menu').open = false));
          await drawn(kit);
        }
      });
      await kit.close();
    }
  },

  async places(browser) {
    const here = () => {
      const bar = document.querySelector('header'), of = (e) => e.getBoundingClientRect(), shown = (q) => [...bar.querySelectorAll(q)].filter((e) => e.checkVisibility()), name = document.createRange();
      name.selectNodeContents(bar.querySelector('.brand').lastChild);
      const words = of(name), links = shown('.nav a').map(of), globe = shown('.langs-bar summary svg').map(of)[0], ends = shown('.menu>summary svg,.langs-bar summary svg,.langs-bar summary span:not(.sr-only)').map(of);
      if (bar.querySelector('.hold').offsetWidth) { const last = document.createRange(); last.selectNodeContents(bar.querySelector('.menu>summary').firstChild); ends.push(of(last)); }
      return {
        lines: name.getClientRects().length, 'the start of the name': words.left, 'the end of the last word or sign': ends[ends.length - 1].right,
        ...(links.length && { 'the room before the links, less the room after them': links[0].left - words.right - (globe.left - links[links.length - 1].right), 'the gap between two links': links[1].left - links[0].right }),
      };
    };
    const design = { 1440: [162.5, 1362.75, -153.3, 34.8], 1024: [124.3, 969.1, -152.3, 24.7], 820: [94.4, 790], 390: [82.4, 359], 344: [82.4, 313] };
    for (const width in design) {
      const kit = await open(browser, '', { width: +width, height: 844, name: 'places-' });
      await kit.step('the words in the bar keep the places the home page gives them', async () => {
        const { lines, ...found } = await kit.page.evaluate(here);
        expect(lines === 1, 'the name breaks');
        expect(Object.keys(found).length === design[width].length, 'the bar shows ' + Object.keys(found).join(', '));
        Object.entries(found).forEach(([what, is], i) => expect(Math.abs(is - design[width][i]) < 1.5, `${what} is at ${is.toFixed(1)}, not at ${design[width][i]}`));
      });
      await kit.close();
    }
    for (const path of ['ru/about/', 'ar/about/', 'fr/about/']) {
      const kit = await open(browser, path, { width: 344, height: 844, name: 'places-' });
      await kit.step('the name stays on one line on a narrow phone', async () => expect((await kit.page.evaluate(here)).lines === 1, 'the name breaks'));
      await kit.close();
    }
  },

  async single(browser) {
    const glasses = () => {
      const list = [];
      for (const e of document.querySelectorAll('body *')) {
        const s = getComputedStyle(e);
        if (s.backdropFilter === 'none' || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
        const b = e.getBoundingClientRect();
        if (b.width && b.height) list.push({ name: e.className, host: e.parentNode.className, box: [b.left, b.top, b.right, b.bottom].map(Math.round), inner: !!e.parentElement.closest('.glass') });
      }
      return list;
    };
    const pages = [['', 'about/', false], ['', 'start/', false], ['', 'team/', false], [cfg.tray, 'opportunities/', true]];
    const jobs = pages.flatMap((p) => [...SIZES, { width: 1024, height: 505 }].map((size) => [p, size]));
    const one = async ([[other, path, tray], size]) => {
      const kit = await open(browser, path, { ...size, name: path, init: other ? async ({ page }) => { page.goto = ((go) => (u) => go.call(page, u.replace(cfg.base, other)))(page.goto); } : null }), { page } = kit;
      await kit.step('one glass on each control and never one on another', async () => {
        await page.waitForTimeout(400);
        if (tray) { await page.locator('[data-save]').first().click(); await page.waitForTimeout(600); }
        for (const open of ['', '.langs-bar', '.menu', '.menu .langs-box']) {
          if (open) { const there = await page.evaluate((q) => { const d = document.querySelector(q); if (!d || !d.parentElement.checkVisibility() || !d.querySelector('summary').checkVisibility()) return false; if (q !== '.menu .langs-box') document.querySelectorAll('header details[open]').forEach((x) => (x.open = false)); d.open = true; return true; }, open); if (!there) continue; }
          await rest(kit, size.height);
          const list = await page.evaluate(glasses), panes = list.filter((g) => g.name === 'glass'), where = (open || 'closed') + ': ';
          expect(list.every((g) => g.name === 'glass' || g.name === 'edge'), where + 'glass outside the shared one: ' + JSON.stringify(list.filter((g) => g.name !== 'glass' && g.name !== 'edge')));
          expect(panes.length >= 1 && panes.every((g) => /^(hold|langs langs-bar|tray.*)$/.test(g.host) && !g.inner), where + 'glass on something else than the bar, its language list and the tray: ' + JSON.stringify(panes));
          for (const a of panes) for (const b of panes) if (a !== b) expect(a.box[2] <= b.box[0] || b.box[2] <= a.box[0] || a.box[3] <= b.box[1] || b.box[3] <= a.box[1], where + 'glass on glass: ' + JSON.stringify([a, b]));
        }
      });
      await kit.close();
    };
    await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
    const kit = await open(browser, 'team/', SIZES[0]);
    await kit.axe('single');
    await kit.close();
  },

  async solid(browser) {
    const tools = await lab(browser), modes = { forced: { forcedColors: 'active' }, contrast: { contrast: 'more' }, opaque: {} };
    const jobs = [];
    for (const mode in modes) for (const size of SIZES) for (const path of ['', '#opportunity', 'programmes/']) jobs.push([mode, size, path]);
    const one = async ([mode, size, path]) => {
      const kit = await open(browser, path, {
        ...size, name: mode + '-' + (path.replace(/\W/g, '') || 'film') + '-', context: modes[mode],
        init: mode === 'opaque' ? async ({ ctx, page }) => { await (await ctx.newCDPSession(page)).send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }] }); } : null,
      }), { page } = kit;
      await kit.step('the bar is solid with a border', async () => {
        if (path === 'programmes/') await rest(kit); else await kit.film();
        if (size.width < 600) await page.evaluate(() => (document.querySelector('.menu').open = true));
        await rest(kit, size.height);
        const e = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('header .glass') || document.querySelector('header')); return { filter: s.backdropFilter, border: parseFloat(s.borderTopWidth), edge: s.borderTopColor, ground: s.backgroundColor }; });
        const text = await inks(page), [x, y, w] = await rect(page), high = size.width < 600 ? 420 : 130;
        await style(page, 'ink', NO_INK + NO_SUN);
        const uneven = await tools.measure(await kit.snap(high), 'spread', [x + 8, y + 30, w - 16, (size.width < 600 ? 300 : 20)]);
        await style(page, 'ink', NO_INK);
        const picture = await kit.snap(high);
        expect(uneven <= 1, 'something shows through the bar: its colour varies by ' + uneven);
        expect(e.filter === 'none' && !/, 0?\.?\d*\)$/.test(e.ground.startsWith('rgba') ? e.ground : ''), 'the bar is not solid: ' + JSON.stringify(e));
        expect(e.border >= 1 && e.edge !== e.ground, 'the bar has no border: ' + JSON.stringify(e));
        for (const g of await tools.measure(picture, 'contrast', text)) expect(g.worst >= 7, '"' + g.name + '" has a contrast of only ' + g.worst.toFixed(2));
        await style(page, 'ink', '');
        if (size.width < 600 && path !== '') await kit.shot('glass-solid');
      });
      await kit.close();
    };
    await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
    const kit = await open(browser, 'about/', { ...SIZES[1], context: { contrast: 'more' } });
    await kit.axe('solid');
    await kit.close();
  },

  async elsewhere(browser) {
    const tools = await lab(browser), PLAIN = () => Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
    for (const size of SIZES) {
      const kit = await open(browser, 'about/', { ...size, scripts: [PLAIN] }), { page } = kit;
      await kit.step('a browser without bending still gets a blur', async () => {
        let now = 0, bare = 0;
        for (const s of [420, 480, 540, 600, 660]) {
          await page.evaluate((v) => scrollTo(0, v), s);
          await rest(kit);
          const filter = await page.evaluate(() => getComputedStyle(document.querySelector('header .glass')).backdropFilter);
          expect(/^blur\([1-9]/.test(filter), 'the bar has the filter ' + filter);
          const [x, y, w, h] = await rect(page), middle = [x + 30, y + 8, w - 60, h - 16];
          await style(page, 'ink', NO_INK + NO_SUN);
          now += await tools.measure(await kit.snap(), 'detail', middle);
          await style(page, 'ink', NO_HEADER);
          bare += await tools.measure(await kit.snap(), 'detail', middle);
          await style(page, 'ink', '');
        }
        expect(bare > .5 && now / bare < .2, 'the text keeps ' + (now / bare * 100).toFixed() + '% of its detail under the bar');
        await style(page, 'ink', '');
      });
      await kit.axe('elsewhere');
      await kit.close();
    }
  },

  async trips(browser) {
    const tools = await lab(browser), jobs = [], every = cfg.every || 50;
    out.data.trips = {};
    for (const size of SIZES) for (const [from, key] of [...TRIPS, ['opportunity', 'ArrowDown'], ['page', 'ArrowUp']]) jobs.push([size, from, key]);
    const one = async ([size, from, key]) => {
      const name = (from || 'hero') + '-' + key + '-', kit = await open(browser, from === 'page' ? '#opportunity' : from && '#' + from, { ...size, name }), { page } = kit;
      await kit.step('header text stays readable at every step', async () => {
        await kit.film();
        if (from === 'page') { await page.keyboard.press('ArrowDown'); await page.waitForFunction(() => document.documentElement.classList.contains('below')); await page.waitForTimeout(700); }
        await freeze(page);
        await page.keyboard.press(key);
        const line = [];
        let worst = { worst: 99 }, plain = 99, wrong = 0, longest = 0, steps = 0, left = 1;
        for (; left && steps * every < 6000; steps++) {
          left = await page.evaluate((ms) => pass(ms, ms), every);
          const text = await inks(page), bar = await rect(page);
          await style(page, 'ink', NO_INK);
          const got = await tools.measure(await kit.snap(), 'contrast', text);
          await style(page, 'ink', NO_HEADER);
          const behind = await around(kit, tools, bar);
          await style(page, 'ink', '');
          for (const g of got) if (g.on || size.width > 600) { if (g.worst < worst.worst) worst = { ...g, step: steps, behind: Math.round(behind) }; } else plain = Math.min(plain, g.worst);
          line.push(+Math.min(...got.map((g) => g.worst)).toFixed(2));
          wrong = (got.find((g) => g.on).ink > 50 ? behind > 60 : behind < 40) ? wrong + 1 : 0;
          longest = Math.max(longest, wrong);
        }
        out.data.trips[name + size.width] = { steps, worst: +worst.worst.toFixed(2), at: worst.step, behind: worst.behind, plain: +plain.toFixed(2), line };
        expect(steps > 8, 'the trip took only ' + steps + ' steps');
        expect(worst.worst >= 4.5, '"' + worst.name + '" drops to a contrast of ' + worst.worst.toFixed(2) + ' at step ' + worst.step);
        expect(plain >= 3, 'the name over the bare picture drops to a contrast of ' + plain.toFixed(2));
        expect(longest * every <= 350, 'the bar keeps the wrong tone for ' + longest * every + ' ms');
      });
      await kit.close();
    };
    await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
    const kit = await open(browser, 'about/', SIZES[0]);
    await kit.axe('trips');
    await kit.close();
  },

  async along(browser) {
    const tools = await lab(browser), jobs = [];
    const places = [...Array(37)].map((_, i) => i * .07).concat([...Array(13)].map((_, i) => 1.04 + i * .01), [2.3, 2.35, 2.38, 2.4, 2.42, 2.44, 2.46, 2.48, 2.5]).sort((a, b) => a - b);
    for (const size of SIZES) for (const half of [0, 1]) jobs.push([size, places.filter((_, i) => i % 2 === half)]);
    out.data.along = {};
    const one = async ([size, list]) => {
      const kit = await open(browser, '', { ...size, name: 'along-' }), { page } = kit;
      await kit.step('the bar has the tone of the film wherever the scrollbar holds it', async () => {
        await kit.film();
        await freeze(page);
        await page.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
        let worst = 99;
        for (const p of list) {
          await page.evaluate((v) => { const s = document.querySelector('.stage'); scrollTo(0, Math.round(s.parentNode.offsetTop + v * s.offsetHeight)); dispatchEvent(new Event('scroll')); }, p);
          for (let i = 0, still = 0; i < 80 && still < 4; i++) { await page.waitForTimeout(i < 3 ? 40 : 20); still = await page.evaluate(() => pass(100, 50)) ? 0 : still + 1; }
          const text = await inks(page), bar = await rect(page);
          await style(page, 'ink', NO_INK);
          const got = await tools.measure(await kit.snap(), 'contrast', text);
          await style(page, 'ink', NO_HEADER);
          const behind = await around(kit, tools, bar), lit = got.find((g) => g.on).ink > 50;
          await style(page, 'ink', '');
          for (const g of got) { worst = Math.min(worst, g.worst); expect(g.worst >= (g.on || size.width > 600 ? 4.5 : 3), 'at ' + p.toFixed(2) + ' "' + g.name + '" has a contrast of only ' + g.worst.toFixed(2)); }
          const both = await page.evaluate(([, y, , h]) => { const top = document.querySelector('.page').getBoundingClientRect().top; return top > 0 && top < y + h + 20; }, bar);
          expect(both || (lit ? behind < 60 : behind > 40), 'at ' + p.toFixed(2) + ' the text is ' + (lit ? 'light' : 'dark') + ' over a ' + (behind > 50 ? 'light' : 'dark') + ' picture (' + behind.toFixed() + ')');
        }
        out.data.along[size.width] = Math.min(out.data.along[size.width] || 99, +worst.toFixed(2));
      });
      if (list[0] < .1) await kit.axe('along');
      await kit.close();
    };
    await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
  },

  async handover(browser) {
    const tools = await lab(browser);
    for (const size of SIZES) {
      const kit = await open(browser, '#opportunity', { ...size, name: 'handover-', scripts: [RAMP] }), { page } = kit;
      await kit.step('the bending ramps out of the film and into the page', async () => {
        await kit.film();
        const LOW = 40, STEP = 2, [x, y, w, tall] = await rect(page);
        await style(page, 'ink', NO_INK + NO_TINT + '.page{background:linear-gradient(#000 ' + (y - LOW / STEP) + 'px,#fff ' + (y + (255 - LOW) / STEP) + 'px) 0 var(--still)/100% 100vh no-repeat #fff!important}.page>*{opacity:0!important}.page::before{display:none!important}');
        await inside(page)((LOW - y * STEP) + ' + ' + STEP + ' * y');
        await rest(kit);
        await freeze(page);
        await calm(page);
        const middle = size.width > 600 ? x + w * .25 : x + w - 54;
        const read = async () => {
          const [, top, , h] = await rect(page), line = await tools.measure(await kit.snap(), 'gray', { rect: [middle - 4, top, 8, h], down: true });
          return (from, to) => Math.max(...line.filter(([at]) => at - top > from(h) && at - top < to(h)).map(([at, v]) => Math.abs((v - LOW) / STEP + y - at) * tall / h));
        };
        for (const [key, way] of [['ArrowDown', 'down'], ['ArrowUp', 'back']]) {
          const seen = [];
          await page.keyboard.press(key);
          for (let i = 0, left = 1; i < 110 && left; i++) {
            left = await page.evaluate(() => {
              const more = pass(1000 / 60), paper = document.querySelector('.page');
              paper.style.setProperty('--still', -paper.getBoundingClientRect().top + 'px');
              return more;
            });
            seen.push(await read());
          }
          const rim = (from, to) => seen.map((moved) => moved(from, to));
          const upper = rim(() => 1, () => 4), lower = rim((h) => h - 4, (h) => h - 1), still = Math.max(...rim((h) => h * .3, (h) => h * .7)), most = Math.max(...upper);
          out.data['handover-' + way + size.width] = upper.map((v) => +v.toFixed(1)).join(' ');
          expect(still < 1.5, way + ': the middle does not show what is behind it in its place: off by ' + still.toFixed(1) + 'px');
          expect(most > tall * .12 && upper[upper.length - 1] > most * .8, way + ': the rim does not bend before and after: ' + upper.map((v) => v.toFixed()).join(' '));
          expect(Math.min(...upper) < 1.5, way + ': the film and the page swap the glass while it still bends');
          for (const line of [upper, lower]) for (let i = 1; i < line.length; i++) expect(Math.abs(line[i] - line[i - 1]) < most * .4, way + ': the bending jumps from ' + line[i - 1].toFixed(1) + ' to ' + line[i].toFixed(1) + 'px in one frame');
        }
      });
      if (size.width > 600) { await style(page, 'ink', ''); await kit.axe('handover'); }
      await kit.close();
    }
    for (const size of SIZES) {
      const kit = await open(browser, '#opportunity', { ...size, name: 'night-' }), { page } = kit, tone = () => page.evaluate(() => document.documentElement.dataset.tone || 'light');
      await kit.step('the glass stays dark from the film into the night of the letter, and turns light with the dawn', async () => {
        await kit.film();
        await freeze(page);
        await calm(page);
        for (const key of ['ArrowDown', 'ArrowUp', 'ArrowDown']) {
          await page.keyboard.press(key);
          for (let i = 0, left = 1; i < 130 && left; i++) {
            left = await page.evaluate(() => pass(1000 / 60));
            if (await tone() === 'dark') continue;
            await style(page, 'ink', NO_HEADER);
            const under = size.width < 600 ? await tools.measure(await kit.snap(), 'lightness', await rect(page)) : 0;
            await style(page, 'ink', '');
            expect(under > 40, key + ': the glass turns light ' + i + ' frames into the move, over a dark picture and a dark page (' + under.toFixed() + ')');
          }
        }
        await page.evaluate(() => { const b = document.querySelector('.letter').getBoundingClientRect(); scrollTo(0, scrollY + b.bottom - 200); dispatchEvent(new Event('scroll')); });
        await page.waitForTimeout(60);
        await calm(page);
        expect(await tone() === 'light', 'the glass is still dark when the letter has reached the morning');
      });
      await kit.close();
    }
    for (const size of SIZES) {
      const kit = await open(browser, '#opportunity', { ...size, name: 'following-' }), { page } = kit;
      await kit.step('the glass turns light or dark as the edge of a light page passes, and the film beside it keeps its colour', async () => {
        await kit.film();
        await style(page, 'ground', '.page,.letter{background:#fff8ee!important}.letter::before,.page::before{display:none!important}');
        await freeze(page);
        await calm(page);
        for (const [key, to] of [['ArrowDown', 'light'], ['ArrowUp', 'dark']]) {
          let crossed = -1, turned = -1, veil = 0;
          await page.keyboard.press(key);
          for (let i = 0; i < 130 && turned < 0; i++) {
            await page.evaluate(() => pass(1000 / 60));
            const { top, tone } = await page.evaluate(() => ({ top: document.querySelector('.page').getBoundingClientRect().top, tone: document.documentElement.dataset.tone || 'light' })), [, y, , h] = await rect(page), half = y + h / 2;
            if (crossed < 0 && (to === 'light' ? top < half : top > half)) crossed = i;
            if (crossed >= 0 && tone === to) turned = i;
            const strip = size.width < 600 ? [0, y - 9, size.width, 6] : [0, 1, size.width, 6];
            if (top < strip[1] + (size.width < 600 ? 7 : 19) || top > half) continue;
            const shown = await tools.measure(await kit.snap(), 'lightness', strip);
            await style(page, 'ink', NO_HEADER);
            veil = Math.max(veil, shown - await tools.measure(await kit.snap(), 'lightness', strip));
            await style(page, 'ink', '');
          }
          out.data['following-' + to + size.width] = [turned - crossed, +veil.toFixed(1)];
          expect(turned >= 0 && turned - crossed <= 10, 'the glass turns ' + to + ' only ' + (turned - crossed) + ' frames after the edge of the page has passed its middle');
          expect(veil < 3, 'the film beside the glass becomes ' + veil.toFixed() + ' lighter on the way to ' + to);
          await calm(page);
        }
      });
      await kit.close();
    }
  },

  async letgo(browser) {
    for (const size of SIZES) {
      const kit = await open(browser, '#knowledge', { ...size, name: 'letgo-' }), { page } = kit;
      const state = () => page.evaluate(() => {
        const g = document.querySelector('header .glass') || document.querySelector('header'), filter = getComputedStyle(g).backdropFilter, id = (filter.match(/#(\w+)/) || [])[1];
        return { filter, tone: document.documentElement.dataset.tone || 'light', scale: id ? +document.getElementById(id).querySelector('feDisplacementMap').getAttribute('scale') : 0 };
      });
      await kit.step('the page takes the glass back when the film gives up', async () => {
        await kit.film();
        const before = await state();
        expect(before.filter === 'none', 'the film does not draw the glass: ' + before.filter);
        await style(page, 'long', '.scene .words{min-height:1400px!important}');
        await page.waitForFunction(() => !document.documentElement.classList.contains('film'), null, { timeout: 5000 });
        await frames(page, 55);
        const after = await state();
        expect(after.scale > size.width / 100 && after.filter !== 'none', 'the bar has no glass left: ' + JSON.stringify(after));
        for (const [q, tone] of [['.scene.opportunity', 'dark'], ['.scene.hero', 'light'], ['.foot', 'light']]) {
          await page.evaluate((s) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY), q);
          await frames(page, 40);
          const now = await state();
          out.data['letgo-' + q + size.width] = now.tone;
          if (q !== '.foot') expect(now.tone === tone, 'over ' + q + ' the bar is ' + now.tone);
        }
      });
      await style(page, 'long', '');
      if (size.width > 600) await kit.axe('letgo');
      await kit.close();
    }
  },

  async forming(browser) {
    const tools = await lab(browser);
    for (const size of SIZES) {
      const kit = await open(browser, 'about/', { ...size, name: 'forming-', scripts: [() => { window.hold(); }] }), { page } = kit;
      await kit.step('the bar forms by bending more and more', async () => {
        const LOW = 40, STEP = 2;
        await page.waitForTimeout(300);
        const [x, y, w, h] = await rect(page), seen = [];
        await style(page, 'ink', NO_INK + NO_TINT);
        await under(page)('', { low: y, high: y + (255 - LOW) / STEP, way: 'to bottom', LOW });
        await rest(kit);
        for (let i = 0; i < 40; i++) {
          await page.evaluate(() => pass(1000 / 60));
          const line = (await tools.measure(await kit.snap(), 'gray', { rect: [x + w * (size.width > 600 ? .25 : .5) - 4, y, 8, h], down: true })).map(([at, v]) => [at - y, (v - LOW) / STEP + y - at]);
          seen.push(Math.max(...line.filter(([d]) => d > 1 && d < 4).map(([, by]) => Math.abs(by))));
        }
        const most = seen[seen.length - 1];
        out.data['forming' + size.width] = seen.map((v) => +v.toFixed(1)).join(' ');
        expect(most > h * .12, 'the rim bends by only ' + most.toFixed(1) + 'px');
        expect(seen.filter((v) => v > most * .05 && v < most * .95).length > 6, 'the bending is there at once: ' + seen.slice(0, 12).map((v) => v.toFixed(1)).join(' '));
        expect(seen.every((v, i) => !i || v >= seen[i - 1] - .6), 'the bending does not grow steadily');
      });
      await kit.close();
    }
    const kit = await open(browser, 'opportunities/', { ...SIZES[0], name: 'tray-', init: async ({ page }) => { page.goto = ((go) => (u) => go.call(page, u.replace(cfg.base, cfg.tray)))(page.goto); } }), { page } = kit;
    await kit.step('the tray forms and withdraws the same way', async () => {
      await page.waitForTimeout(500);
      await freeze(page);
      await page.locator('[data-save]').first().evaluate((e) => e.click());
      await drawn(kit);
      const read = () => page.evaluate(() => { const g = document.querySelector('.tray .glass'); if (!g) return { form: 1, scale: 0 }; const id = g.style.backdropFilter.match(/#(\w+)/); return { form: +getComputedStyle(g).getPropertyValue('--form'), scale: id ? +document.getElementById(id[1]).querySelector('feDisplacementMap').getAttribute('scale') : 0 }; });
      const seen = [];
      for (let i = 0; i < 60; i++) { await page.evaluate(() => pass(1000 / 60)); seen.push(await read()); }
      const last = seen[59];
      out.data.tray = seen.map((s) => s.form.toFixed(2) + '/' + s.scale.toFixed(0)).join(' ');
      expect(last.form === 1 && last.scale > 20, 'the tray does not bend: ' + JSON.stringify(last));
      for (const k of ['form', 'scale']) expect(seen.filter((s) => s[k] > last[k] * .05 && s[k] < last[k] * .95).length > 6, 'the tray is there at once: ' + JSON.stringify(seen.slice(0, 6)));
    });
    await kit.axe('forming');
    await kit.close();
  },

  async cost(browser) {
    for (const size of SIZES) {
      const kit = await open(browser, '', { ...size, name: 'cost-', scripts: [COUNT] }), { page } = kit;
      await kit.step('a frame of the film costs no extra pass and reads nothing back', async () => {
        await kit.film();
        await page.waitForTimeout(500);
        await freeze(page);
        const most = { drawArrays: 0, whole: 0, strip: 0 };
        for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp']) {
          await page.keyboard.press(key);
          for (let left = 1, i = 0; left && i < 60; i++) {
            await page.evaluate(() => { for (const k in calls) calls[k] = 0; });
            left = await page.evaluate(() => pass(50, 50));
            const c = await page.evaluate(() => ({ ...calls }));
            for (const k in most) most[k] = Math.max(most[k], c[k]);
            expect(!c.readPixels && !c.getBufferSubData && !c.finish && !c.getImageData && !c.toDataURL, 'a frame reads pixels back: ' + JSON.stringify(c));
            expect(!c.elementsFromPoint, 'a frame of the film looks through the page: ' + JSON.stringify(c));
          }
        }
        out.data['draws' + size.width] = most;
        expect(most.whole === 1 && most.strip <= 1 && most.drawArrays <= 4, 'a frame takes more than the picture, its stars, the strip behind the bar and the bar: ' + JSON.stringify(most));
      });
      await kit.close();
    }
    for (const [path, y] of [['', 0], ['#opportunity', null], ['about/', 500]]) {
      const kit = await open(browser, path, { ...SIZES[0], name: 'idle-', scripts: [COUNT] }), { page } = kit;
      await kit.step('nothing runs while the page rests', async () => {
        if (path.includes('/')) await page.evaluate((v) => scrollTo(0, v), y); else await kit.film();
        await frames(page, 150);
        const before = await page.evaluate(() => calls.frames);
        await page.waitForTimeout(1200);
        const more = await page.evaluate((b) => calls.frames - b, before);
        expect(more <= 1, more + ' frames ran in 1.2 seconds of rest');
      });
      if (path === 'about/') await kit.axe('cost');
      await kit.close();
    }
  },
};

run(async (browser) => {
  const names = cfg.check ? cfg.check.split(',') : Object.keys(CHECKS);
  for (const n of names) await CHECKS[n](browser);
}, { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
