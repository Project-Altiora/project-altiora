import re
p='/home/user/project-altiora/tests/journey_browser.js'
s=open(p).read()

def cut(a,b,new):
    global s
    i=s.index(a); j=s.index(b,i)
    s=s[:i]+new+s[j:]

s=s.replace("const REST = [0, 1.35, 3.35, 6, 7.25];\n","const LETTER = 4;\n")

cut("const place = (page) =>","const LAYER = ","""const LOOK = () => {
  const root = document.documentElement, V = document.querySelector('.stage').offsetHeight, paper = document.querySelector('.page').getBoundingClientRect();
  const words = [...document.querySelectorAll('.scene .words')].map((w) => +getComputedStyle(w).opacity), lit = words.map((o, i) => (o > .5 ? i : -1)).filter((i) => i >= 0);
  const below = root.classList.contains('below'), hash = location.hash.slice(1);
  const stage = below ? 4 : lit.length === 1 && words[lit[0]] === 1 && words.every((o, i) => i === lit[0] || !o) && paper.top >= V && hash === ['', 'health', 'knowledge', 'opportunity'][lit[0]] ? lit[0] : -1;
  return { stage, words, paper: +(paper.top / V).toFixed(3), y: scrollY, hash, root: root.className, ...root.dataset };
};
const look = (page) => page.evaluate(LOOK);
""")

cut("const at = async (page, i, timeout = 20000) =>","const boxes = ","""const at = async (page, i, timeout = 20000) => {
  try {
    await page.waitForFunction(([look, i]) => new Function('return (' + look + ')()')().stage === i, [LOOK.toString(), i], { timeout });
  } catch (e) {
    throw new Error('stage ' + i + ' is not reached: ' + JSON.stringify([await look(page), page.errors]) + ' ' + e.stack);
  }
};
""")

cut("const stays = async (page, i, what) =>","const look = async (page) => {\n  const shot","""const stays = async (page, i, what) => {
  await at(page, i, 6000).catch(async () => assert.fail(`${what} should end at stage ${i}: ${JSON.stringify(await look(page))}`));
  for (let n = 0; n < 6; n++) {
    await page.waitForTimeout(150);
    const now = await look(page);
    assert.equal(now.stage, i, `${what} went on past stage ${i}: ${JSON.stringify(now)}`);
  }
};
""")
s=s.replace("const look = async (page) => {\n  const shot","const picture = async (page) => {\n  const shot")

cut("const fingers = async (page) =>","const record = ","""const fingers = async (page) => {
  const finger = await page.context().newCDPSession(page);
  const touch = (type, y, x = 195) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x, y }] });
  const swipe = async (from, to = from, pause = 0, x = 195, steps = 8) => {
    await touch('touchStart', from, x);
    for (let i = 1; i <= steps && to !== from; i++) {
      await touch('touchMove', from + (to - from) * i / steps, x);
      await page.waitForTimeout(14);
    }
    if (pause) await page.waitForTimeout(pause);
    await touch('touchEnd');
  };
  return Object.assign(swipe, { touch });
};
""")
cut("const record = (page) =>","const checks = {","""const record = (page) => page.evaluate((look) => {
  const seen = new Function('return (' + look + ')()');
  window.path = [];
  window.pushed = [];
  for (const n of ['wheel', 'keydown', 'touchmove', 'click']) addEventListener(n, () => pushed.push(performance.now()), { capture: true, passive: true });
  const tick = (now) => { path.push({ now: performance.now(), frame: now, ...seen() }); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}, LOOK.toString());
const recorded = (page) => page.evaluate(() => {
  const start = pushed[0], out = { start, path: path.filter((p) => p.now >= start - 60), pushed };
  path = [];
  pushed = [];
  return out;
});
const clock = (path) => {
  let time = 0;
  return path.map((p, i) => ({ ...p, time: (time += i ? Math.min(100, p.frame - path[i - 1].frame) : 0) }));
};

""")

