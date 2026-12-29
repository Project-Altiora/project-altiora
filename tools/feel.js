const { chromium } = require('playwright');
const { SIZES, GL } = require('./cam.js');
const fs = require('fs');
const [,, base, size = 'wide', label = 'run', only = ''] = process.argv;
const wait = (ms) => new Promise((go) => setTimeout(go, ms));
const NAMES = ['hero', 'health', 'knowledge', 'opportunity', 'letter'];

const RECORD = () => {
  const names = ['hero', 'health', 'knowledge', 'opportunity'];
  const R = (window.__rec = { rows: [], eye: [], events: [], drawn: 0, draws: 0, first: 0, prevented: 0, wheels: 0 });
  const proto = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
  let set = [], was = '';
  if (proto) {
    for (const n of ['uniform1f', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform1fv', 'uniform2fv', 'uniform3fv', 'uniform4fv']) {
      const f = proto[n];
      proto[n] = function (where, ...a) { set.push(a.map((v) => (typeof v === 'object' ? [...v].map((x) => +x.toFixed(2)).join(' ') : +(+v).toFixed(2))).join()); return f.call(this, where, ...a); };
    }
    const f = proto.drawArrays;
    proto.drawArrays = function (...a) {
      if (this.getParameter(this.VIEWPORT)[2] === this.canvas.width && set.length > 6) { const now = set.slice(-12).join('|'); if (now !== was) { was = now; R.drawn = performance.now(); } R.eye.push([performance.now(), ...set[2].split(/[ ,]/), ...set[3].split(/[ ,]/), ...set[5].split(/[ ,]/), ...set[6].split(/[ ,]/)].map(Number)); if (R.eye.length > 4000) R.eye.splice(0, 2000); }
      set = [];
      return f.apply(this, a);
    };
  }
  for (const n of ['wheel', 'touchstart', 'touchmove', 'touchend', 'keydown']) addEventListener(n, (e) => {
    R.events.push([n, performance.now()]);
    if (n === 'wheel') { R.wheels++; setTimeout(() => { if (e.defaultPrevented) R.prevented++; }); }
  }, { capture: true, passive: true });
  let seen = 0;
  const look = (t) => {
    const V = (document.querySelector('.stage') || document.documentElement).offsetHeight || innerHeight, paper = document.querySelector('.page');
    const o = names.map((n) => {
      const el = document.querySelector('.scene.' + n + ' .words');
      if (!el) return 0;
      let v = 1;
      for (let e = el; e && e !== document.body; e = e.parentElement) v *= +getComputedStyle(e).opacity;
      const s = getComputedStyle(el);
      return s.visibility === 'hidden' || s.display === 'none' ? 0 : v;
    });
    const canvas = document.querySelector('canvas.picture');
    R.rows.push([performance.now(), ...o, paper ? paper.getBoundingClientRect().top / V : 9, scrollY / V, R.drawn, canvas ? canvas.width : 0]);
    if (R.rows.length > 6000) R.rows.splice(0, 2000);
    requestAnimationFrame(look);
  };
  document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(look));
};

