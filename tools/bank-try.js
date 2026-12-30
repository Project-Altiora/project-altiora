const { open } = require('./three.js'), fs = require('fs'), S = '/tmp/claude-0/s/060437587266/scratchpad';
const [name, ...sizes] = process.argv.slice(2);
let src = fs.readFileSync(process.env.SRC || '/home/user/project-altiora/src/passage/bank.js', 'utf8');
for (const pair of (process.env.SWAP || '').split('@@').filter(Boolean)) { const [a, b] = pair.split('=>>'); if (src.split(a).length !== 2) { console.log('not once:', src.split(a).length - 1, a); process.exit(1); } src = src.replace(a, b); }
(async () => {
  const b = await open('chromium');
  for (const s of sizes) {
    const [W, H] = s.split('x').map(Number), p = await (await b.newContext({ viewport: { width: W, height: 100 } })).newPage(); p.on('pageerror', (e) => console.log(e.stack));
    const unit = Math.min(2.2, .62 + W / 1500), heads = Math.min(H * .42, 460 * unit), under = 46 * unit, high = Math.round(heads + H * 1.3 + under);
    await p.setContent(`<style>body{margin:0;background:#f6ecdc}canvas{display:block}</style><canvas width="${W}" height="${high}"></canvas>`);
    const ms = await p.evaluate(([src, o]) => { const g = document.querySelector('canvas').getContext('2d'), f = (0, eval)('(function(){' + src + ';return paintBank})()'), t = performance.now(); let n = 0; for (const _ of f(g, o)) n++; return [performance.now() - t, n]; }, [src, { width: W, height: high, heads, under, unit }]);
    await p.screenshot({ path: `${S}/bank/${name}-${W}.png`, fullPage: true });
    console.log(name, s, 'high', high, 'paint', ms[0].toFixed(0), 'ms');
    await p.close();
  }
  await b.close();
})();