cut("  async scrolling(browser) {","  async outside(browser) {","""  async scrolling(browser) {
    const page = await open(browser);
    const still = await boxes(page), rests = {};
    const settled = async () => {
      for (let n = 0, was = null; ; n++) {
        assert.ok(n < 12, 'the settled frame is not still');
        const now = await page.locator('.stage').screenshot();
        if (was && was.equals(now)) return now;
        was = now;
        await page.waitForTimeout(400);
      }
    };
    await page.mouse.move(640, 400);
    await at(page, 0);
    for (const [i, way] of [[1, 100], [2, 100], [3, 100], [2, -100], [1, -100], [0, -100]]) {
      await wheel(page, way);
      for (let n = 0; n < 4; n++) {
        await page.waitForTimeout(90);
        assert.equal(await boxes(page), still, 'text moved while the picture did');
      }
      await at(page, i);
      assert.equal(await boxes(page), still);
      if (i) assert.equal(await page.locator('.nav a[aria-current]').innerText(), copy.scenes ? copy.scenes[NAMES[i]].label : NAMES[i][0].toUpperCase() + NAMES[i].slice(1));
      if (i === 3) await loaded(page);
      if (i === 2) {
        const now = await settled();
        if (rests[i]) assert.ok(rests[i].equals(now), 'the same stage rests on another frame when it is reached from above');
        rests[i] = now;
      }
    }
    assert.equal(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), 0);
    assert.deepEqual(page.errors, []);
  },

  async gestures(browser) {
    const page = await quick(browser);
    await spin(page, 600, 60);
    await stays(page, 1, 'a hard spin');
    await flick(page, 90, .97);
    await stays(page, 2, 'a flick with a long tail');
    await wheel(page, 4, 1);
    await stays(page, 3, 'the smallest notch of a wheel');
    await flick(page, -120, .97);
    await stays(page, 2, 'a hard flick back');
    await wheel(page, -1, 3, 16);
    await stays(page, 1, 'three pixels of a trackpad');
    await wheel(page, -100, 1);
    await stays(page, 0, 'a notch back');
    await wheel(page, 1, 1);
    await stays(page, 0, 'one pixel of a resting finger');

    await wheel(page, 100, 2, 250);
    await stays(page, 2, 'two notches 250 ms apart');
    await wheel(page, -100, 2, 400);
    await stays(page, 0, 'two notches back');
    await turn(page, [[100, 0], [-100, 260]]);
    await stays(page, 0, 'a notch on and a notch back during the move');
    await turn(page, [[100, 0], [100, 250], [100, 500]]);
    await stays(page, 3, 'three notches in half a second');
    await turn(page, [[-100, 0], [-100, 260], [100, 520]]);
    await stays(page, 2, 'two notches back and one on');
    await turn(page, [[-100, 0], [100, 40]]);
    await stays(page, 2, 'a change of mind after 40 ms');

    await page.evaluate(() => {
      window.zoomed = null;
      addEventListener('wheel', (e) => { zoomed = e.defaultPrevented; }, { passive: true });
      dispatchEvent(new WheelEvent('wheel', { deltaY: 100, ctrlKey: true, cancelable: true, bubbles: true }));
    });
    assert.equal(await page.evaluate(() => zoomed), false, 'zooming with the wheel is blocked');
    await stays(page, 2, 'zooming');
    assert.deepEqual(page.errors, []);
  },

  async pace(browser) {
    const page = await quick(browser);
    await record(page);
    const change = ({ path }) => path.filter((p, i, all) => i && (p.words[0] < 1 || p.paper < 1 || p.root !== all[0].root));
    for (const [i, name, start] of [
      [1, 'a notch', () => wheel(page, 100, 1)], [2, 'a key', () => page.keyboard.press('PageDown')], [3, 'a notch', () => wheel(page, 100, 1)], [LETTER, 'a notch', () => wheel(page, 100, 1)],
      [3, 'a notch back', () => wheel(page, -100, 1)], [2, 'a key back', () => page.keyboard.press('PageUp')], [1, 'a notch back', () => wheel(page, -100, 1)], [0, 'a header link', () => page.locator('.brand').click()],
    ]) {
      await page.waitForTimeout(400);
      await loaded(page);
      await recorded(page);
      await start();
      await at(page, i);
      await page.waitForTimeout(150);
      const { start: pushed, path } = await recorded(page), film = clock(path), at0 = film.filter((p) => p.now <= pushed).pop() || film[0];
      const after = film.filter((p) => p.now > pushed), where = `${name} to stage ${i}: `;
      const moved = after.findIndex((p) => p.words.some((o, k) => o !== at0.words[k]) || p.paper !== at0.paper);
      assert.ok(moved >= 0 && moved <= 2, where + 'nothing changes in the first frames, but in frame ' + moved);
      const lit = after.find((p) => (i === LETTER ? p.paper <= .25 : p.words[i] >= .9)), rest = after.find((p) => p.stage === i);
      assert.ok(lit.time - at0.time < 650, `${where}the words are readable after ${lit.time - at0.time | 0} ms`);
      assert.ok(rest.time - at0.time < 1250, `${where}the picture rests after ${rest.time - at0.time | 0} ms`);
      assert.ok(after.every((p) => p.words.every((o, k) => k === i || o <= at0.words[k])), where + 'words of another stage show on the way');
    }

    for (const [name, gap] of [['a wheel turned steadily', 125], ['a wheel turned slowly', 210]]) {
      await at(page, 0);
      await page.waitForTimeout(400);
      await recorded(page);
      let done = false;
      const turning = wheel(page, 100, Math.ceil(7000 / gap), gap).then(() => { done = true; });
      await turning;
      const { path } = await recorded(page), steps = [];
      for (const p of path) if (p.stage >= 0 && p.stage !== (steps[steps.length - 1] || [0])[0]) steps.push([p.stage, p.now]);
      assert.ok(done && steps.length === 4 && steps.every(([i], k) => i === k + 1), `${name} for 7 s passes ${JSON.stringify(steps.map(([i]) => i))}`);
      for (let k = 1; k < 3; k++) assert.ok(steps[k][1] - steps[k - 1][1] > 700, `${name} gives ${steps[k][1] - steps[k - 1][1] | 0} ms to stop at stage ${k}`);
      await page.waitForTimeout(500);
      assert.ok((await look(page)).y > 100, name + ' does not go on through the page');
      await page.keyboard.press('Home');
      await at(page, 0);
    }
    for (const i of [1, 2, 3]) {
      await page.waitForTimeout(500);
      const cdp = page.cdp;
      for (let n = 0; n < 60 && (await look(page)).words[i] < .9; n++) {
        await cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 400, y: 300, deltaX: 0, deltaY: 100 });
        await page.waitForTimeout(100);
      }
      await stays(page, i, 'a steady wheel that stops once the words are there');
    }
    assert.deepEqual(page.errors, []);
  },

  async through(browser) {
    const page = await quick(browser, '#opportunity');
    await spin(page, 600, 50);
    await stays(page, LETTER, 'a hard spin at Opportunity');
    assert.equal((await look(page)).y, 0, 'a hard spin at Opportunity runs on into the letter');
    await page.evaluate(() => {
      window.held = 0;
      addEventListener('wheel', (e) => setTimeout(() => { if (e.defaultPrevented) held++; }), { passive: true });
    });
    const down = async (n) => {
      const from = (await look(page)).y;
      await wheel(page, 100, n);
      await page.waitForFunction((y) => scrollY === y, from + 100 * n, { timeout: 5000 }).catch(async () => assert.fail(`${n} notches of 100 px move the page by ${(await look(page)).y - from} px`));
    };
    await down(1);
    await down(3);
    await down(6);
    assert.equal(await page.evaluate(() => held), 0, 'the wheel is held below the film');
    await spin(page, -600, 40);
    await page.waitForFunction(() => scrollY === 0);
    await stays(page, LETTER, 'a hard spin up from inside the page');
    await wheel(page, -100, 1);
    await stays(page, 3, 'one notch up from the letter');
    await flick(page, 60, .95);
    await stays(page, LETTER, 'a flick down from Opportunity');
    await turn(page, [[-100, 0], [100, 220]]);
    await stays(page, LETTER, 'a notch up and down again at the letter');
    await turn(page, [[-100, 0], [-100, 280]]);
    await stays(page, 2, 'two notches up from the letter');

    await turn(page, [[100, 0], [100, 300], [100, 600], [100, 640], [100, 680]]);
    await page.waitForTimeout(900);
    const now = await look(page);
    assert.ok(now.stage === LETTER && now.y >= 100, 'a push at the letter while it still slides in does not scroll it: ' + JSON.stringify(now));
    assert.deepEqual(page.errors, []);
  },

""")

