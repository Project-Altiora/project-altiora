const three = require('./three.js');
(async () => {
  const [engine = 'chromium', size = '1440x900', out = 'team-hand', dsf = 2] = process.argv.slice(2), [width, height] = size.split('x').map(Number), S = '/tmp/claude-0/s/060437587266/scratchpad/runs/';
  const b = await three.open(engine), ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: +dsf }), p = await ctx.newPage(), large = [];
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
  p.on('request', (r) => { if (/faces|synthetic|person|p\d+/.test(r.url()) && /assets/.test(r.url())) large.push(r.url().split('/').pop().slice(0, 40)); });
  await p.goto((process.env.BASE || 'http://127.0.0.1:4806') + '/team/'); await p.waitForTimeout(3200);
  const say = async (t) => console.log(t, await p.evaluate(() => [...document.querySelectorAll('.member')].map((c) => { const i = c.querySelector('.avatar img'), b = c.querySelector('.avatar').getBoundingClientRect(); return (b.top < innerHeight ? '' : '(') + (i && i.offsetParent ? i.naturalWidth : 0) + (b.top < innerHeight ? '' : ')'); }).join(' ')), large.length);
  await say('before a hand'); await p.screenshot({ path: `${S}${out}-1.png` });
  await p.mouse.move(300, 300); await p.waitForTimeout(500); await say('half a second after'); await p.screenshot({ path: `${S}${out}-2.png` });
  await p.waitForTimeout(3000); await say('three seconds later'); await p.screenshot({ path: `${S}${out}-3.png` });
  await b.close();
})().catch((e) => { console.log('FAILED', e.message.slice(0, 300)); process.exit(1); });
