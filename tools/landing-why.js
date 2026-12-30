const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  await p.goto('http://127.0.0.1:4820/'); await p.waitForFunction(() => window.altioraStage && altioraStage.ready, null, { timeout: 90000 }); await p.waitForTimeout(700);
  await p.evaluate(async () => { altioraStage.seek(4); await new Promise((r) => setTimeout(r, 900)); });
  console.log(await p.evaluate(() => { const post = document.querySelector('.stamp'), c = post.querySelector('canvas'), cs = getComputedStyle(post), r = post.getBoundingClientRect(), q = c.getBoundingClientRect(), film = document.querySelector('canvas.picture'); return JSON.stringify({ stamp: altioraStage.state.stamp, ratio: altioraStage.state.ratio, style: c.style.cssText, w: cs.width, h: cs.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2, copy: [q.left + q.width / 2, q.top + q.height / 2, q.width], px: [c.width, c.height], offs: [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight], pos: getComputedStyle(c).left + ' ' + getComputedStyle(c).top + ' ' + getComputedStyle(c).width + ' ' + getComputedStyle(c).height, film: [film.width, film.height, film.getBoundingClientRect().height], lifted: document.documentElement.className }, null, 1); }));
  await b.close();
})();
