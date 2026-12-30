const { open } = require('./three.js');
(async () => {
  const b = await open('chromium');
  for (const [w, h] of [[1440, 900], [390, 844]]) for (const hash of ['', '#health', '#knowledge', '#opportunity']) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(), seen = [];
    p.on('request', (r) => { const m = r.url().match(/assets\/([\w-]+?)\.[0-9a-f]{10}\.(\w+)$/); if (m) seen.push(m[1] + '.' + m[2]); });
    await p.goto('http://127.0.0.1:4820/' + hash); await p.waitForTimeout(2500);
    const first = seen.splice(0); await p.mouse.move(5, 5); await p.mouse.move(9, 9); await p.waitForFunction(() => window.altioraStage && altioraStage.ready); await p.waitForTimeout(600);
    const then = seen.splice(0); await p.keyboard.press('End'); await p.waitForTimeout(1500);
    console.log(w, hash || '-', '\n  first', first.sort().join(' '), '\n  then ', then.sort().join(' '), '\n  page ', seen.sort().join(' '));
    await p.context().close();
  }
  await b.close();
})();
