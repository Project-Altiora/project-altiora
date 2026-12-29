const { chromium } = require('playwright');
const [, , base, size = '1440x900', langs = '', seed = '1', rounds = '12', only = ''] = process.argv;
const inPage = () => {
  const box = document.querySelector('.finder>div:last-child');
  const all = () => document.getAnimations().filter((a) => a.effect && a.effect.target && box.contains(a.effect.target));
  window.probe = {
    hold() { for (const a of all()) { if (a.playState !== 'paused') a.pause(); a.at = a.at === undefined ? +a.currentTime || 0 : a.at; } },
    step(ms) { for (const a of all()) { if (a.at === undefined) { a.pause(); a.at = 0; } a.at += ms; const end = a.effect.getComputedTiming().endTime; if (a.at >= end) a.finish(); else a.currentTime = a.at; } },
    left: () => all().length,
    plan: () => all().filter((a) => a.effect.target.closest('.opp,.empty,.notes') && a.effect.getKeyframes()[0].translate).map((a) => { const e = a.effect.target, t = a.effect.getComputedTiming(), k = a.effect.getKeyframes(); return [t.endTime, `\n     ${Math.round(t.delay)}+${t.duration} ${e.closest('.tide') ? 'ghost ' : ''}${(e.closest('.opp,.empty,.notes').querySelector('h3') || e).textContent.trim().slice(0, 18)}/${e.className || e.tagName} ${k[0].translate}/${k[0].opacity} at ${Math.round(e.getBoundingClientRect().top)}`]; }).sort((x, y) => y[0] - x[0]).slice(0, 14).map((x) => x[1]).join(''),
    lines() {
      const out = [];
      for (const row of box.querySelectorAll('.opp,.empty,.notes')) {
        if (row.hidden || !row.offsetHeight) continue;
        const ghost = !!row.closest('.tide');
        [...row.children].forEach((e, i) => {
          const s = getComputedStyle(e), r = e.getBoundingClientRect(), o = +s.opacity;
          if (s.visibility === 'hidden' || o < .02 || !r.height || r.bottom < 0 || r.top > innerHeight - 2 || !e.textContent.trim()) return;
          const m = e.getAnimations()[0], t = m && m.effect.getComputedTiming(); out.push({ info: m ? `${JSON.stringify(m.effect.getKeyframes().map((k) => k.translate + '/' + k.opacity))} delay ${Math.round(t.delay)} for ${t.duration} now ${Math.round(m.currentTime)}` : 'still', box: [Math.round(r.top), Math.round(r.bottom)], row: (ghost ? 'ghost ' : '') + (row.querySelector('h3') || row).textContent.trim().slice(0, 22), i, top: r.top, bottom: r.bottom, o, el: e.className || e.tagName, ghost });
        });
      }
      return out;
    },
  };
};
const worst = (lines) => {
  let w = { score: 0 };
  for (let a = 0; a < lines.length; a++) for (let b = a + 1; b < lines.length; b++) {
    const x = lines[a], y = lines[b], over = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top), part = over / Math.min(x.bottom - x.top, y.bottom - y.top);
    if (over < 3 || part < .15) continue;
    const score = Math.min(x.o, y.o) * Math.min(1, part * 2);
    if (score > w.score) w = { score, over: Math.round(over), a: `${x.row}/${x.el}@${x.o.toFixed(2)}`, b: `${y.row}/${y.el}@${y.o.toFixed(2)}`, more: `\n        ${x.box} ${x.info}\n        ${y.box} ${y.info}` };
  }
  return w;
};
(async () => {
  const [w, h] = size.split('x').map(Number), b = await chromium.launch(); let n = +seed; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
  for (const lang of langs.split(',')) {
    const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR', e.message));
    await p.goto(`${base}/${lang}opportunities/`); await p.waitForTimeout(500); await p.evaluate(inPage);
    await p.evaluate(() => { document.querySelector('.finder').dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); }); await p.waitForFunction(() => window.AltioraTide);
    const kinds = ['programme', 'scholarship', 'competition', 'internship', 'fellowship', 'volunteering', 'course'].map((k) => `[name=type][value=${k}]`).concat(['free', 'noappfee', 'waiver', 'funded'].map((k) => `[name=cost][value=${k}]`), ['[name=where][value=online]', '[name=where][value=""]', '[name=open]']);
    const found = []; let longest = 0, steps = 0;
    for (let k = 0; k < +rounds; k++) {
      const pick = () => kinds[Math.floor(rnd() * kinds.length)], first = pick(), cut = rnd() < .5 ? 20 + Math.floor(rnd() * 300) : 0, second = pick();
      await p.evaluate(() => document.querySelector('#found').scrollIntoView({ block: 'start', behavior: 'instant' }));
      const press = (s) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return; const phone = innerWidth < 961; if (phone) document.querySelector('#filters-toggle').click(); if (document.getElementById('filters').classList.contains('closed') && phone) return; e.click(); if (phone) document.querySelector('#tally').click(); probe.hold(); }, s);
      const run = async (until, label) => { let t = 0; for (; t <= until; t += 10) { const v = worst(await p.evaluate((d) => { probe.step(d); return probe.lines(); }, t ? 10 : 0)); steps++; if (v.score > .12) found.push({ ...v, label, t }); if (!(await p.evaluate(() => probe.left()))) break; } return t; };
      const slow = []; const names = `${lang || 'en/'} [${await p.evaluate(() => [...document.querySelectorAll('.filters :checked')].map((e) => e.value).filter(Boolean).join(' '))}] ${first}`;
      await press(first);
      let last = 0, planned = ''; const plan = () => p.evaluate(() => probe.plan());
      if (cut) { await run(cut, names); await press(second); planned = await plan(); longest = Math.max(longest, last = await run(1200, `${names} CUT ${cut} ${second}`)); }
      else { planned = await plan(); longest = Math.max(longest, last = await run(1200, names)); }
      if (last > 560) console.log('SLOW', last, names, cut ? 'CUT ' + cut + ' ' + second : '', planned); if (await p.evaluate(() => document.querySelectorAll('.tide').length)) { await p.waitForTimeout(60); const left = await p.evaluate(() => document.querySelectorAll('.tide').length); if (left) console.log('LEFT', left, names, cut, second); }
      if (rnd() < .25) await p.evaluate(() => document.querySelector('#reset') && document.querySelector('#reset').click()), await p.waitForTimeout(700);
    }
    const best = {}; for (const f of found) if (!best[f.label] || best[f.label].score < f.score) best[f.label] = f;
    console.log(size, lang || 'en', 'steps', steps, 'longest', longest, 'crossings', found.length, 'in', Object.keys(best).length); for (const f of Object.values(best).sort((x, y) => y.score - x.score).slice(0, 8)) console.log('  ', f.score.toFixed(2), `t=${f.t} ${f.over}px`, f.a, '×', f.b, '|', f.label, f.more);
    await c.close();
  }
  await b.close();
})();