cut("  async outside(browser) {","  async waiting(browser) {","""  async outside(browser) {
    const own = await chromium.launch({ executablePath, ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    try {
      const page = await quick(own, '#knowledge');
      const by = (screens) => page.evaluate((n) => scrollBy(0, n * innerHeight), screens);
      await by(1);
      await stays(page, 3, 'a helper that scrolls one page on');
      await by(-1);
      await stays(page, 2, 'a helper that scrolls one page back');
      await page.evaluate(async () => { for (let i = 0; i < 20; i++) { scrollBy(0, -9); await new Promise(requestAnimationFrame); } });
      await stays(page, 1, 'a helper that scrolls in small steps');
      await page.evaluate(() => document.querySelector('.reach h2').scrollIntoView({ block: 'center' }));
      await at(page, LETTER);
      const found = await page.evaluate(() => { const b = document.querySelector('.reach h2').getBoundingClientRect(); return (b.top + b.bottom) / 2 / innerHeight; });
      assert.ok(found > .2 && found < .8, 'the words that find-in-page looks for are off the screen: ' + found.toFixed(2));
      await page.locator('.nav a[data-scene="knowledge"]').click();
      await at(page, 2);

      const bar = () => page.evaluate(() => ({ edge: (innerWidth + document.documentElement.clientWidth) / 2, thumb: (scrollY + innerHeight / 2) / document.documentElement.scrollHeight * innerHeight }));
      const { edge, thumb } = await bar();
      assert.ok(edge < 1100, 'no scrollbar to drag');
      await page.mouse.move(edge, thumb);
      await page.mouse.down();
      await page.mouse.move(edge, thumb - 26, { steps: 6 });
      await page.waitForTimeout(500);
      const dragged = await look(page);
      assert.ok(dragged.y < 1.5 * 640 && dragged.words[2] < 1, 'the scrollbar does not move the film: ' + JSON.stringify(dragged));
      await page.waitForTimeout(300);
      assert.deepEqual(await look(page), dragged, 'the film pulls the scrollbar away from the hand');
      await page.mouse.up();
      await page.mouse.move(400, 300);
      const let_go = await page.waitForFunction((look) => { const s = new Function('return (' + look + ')()')().stage; return s >= 0 && s < 2 && [s]; }, LOOK.toString(), { timeout: 5000 }).then((h) => h.jsonValue());
      await stays(page, let_go[0], 'letting go of the scrollbar');
      await page.keyboard.press('End');
      await page.waitForTimeout(400);
      assert.ok((await look(page)).y > 640, 'End does not reach the end of the page');
      await page.keyboard.press('Home');
      await stays(page, 0, 'Home');
      const low = await bar();
      await page.mouse.move(low.edge, low.thumb);
      await page.mouse.down();
      await page.mouse.move(low.edge, 600, { steps: 8 });
      await page.waitForTimeout(200);
      await page.mouse.up();
      await page.mouse.move(400, 300);
      await at(page, LETTER);
      assert.ok((await look(page)).y > 640, 'the scrollbar does not reach the page');
      assert.deepEqual(page.errors, []);
    } finally {
      await own.close();
    }
  },

  async swiping(browser) {
    const page = await quick(browser, '', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const swipe = await fingers(page);
    await swipe(760, 120);
    await stays(page, 1, 'a long swipe');
    await swipe(500, 430, 1200);
    await stays(page, 2, 'a short swipe with the finger left down');
    await swipe(200, 700);
    await stays(page, 1, 'a swipe back');
    await swipe(400, 418, 0, 195, 3);
    await stays(page, 0, 'the shortest real swipe');
    await swipe(500, 470, 0, 195, 24);
    await stays(page, 1, 'a slow short swipe');
    await swipe(500, 498, 60, 195, 2);
    await stays(page, 1, 'a finger that only rests');
    await page.locator('.scene.health .ways a').first().evaluate((a) => a.addEventListener('click', (e) => { e.preventDefault(); window.tapped = true; }));
    await page.locator('.scene.health .ways a').first().tap();
    assert.ok(await page.evaluate(() => window.tapped), 'a tap on a button is lost');

    await swipe.touch('touchStart', 600);
    for (let y = 590; y >= 400; y -= 10) { await swipe.touch('touchMove', y); await page.waitForTimeout(12); }
    const held = await look(page);
    await page.waitForTimeout(400);
    assert.deepEqual(await look(page), held, 'the film leaves a finger that rests on it');
    assert.ok(held.words[1] < 1, 'the film does not follow the finger');
    for (let y = 400; y <= 480; y += 10) { await swipe.touch('touchMove', y); await page.waitForTimeout(12); }
    await swipe.touch('touchEnd');
    await stays(page, 1, 'a finger that turned round before it let go');

    await swipe(700, 560);
    await page.waitForTimeout(80);
    await swipe(700, 560);
    await stays(page, 3, 'two swipes in a quarter of a second');
    await swipe(400, 560);
    await page.waitForTimeout(60);
    await swipe(560, 400);
    await stays(page, 3, 'a swipe back and on again during the move');
    await swipe(700, 300);
    await stays(page, LETTER, 'swiping on');
    await swipe(300, 700);
    await stays(page, 3, 'a swipe down on the letter');
    await swipe(700, 300);
    await stays(page, LETTER, 'back to the letter');
    await swipe(700, 200);
    await page.waitForTimeout(900);
    assert.ok((await look(page)).y > 84, 'the letter does not scroll under a finger');
    assert.deepEqual(page.errors, []);
  },

""")

