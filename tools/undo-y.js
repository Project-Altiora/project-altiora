const { open } = require('./three.js');
(async () => {
  const b = await open(process.argv[2] || 'chromium'), p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.addInitScript(() => {
    window.log = [];
    const note = (n, x) => log.push([Math.round(performance.now()), n, Math.round(scrollY), JSON.stringify(x || '').slice(0, 60), new Error().stack.split('\n').slice(2, 5).map((l) => l.trim().replace(/https?:\/\/[^/]+\/assets\//, '').slice(0, 70)).join(' < ')]);
    for (const [o, k] of [[window, 'scrollTo'], [window, 'scrollBy'], [Element.prototype, 'scrollIntoView'], [HTMLElement.prototype, 'focus']]) { const old = o[k]; o[k] = function (...a) { const y = scrollY; const r = old.apply(this, a); note(k + (y !== scrollY ? ' MOVED ' + y + '>' + scrollY : ''), a[0]); return r; }; }
    addEventListener('scroll', () => log.push([Math.round(performance.now()), 'scroll event', Math.round(scrollY), document.documentElement.scrollHeight]));
    addEventListener('popstate', () => log.push([Math.round(performance.now()), 'popstate', Math.round(scrollY), history.scrollRestoration, JSON.stringify(history.state)]), true);
  });
  await p.goto('http://127.0.0.1:4806/opportunities/'); await p.mouse.move(700, 600); await p.mouse.move(709, 606);
  await p.waitForFunction(() => window.altioraPassage && altioraPassage.cloud.mirror && window.altioraGuide);
  const A = 'cern-beamline-for-schools-2027';
  if (process.argv[3] === 'noanchor') await p.addStyleTag({ content: '*{overflow-anchor:none!important}' });
  await p.evaluate((id) => document.getElementById('o-' + id).scrollIntoView({ block: 'center', behavior: 'instant' }), A);
  await p.waitForTimeout(600); console.log('at', await p.evaluate(() => [scrollY, JSON.stringify(history.state), history.scrollRestoration]));
  await p.evaluate((id) => { log.length = 0; const a = document.querySelector('#t-' + id); a.focus({ preventScroll: true }); a.click(); log.push(['clicked', scrollY]); }, A); await p.waitForTimeout(200);
  await p.evaluate(() => { new MutationObserver((l) => { for (const m of l.slice(0, 400)) if (!m.target.closest || !m.target.closest('header')) log.push([Math.round(performance.now()), 'mutation', m.type, m.attributeName, (m.target.className || m.target.localName || '') + '#' + (m.target.id || ''), m.addedNodes.length, m.removedNodes.length]); }).observe(document, { subtree: true, childList: true, attributes: true }); log.push(['back', scrollY, Math.round(performance.now())]); history.back(); }); await p.waitForTimeout(1500);
  for (const l of await p.evaluate(() => log)) console.log(JSON.stringify(l));
  console.log('ends at', await p.evaluate(() => scrollY));
  await b.close();
})();