async function site(work, { reduced = false } = {}) {
  const touch = size === 'tall', [width, height] = SIZES[size];
  const browser = await chromium.launch({ args: GL });
  try {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: +(process.env.DSF || .5), hasTouch: touch, isMobile: touch, reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(RECORD);
    await page.goto(base, { waitUntil: 'load' });
    const cdp = await context.newCDPSession(page);
    const x = Math.round(width * .4), y = Math.round(height * .6);
    const now = () => page.evaluate(() => performance.now());
    const wheel = (dy) => cdp.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy }).catch(() => {});
    const at = async (list) => { const t0 = Date.now(); for (const [ms, dy] of list) { const left = ms - (Date.now() - t0); if (left > 0) await wait(left); wheel(dy); } };
    const touchAt = async (points) => {
      const t0 = Date.now();
      let down = false, px = 0;
      for (const [ms, dy] of points) {
        const left = ms - (Date.now() - t0);
        if (left > 0) await wait(left);
        if (!down) { cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }).catch(() => {}); down = true; }
        px = dy;
        cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: Math.max(4, Math.min(height - 4, y - dy)) }] }).catch(() => {});
      }
      await wait(8);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }).catch(() => {});
    };
    const key = (k) => page.keyboard.press(k);
    const stage = () => page.evaluate(() => {
      const r = __rec.rows[__rec.rows.length - 1], on = [1, 2, 3, 4].filter((i) => r[i] > .5).pop();
      return { stage: r[5] <= .35 ? 4 : on === undefined ? null : on - 1, words: r.slice(1, 5), paper: +r[5].toFixed(3), y: +r[6].toFixed(3) };
    });
    const still = async (max = 9000) => page.evaluate((max) => new Promise((go) => {
      const t0 = performance.now(); let last = '', since = t0;
      const f = () => {
        const t = performance.now(), r = __rec.rows[__rec.rows.length - 1], k = [scrollY, __rec.drawn, ...r.slice(1, 5)].join();
        if (k !== last) { last = k; since = t; }
        if (t - since > 700 || t - t0 > max) return go(t - since > 700);
        requestAnimationFrame(f);
      };
      f();
    }), max);
    const loaded = async () => {
      await page.evaluate(() => { dispatchEvent(new Event('pointermove')); dispatchEvent(new PointerEvent('pointerdown')); });
      await page.waitForFunction(() => document.querySelector('canvas.shown'), null, { timeout: 60000 });
      let quiet = 0, n = -1;
      for (let i = 0; i < 200 && quiet < 8; i++) {
        await wait(250);
        const m = await page.evaluate(() => performance.getEntriesByType('resource').length);
        quiet = m === n ? quiet + 1 : 0;
        n = m;
      }
      await still();
    };
    const mark = () => page.evaluate(() => { __rec.rows.splice(0, __rec.rows.length - 1); __rec.events.length = 0; __rec.eye.length = 0; __rec.wheels = __rec.prevented = 0; return performance.now(); });
    const rows = () => page.evaluate(() => ({ rows: __rec.rows, eye: __rec.eye, events: __rec.events, wheels: __rec.wheels, prevented: __rec.prevented }));
    const jump = async (i) => {
      for (let k = 0; k < 10; k++) {
        const s = (await stage()).stage;
        if (s === i) break;
        await wait(900);
        if (size === 'tall') await touchAt(Array.from({ length: 8 }, (_, j) => [j * 16, (s === null || s < i ? 1 : -1) * (j + 1) * 22]));
        else await wheel((s === null || s < i ? 1 : -1) * 100);
        await still();
      }
      await wait(1000);
      return (await stage()).stage;
    };
    const result = await work({ page, cdp, wheel, at, touchAt, key, stage, still, loaded, mark, rows, jump, now, width, height });
    if (errors.length) console.log('page errors:', [...new Set(errors)].join(' | '));
    return result;
  } finally {
    await browser.close().catch(() => {});
  }
}

function leg({ rows, events, eye }, to) {
  const t0 = events.length ? events[0][1] : rows[0][0], before = rows.filter((r) => r[0] <= t0).pop() || rows[0];
  const after = rows.filter((r) => r[0] >= t0);
  const words = (r) => (to === 4 ? (r[5] <= .25 ? 1 : 0) : r[to + 1]);
  let k = after.length - 1;
  while (k > 0 && words(after[k - 1]) >= .9) k--;
  const readable = words(after[after.length - 1]) >= .9 ? after[k][0] - t0 : null;
  const seen = eye.filter((e) => e[0] >= t0), rest = seen[seen.length - 1];
  let j = seen.length - 1;
  while (j > 0 && Math.abs(seen[j - 1][1] - rest[1]) < 1 && Math.abs(seen[j - 1][2] - rest[2]) < 1 && Math.abs(seen[j - 1][3] - rest[3]) < .002) j--;
  const drawn = rest ? seen[j][0] : t0;
  let m = after.length - 1;
  while (m > 0 && Math.abs(after[m - 1][6] - after[after.length - 1][6]) < .0008) m--;
  const first = after.find((r) => Math.abs(r[6] - before[6]) > .0004 || Math.abs(r[5] - before[5]) > .0004 || r[7] > t0 + 1 || r.slice(1, 5).some((v, i) => Math.abs(v - before[i + 1]) > .01));
  const gaps = after.slice(1).map((r, i) => r[0] - after[i][0]).filter((_, i) => after[i][0] < t0 + 1500).sort((a, b) => a - b);
  return { answered: first ? Math.round(first[0] - t0) : null, readable: readable === null ? null : Math.round(readable), picture: Math.round(Math.max(0, (to === 4 ? 0 : drawn) - t0)), scroll: Math.round(after[m][0] - t0), frame: Math.round(gaps[Math.floor(gaps.length / 2)] || 0) };
}
const history = ({ rows, events }) => {
  const t0 = events.length ? events[0][1] : rows[0][0], out = [];
  for (const r of rows) {
    if (r[0] < t0) continue;
    const on = [1, 2, 3, 4].filter((i) => r[i] > .5).pop(), s = r[5] <= .35 ? 4 : on === undefined ? null : on - 1;
    if (s !== null && (!out.length || out[out.length - 1][0] !== s)) out.push([s, Math.round(r[0] - t0)]);
  }
  return out;
};
const flick = (peak = 110, ms = 900, sign = 1) => {
  const list = [];
  for (let t = 0; t < ms; t += 16) {
    const v = t < 80 ? peak * (t + 16) / 96 : peak * Math.exp(-(t - 80) / 190);
    if (v < .6) break;
    list.push([t, sign * Math.max(1, Math.round(v))]);
  }
  return list;
};
const spin = (n = 14, gap = 16, dy = 100, sign = 1) => Array.from({ length: n }, (_, i) => [i * gap, sign * dy]);
const swipe = (to = 170, ms = 130, sign = 1) => Array.from({ length: Math.max(2, Math.round(ms / 16)) }, (_, i, a) => [i * 16, sign * Math.round(to * (i + 1) / Math.max(2, Math.round(ms / 16)))]);
module.exports = { site, leg, history, flick, spin, swipe, NAMES, wait };