s=s.replace("""      await page.waitForFunction((n) => {
        const scene = document.querySelector('.scene.' + n), image = scene.querySelector('.still img');
        return +scene.querySelector('.words').style.opacity === 1 && image.checkVisibility() && image.naturalWidth > 0;
      }, NAMES[i], { timeout: 4000 });
      await page.waitForTimeout(800);
    }
    open();
    await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
    assert.ok(Math.abs(await place(page) - REST[3]) < .002, 'the film took over somewhere else');
""","""      await page.waitForFunction((n) => +getComputedStyle(document.querySelector('.scene.' + n + ' .words')).opacity === 1, NAMES[i], { timeout: 1500 }).catch(() => assert.fail('the words of ' + NAMES[i] + ' wait for a picture'));
      await page.waitForFunction((n) => {
        const image = document.querySelector('.scene.' + n + ' .still img');
        return image.checkVisibility() && image.naturalWidth > 0;
      }, NAMES[i], { timeout: 4000 });
      await page.waitForTimeout(800);
    }
    open();
    await page.waitForFunction(() => document.querySelector('.picture').classList.contains('shown') && !document.documentElement.dataset.scene, null, { timeout: 45000 });
    assert.equal((await look(page)).stage, 3, 'the film took over somewhere else');
""")
s=s.replace("""        const scene = document.documentElement.dataset.scene, image = scene && document.querySelector('.scene.' + scene + ' .still img');
        if (image && !document.querySelector('.picture').classList.contains('shown') && !(image.complete && image.naturalWidth)) blank.push(scene);
""","""        const scene = document.documentElement.dataset.scene, image = scene && document.querySelector('.scene.' + scene + ' .still img');
        const sky = getComputedStyle(document.querySelector('.stage')).backgroundColor, night = scene === 'opportunity';
        if (image && !document.querySelector('.picture').classList.contains('shown') && !(image.complete && image.naturalWidth) && (sky === 'rgb(2, 2, 7)') !== night) blank.push(scene + ' on ' + sky);
""")
s=s.replace("'a stage was shown before its picture was there'","'the sky behind the words is not the one of their stage while its picture is on the way'")

