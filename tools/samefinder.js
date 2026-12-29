const { chromium } = require('playwright');
const [, , was, now] = process.argv;
const STATES = ['', '?q=science', '?q=Egypt', '?q=free+essay', '?q=scholarship', '?type=scholarship&type=course', '?where=online', '?cost=free', '?cost=noappfee&open=1', '?sort=az', '?sort=deadline', '?where=near&live=EG&age=16', '?live=QA', '?live=EG&age=22', '?q=مصر', '?q=Harvard+computer', '?q=anywhere', '?q=zzqx', '?q=UAE', '?cost=funded', '?cost=waiver'];
(async () => {
  const b = await chromium.launch(); let bad = 0, n = 0;
  await Promise.all(['', 'ar/', 'ru/', 'zh/', 'es/', 'ur/', 'hi/', 'fr/', 'pt/', 'id/', 'bn/'].map(async (l) => {
    const c = await b.newContext({ viewport: { width: 1300, height: 900 } }), p = await c.newPage(), q = await c.newPage();
    for (const x of [p, q]) x.on('pageerror', (e) => { console.log('ERROR', l, e.message); bad++; });
    for (const page of ['opportunities/', 'volunteer/']) for (const s of STATES) {
      const read = async (pg, base) => {
        await pg.goto(base + '/' + l + page + s);
        await pg.waitForFunction(() => document.querySelector('#own-link'));
        await pg.waitForTimeout(60);
        return pg.evaluate(() => {
          const cards = [...document.querySelectorAll('#cards .opp')].filter((c) => !c.hidden);
          cards.slice(0, 3).forEach((c) => c.querySelector('[data-compare]').click());
          const show = document.querySelector('#show-compare'); if (!show.hidden) show.click();
          const table = document.querySelector('#compare-table').innerText;
          document.querySelector('#compare-close').click();
          const name = (e) => (e.getAttribute('aria-labelledby') || '').split(' ').map((i) => document.getElementById(i)?.textContent).join(' ');
          return JSON.stringify([document.querySelector('#count').textContent, cards.map((c) => [c.dataset.id, c.querySelector('[data-why]').textContent, name(c.querySelector('[data-save]')), name(c.querySelector('[data-compare]'))]), table, document.querySelector('#suggest').textContent, document.querySelector('#empty').textContent, location.search]);
        });
      };
      const [x, y] = await Promise.all([read(p, was), read(q, now)]); n++;
      if (x !== y) { bad++; if (bad < 9) { let i = 0; while (x[i] === y[i]) i++; console.log('DIFFERENT', l, page, s, '|', x.slice(i - 60, i + 60), '|', y.slice(i - 60, i + 60)); } }
    }
    await c.close();
  }));
  console.log(n, 'states compared,', bad, 'different'); await b.close();
})();