if (require.main === module) (async () => {
  const out = {}, say = (k, v) => { out[k] = v; console.log(k.padEnd(46), JSON.stringify(v)); };
  const run = (name) => !only || only.split(',').includes(name);
  const touch = size === 'tall';
  if (run('legs')) await site(async (s) => {
    await s.loaded();
    const push = async (d) => (touch ? s.touchAt(swipe(150, 130, d)) : s.wheel(100 * d));
    for (const [from, to] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 3], [3, 2], [2, 1], [1, 0]]) {
      const now = await s.stage();
      if (now.stage !== from) await s.jump(from);
      await wait(1100);
      await s.mark();
      await push(Math.sign(to - from));
      await s.still();
      const end = await s.stage();
      say('leg ' + NAMES[from] + ' > ' + NAMES[to], { ...leg(await s.rows(), to), ended: NAMES[end.stage] || end });
    }
  });
  if (run('small')) await site(async (s) => {
    await s.loaded();
    const tries = touch
      ? [['swipe 10 px', swipe(10, 60)], ['swipe 16 px', swipe(16, 60)], ['swipe 24 px', swipe(24, 80)], ['swipe 40 px', swipe(40, 90)], ['slow swipe 60 px in 500 ms', swipe(60, 500)]]
      : [['one event of 1', [[0, 1]]], ['one event of 2', [[0, 2]]], ['one event of 4', [[0, 4]]], ['three events of 1', [[0, 1], [16, 1], [32, 1]]], ['one notch (100)', [[0, 100]]]];
    for (const [name, list] of tries) {
      await s.jump(0);
      await wait(1200);
      await s.mark();
      await (touch ? s.touchAt(list) : s.at(list));
      await wait(300);
      await s.still();
      const e = await s.stage();
      say('smallest: ' + name, { ended: NAMES[e.stage] || null, y: e.y });
    }
  });
  if (run('one')) await site(async (s) => {
    await s.loaded();
    const tries = touch
      ? [['swipe 500 px in 160 ms', swipe(480, 160)], ['swipe 400 px in 700 ms', swipe(400, 700)], ['long slow drag 480 px in 1.6 s', swipe(480, 1600)]]
      : [['hard spin 14 x 100 in 0.2 s', spin()], ['hard spin 20 x 240 in 0.4 s', spin(20, 20, 240)], ['flick, glide 0.9 s', flick()], ['hard flick, glide 1.6 s', flick(260, 1600)], ['notches 25 ms apart x 8', spin(8, 25, 100)]];
    for (const [name, list] of tries) for (const from of [0, 1]) {
      await s.jump(from);
      await wait(1200);
      await s.mark();
      await (touch ? s.touchAt(list) : s.at(list));
      await wait(300);
      await s.still();
      const e = await s.stage();
      say('one gesture from ' + NAMES[from] + ': ' + name, { moved: e.stage === null ? null : e.stage - from, ended: NAMES[e.stage] || null });
    }
  });
  if (run('during')) await site(async (s) => {
    await s.loaded();
    const go = async (d) => (touch ? s.touchAt(swipe(150, 100, d)) : s.wheel(100 * d));
    for (const [name, list] of [
      ['forward, forward 250 ms later', [[0, 1], [250, 1]]], ['forward, forward 500 ms later', [[0, 1], [500, 1]]], ['forward, back 250 ms later', [[0, 1], [250, -1]]], ['forward, back 500 ms later', [[0, 1], [500, -1]]],
      ['three forward, 300 ms apart', [[0, 1], [300, 1], [600, 1]]], ['forward, back, forward 300 ms apart', [[0, 1], [300, -1], [600, 1]]]]) {
      await s.jump(0);
      await wait(1200);
      await s.mark();
      const t0 = Date.now();
      for (const [ms, d] of list) { const left = ms - (Date.now() - t0); if (left > 0) await wait(left); await go(d); }
      await s.still();
      const e = await s.stage(), want = list.reduce((a, [, d]) => Math.max(0, a + d), 0);
      say('during a move: ' + name, { wanted: NAMES[want], ended: NAMES[e.stage] || null, path: history(await s.rows()) });
    }
  });
  if (run('steady')) await site(async (s) => {
    await s.loaded();
    if (!touch) for (const gap of [100, 125, 150]) {
      await s.jump(0);
      await wait(1200);
      await s.mark();
      const list = [];
      for (let t = 0; t < 8000; t += gap) list.push([t, 100]);
      await s.at(list);
      const during = await s.rows();
      await s.still();
      say('wheel for 8 s, a notch every ' + gap + ' ms', { path: history(during), ended: NAMES[(await s.stage()).stage] || null, y: (await s.stage()).y });
      await s.page.evaluate(() => scrollTo(0, 0));
      await s.still();
    }
    await s.jump(0);
    await wait(1200);
    await s.mark();
    const t0 = Date.now();
    for (let i = 0; i < 8; i++) {
      const left = i * 1000 - (Date.now() - t0);
      if (left > 0) await wait(left);
      await (touch ? s.touchAt(swipe(170, 120)) : s.at(flick(110, 900)));
    }
    const during = await s.rows();
    await s.still();
    say(touch ? 'a swipe every second for 8 s' : 'a trackpad flick every second for 8 s', { path: history(during), ended: NAMES[(await s.stage()).stage] || null, y: (await s.stage()).y });
  });
  if (run('keys') && !touch) await site(async (s) => {
    await s.loaded();
    for (const k of ['ArrowDown', 'PageDown', ' ']) {
      await s.jump(0);
      await wait(1200);
      await s.mark();
      await s.key(k);
      await wait(250);
      await s.key(k);
      await s.still();
      const e = await s.stage();
      say('key ' + (k === ' ' ? 'Space' : k) + ' twice, 250 ms apart', { ended: NAMES[e.stage] || null, path: history(await s.rows()) });
    }
    await s.jump(0);
    await wait(1200);
    await s.mark();
    await s.page.keyboard.down('ArrowDown');
    for (let i = 0; i < 100; i++) { await wait(33); await s.page.keyboard.down('ArrowDown'); }
    await s.page.keyboard.up('ArrowDown');
    const during = await s.rows();
    await s.still();
    say('ArrowDown held for about 3.5 s', { path: history(during), ended: NAMES[(await s.stage()).stage] || null });
  });
  if (run('below')) await site(async (s) => {
    await s.loaded();
    await s.jump(4);
    await wait(1500);
    const y0 = await s.page.evaluate(() => scrollY);
    await s.mark();
    if (touch) await s.touchAt(swipe(300, 400)); else await s.at(Array.from({ length: 6 }, (_, i) => [i * 120, 100]));
    await wait(1500);
    const r = await s.rows(), y1 = await s.page.evaluate(() => scrollY);
    say('below the film: ' + (touch ? 'a 300 px swipe' : '6 notches of 100 px'), { moved: Math.round(y1 - y0), held: r.prevented, of: r.wheels });
  });
  fs.writeFileSync('/tmp/claude-0/s/060437587266/scratchpad/runs/feel/' + label + '-' + size + (only ? '-' + only : '') + '.json', JSON.stringify(out, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