cut("  async below(browser) {","  async blinking(browser) {","""  async below(browser) {
    for (const [narrow, options] of SCREENS) {
      const page = await watched(browser, options), where = ' at ' + options.viewport.width;
      let open;
      const gate = new Promise((go) => (open = go));
      await page.route(LAYER, async (r) => { if (!/\\/(person|sea|sky)[.-]/.test(r.request().url())) await gate; await r.continue(); });
      await page.goto(url);
      await page.evaluate(() => dispatchEvent(new Event('pointermove')));
      await shown(page);
      await page.keyboard.press('End');
      await page.waitForTimeout(400);
      assert.ok((await look(page)).y > options.viewport.height, 'End does not reach the end of the page' + where);
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(300);
      await page.keyboard.press('ArrowUp');
      await at(page, 3, 6000);
      const still = await page.evaluate(() => { const i = document.querySelector('.scene.opportunity .still img'); return i.checkVisibility() && i.naturalWidth > 0 && !document.querySelector('.picture').checkVisibility(); });
      assert.ok(still, 'coming back from below shows no picture of Opportunity' + where);
      open();
      await shown(page);
      await at(page, 3);
      assert.deepEqual(page.errors, []);
      await page.context().close();

      const other = await watched(browser, options);
      await other.route(LAYER, (r) => (/\\/(person|sea|sky|earth0)[.-]/.test(r.request().url()) ? r.continue() : undefined));
      await other.goto(url);
      await other.evaluate(() => dispatchEvent(new Event('pointermove')));
      await shown(other);
      await other.keyboard.press('Shift');
      await other.evaluate(() => document.querySelector('a[data-scene="opportunity"]').click());
      await at(other, 3, 8000);
      await shown(other);
      assert.deepEqual(other.errors, []);
      await other.context().close();
    }

    const page = await quick(browser);
    await page.keyboard.press('End');
    await page.waitForTimeout(300);
    const deep = await page.evaluate(() => { document.querySelector('.reach h2').scrollIntoView({ block: 'center' }); return scrollY; });
    await page.waitForTimeout(300);
    await record(page);
    await page.locator('.nav a[data-scene="health"]').click();
    await at(page, 1);
    const { path } = await recorded(page);
    assert.ok(path.every((p) => !p.words[0] && !p.words[2] && !p.words[3]), 'other stages show on the way up from the page');
    await page.goBack();
    await at(page, LETTER);
    await page.waitForTimeout(300);
    assert.ok(Math.abs((await look(page)).y - deep) < 2, `Back does not return to the place on the page: ${(await look(page)).y} instead of ${deep}`);
    await page.goForward();
    await at(page, 1);
    await page.goBack();
    await at(page, LETTER);
    await page.reload();
    await page.waitForTimeout(700);
    const again = await look(page);
    assert.ok(again.stage === LETTER && Math.abs(again.y - deep) < 2, `loading the page again loses the place: ${JSON.stringify(again)} instead of ${deep}`);
    await page.keyboard.press('Home');
    await at(page, 0);
    await page.keyboard.press('PageDown');
    await at(page, 1);
    await page.reload();
    await shown(page);
    await at(page, 1);
    assert.deepEqual(page.errors, []);
  },

""")

