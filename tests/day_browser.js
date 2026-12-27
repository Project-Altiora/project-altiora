const { cfg, out, expect, visit, run } = require('./browser_kit');
const { all } = require('./page_checks');

const BARE = `*,*::before,*::after,*::placeholder,*::marker{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;animation:none!important;transition:none!important}
svg,.bar,.skip{visibility:hidden!important}`;

function lines() {
  const found = [], w = document.createTreeWalker(document.body, 4);
  while (w.nextNode()) {
    const n = w.currentNode, e = n.parentElement;
    if (!n.data.trim() || e.closest('script,style,template,option,svg,.sr-only,.skip,.bar,[disabled]') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const r = document.createRange();
    r.selectNodeContents(n);
    let solid = 1;
    for (let a = e; a; a = a.parentElement) solid *= +getComputedStyle(a).opacity;
    found.push({ text: n.data.trim().slice(0, 50), color: getComputedStyle(e).color, solid, boxes: [...r.getClientRects()].filter((b) => b.width > 2 && b.height > 2).map((b) => [b.x + scrollX, b.y + scrollY, b.width, b.height].map(Math.round)) });
  }
  return found;
}

async function weigh([data, lines]) {
  const image = new Image(), sheet = document.createElement('canvas');
  image.src = 'data:image/png;base64,' + data;
  await image.decode();
  [sheet.width, sheet.height] = [image.width, image.height];
  const pen = sheet.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  const light = (c) => c.map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((sum, v, k) => sum + v * [.2126, .7152, .0722][k], 0);
  return lines.map(({ text, color, solid, boxes }) => {
    const [r, g, b, a = 1] = color.match(/[\d.]+/g).map(Number), seen = [];
    for (const [x, y, w, h] of boxes) {
      if (x < 0 || y < 0 || x + w > image.width || y + h > image.height) continue;
      const d = pen.getImageData(x, y, w, h).data;
      for (let k = 0; k < d.length; k += 16) {
        const back = [d[k], d[k + 1], d[k + 2]], ink = [r, g, b].map((v, i) => back[i] + (v - back[i]) * a * solid), one = light(back), two = light(ink);
        seen.push((Math.max(one, two) + .05) / (Math.min(one, two) + .05));
      }
    }
    return [text, seen.sort((x, y) => x - y)[Math.floor(seen.length / 100)]];
  });
}

const shade = (list) => (page) => page.evaluate((list) => {
  const wide = document.documentElement.clientWidth;
  return list.map(([selector, at]) => {
    const e = document.querySelector(selector), b = e.getBoundingClientRect();
    return [Math.round(wide * .012), Math.round(b.top + scrollY + Math.max(2, Math.min(b.height - 3, b.height * at)))];
  });
}, list);

async function light(page, list) {
  const spots = await shade(list)(page), data = (await page.screenshot({ fullPage: true })).toString('base64');
  return page.evaluate(async ([data, spots]) => {
    const image = new Image(), sheet = document.createElement('canvas');
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    [sheet.width, sheet.height] = [image.width, image.height];
    const pen = sheet.getContext('2d', { willReadFrequently: true });
    pen.drawImage(image, 0, 0);
    return spots.map(([x, y]) => {
      const c = [...pen.getImageData(x, y, 1, 1).data].slice(0, 3).map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)), y1 = c[0] * .2126 + c[1] * .7152 + c[2] * .0722;
      return Math.round(y1 > .008856 ? 116 * Math.cbrt(y1) - 16 : 903.3 * y1);
    });
  }, [data, spots]);
}

const calm = { context: { deviceScaleFactor: 1, reducedMotion: 'reduce' } };

run(async (browser) => {
  for (const width of [1440, 390]) {
    const v = await visit(browser, { width, name: 'home', options: calm });
    await v.step('the home page goes from night to day to dusk', async () => {
      await v.page.goto(cfg.base + '/');
      await v.page.addStyleTag({ content: BARE });
      await v.page.waitForTimeout(400);
      const [space, night, late, dawn, day, noon, gold, dusk, deep] = await light(v.page, [['.opportunity', .02], ['.letter', 0], ['.letter', .3], ['.letter', width > 700 ? .75 : .82], ['.work', .5], ['.reach', .4], ['.team', .95], ['.dusk', .55], ['.foot', .97]]);
      const said = JSON.stringify({ space, night, late, dawn, day, noon, gold, dusk, deep });
      expect(Math.abs(space - night) <= 2 && night <= 3, 'the letter does not begin in the night the film ends in: ' + said);
      expect(night < late && late < 20 && dawn > 50 && dawn < 85, 'no dawn beside the letter: ' + said);
      expect(day > 94 && noon > 94, 'no day under the letter: ' + said);
      expect(gold > 88 && gold < noon && dusk > 45 && dusk < 80 && deep < 12, 'no dusk at the end: ' + said);
    });
    await v.step('the letter prints in ink', async () => {
      await v.page.goto(cfg.base + '/');
      await v.page.emulateMedia({ media: 'print', reducedMotion: 'reduce' });
      const inks = await v.page.evaluate(() => [...document.querySelectorAll('.letter h2,.letter h2 em')].map((e) => getComputedStyle(e).color.match(/\d+/g).map(Number)));
      expect(inks.length > 1 && inks.every((c) => c[0] + c[1] + c[2] < 200), 'the title of the letter prints in ' + JSON.stringify(inks));
      await v.page.emulateMedia({ media: null });
    });
    await v.axe('home');
    await v.close();
  }

  const jobs = [1440, 390].flatMap((width) => cfg.pages.map((path) => [path, width]));
  let measured = 0;
  await all(jobs, async ([path, width]) => {
    const v = await visit(browser, { width, name: path, options: calm, allowed: [[404, '/404.html'], [503, '/api/']] });
    await v.step('is easy to read', async () => {
      await v.page.goto(cfg.base + path);
      await v.page.evaluate(async () => { const all = document.documentElement.scrollHeight; for (let y = 0; y < all; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } scrollTo(0, 0); });
      await v.page.waitForLoadState('networkidle');
      const text = await v.page.evaluate(lines);
      await v.page.addStyleTag({ content: BARE });
      await v.page.waitForTimeout(150);
      const found = await v.page.evaluate(weigh, [(await v.page.screenshot({ fullPage: true })).toString('base64'), text]), low = found.filter(([, r]) => r < 4.5);
      measured += found.filter(([, r]) => r).length;
      expect(!low.length, low.slice(0, 6).map(([t, r]) => `"${t}" has ${r.toFixed(2)}:1`).join(', '));
    });
    await v.step('ends in dusk', async () => {
      const [before, first, last, foot] = await light(v.page, [[':is(main,.team):has(~.dusk)', .999], ['.dusk', 0], ['.dusk', .97], ['footer', .98]]);
      expect(first > 88 && last < 32 && foot < 14 && Math.abs(before - first) < 4, 'light before, first, last and in the footer: ' + JSON.stringify([before, first, last, foot]));
    });
    await v.step('rests', async () => {
      expect(!(await v.page.evaluate(() => document.getAnimations().length)), 'something moves by itself');
    });
    await v.close();
  });
  out.data.measured = measured;
});
