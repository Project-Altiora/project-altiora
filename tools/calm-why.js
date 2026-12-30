const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('http://127.0.0.1:4807/team/'); await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelectorAll('.profile-link')[5].click()); await p.waitForTimeout(1500);
  console.log(JSON.stringify(await p.evaluate(() => { const r = (s) => { const x = document.querySelector(s); if (!x) return null; const b = x.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; return { text: r('.profile-text'), steps: r('.profile-steps'), words: r('.p-words'), svg: r('dialog .lanes'), count: document.querySelector('dialog .lanes path').getAttribute('d').split('M').length }; })));
  await b.close();
})();