cut("  async travelling(browser) {","  async fits(browser) {","""  async travelling(browser) {
    for (const [i, name] of [[1, 'health'], [2, 'knowledge'], [3, 'opportunity']]) {
      const link = await open(browser, {}, '#' + name, false);
      await at(link, i, 5000);
      await link.evaluate(() => dispatchEvent(new Event('pointermove')));
      await link.waitForFunction(() => document.querySelector('.picture').classList.contains('shown'), null, { timeout: 45000 });
      const [first, later] = [await picture(link), await link.waitForTimeout(2500).then(() => picture(link))];
      assert.ok(first.every((v, j) => Math.abs(v - later[j]) < 9), name + ' opened before its pictures were ready');
      await link.context().close();
    }
    const page = await quick(browser, '#opportunity');
    await at(page, 3);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.tone), 'dark');
    await record(page);
    await page.locator('.nav a[data-scene="health"]').click();
    await at(page, 1);
    const { path, start } = await recorded(page), after = path.filter((p) => p.now > start), film = clock(after);
    assert.ok(after.every((p) => p.words[2] === 0 && p.words[0] === 0), 'text of a passed scene showed');
    assert.ok(after.every((p, i) => !i || (p.words[1] >= after[i - 1].words[1] && p.words[3] <= after[i - 1].words[3])), 'the way back turned round');
    assert.ok(film.find((p) => p.words[1] >= .9).time < 900, 'two stages back take ' + film.find((p) => p.words[1] >= .9).time + ' ms');
    assert.equal(await page.evaluate(() => location.hash), '#health');
    await page.goBack();
    await at(page, 3);
    await page.goForward();
    await at(page, 1);
    const long = await page.evaluate(() => history.length);
    await page.locator('.nav a[data-scene="opportunity"]').click();
    await page.waitForTimeout(150);
    await wheel(page, -40, 3);
    await stays(page, 2, 'a notch back on the way to Opportunity');
    await page.locator('.nav a[data-scene="opportunity"]').click();
    await page.waitForTimeout(120);
    await page.locator('.nav a[data-scene="health"]').click();
    await stays(page, 1, 'another link on the way');
    assert.equal(await page.evaluate(() => history.length), long + 3);
    await wheel(page, 100, 1);
    await at(page, 2);
    assert.deepEqual(await page.evaluate(() => [history.length, location.hash]), [long + 3, '#knowledge'], 'scrolling writes to the history');
    await page.locator('.brand').click();
    await at(page, 0);
    assert.equal(await page.evaluate(() => location.hash), '');
    assert.deepEqual(page.errors, []);
  },

  async keyboard(browser) {
    const page = await open(browser);
    for (const [name, i] of [['health', 1], ['knowledge', 2], ['opportunity', 3]]) {
      await page.locator('.scene.' + name + ' .words a').first().focus();
      await at(page, i);
    }
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('Home');
    await at(page, 0);
    for (const [key, i] of [['PageDown', 1], ['Space', 2], ['ArrowDown', 3], ['Shift+Space', 2], ['PageUp', 1], ['ArrowUp', 0], ['ArrowDown', 1]]) {
      await page.keyboard.press(key);
      await at(page, i);
    }
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(200);
    await page.keyboard.press('ArrowDown');
    await stays(page, 3, 'two keys in a fifth of a second');
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(150);
    await page.keyboard.press('ArrowDown');
    await stays(page, 3, 'a key back and one on during the move');
    await page.keyboard.press('Home');
    await at(page, 0);

    await record(page);
    for (let i = 0; i < 105; i++) {
      await page.keyboard.down('ArrowDown');
      await page.waitForTimeout(30);
    }
    await page.keyboard.up('ArrowDown');
    const { path } = await recorded(page), seen = [];
    for (const p of path) if (p.stage >= 0 && p.stage !== (seen[seen.length - 1] || [0])[0]) seen.push([p.stage, p.now]);
    assert.ok(seen.length >= 3 && seen.every(([i], k) => i === k + 1), 'a key held down passes ' + JSON.stringify(seen.map(([i]) => i)));
    for (let k = 1; k < seen.length; k++) assert.ok(seen[k][1] - seen[k - 1][1] > 600, 'a key held down gives ' + (seen[k][1] - seen[k - 1][1] | 0) + ' ms to stop');
    await page.keyboard.press('Home');
    await at(page, 0);
    assert.equal(await page.locator('h1').count(), 1);
    const small = await open(browser, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await small.locator('.menu > summary').tap();
    await small.keyboard.press('Escape');
    assert.equal(await small.locator('.menu').evaluate((m) => m.open), false);
    await small.locator('.menu > summary').tap();
    await small.locator('.menu-box a[data-scene="knowledge"]').tap();
    await at(small, 2);
    assert.equal(await small.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.deepEqual([...page.errors, ...small.errors], []);
  },

""")
open(p,'w').write(s)
