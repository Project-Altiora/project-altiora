const { open } = require('./three.js');
const [engine = 'chromium', out = 'sun-first.png'] = process.argv.slice(2);
(async () => {
  const b = await open(engine), parts = [];
  for (const [w, h, path] of [[1440, 900, 'team/'], [1440, 900, 'opportunities/'], [1100, 800, 'programmes/'], [1440, 900, 'ar/team/'], [390, 844, 'team/'], [390, 844, 'ur/programmes/'], [390, 844, 'privacy/']]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...(engine === 'firefox' ? {} : { isMobile: w < 700, hasTouch: w < 700 }) })).newPage();
    p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 300)));
    if (w < 700) await p.route(/glass\./, (r) => r.abort());
    await p.goto('http://127.0.0.1:4820/' + path); await p.waitForTimeout(600);
    const clip = w < 700 ? { x: 0, y: h - 80, width: w, height: 80 } : { x: 0, y: 0, width: w, height: 110 };
    parts.push(await p.screenshot({ clip }));
    const early = await p.evaluate(() => !!window.altioraHeader);
    await p.unroute(/glass\./).catch(() => {});
    if (w < 700) { await p.reload(); await p.waitForTimeout(300); }
    await p.evaluate(() => dispatchEvent(new Event('scroll'))); await p.waitForFunction(() => window.altioraHeader, null, { timeout: 15000 }); await p.waitForTimeout(900);
    parts.push(await p.screenshot({ clip }));
    console.log(path, w, 'glass before', early);
    await p.context().close();
  }
  await b.close();
  parts.forEach((x, i) => require('fs').writeFileSync(`sf-${i}.png`, x));
  require('child_process').execFileSync('venv/bin/python', ['-c', `
from PIL import Image
ims=[Image.open('sf-%d.png'%i).convert('RGB') for i in range(${parts.length})]
rows=[(ims[i],ims[i+1]) for i in range(0,len(ims),2)]
W=max(a.width for a,b in rows)*1; H=sum((a.height*2+14) if a.width>1000 else (a.height+14) for a,b in rows)
o=Image.new('RGB',(W,H),(40,40,60)); y=0
for a,b in rows:
    if a.width>1000:
        o.paste(a,(0,y)); y+=a.height+4; o.paste(b,(0,y)); y+=b.height+10
    else:
        o.paste(a,(0,y)); o.paste(b,(a.width+20,y)); y+=a.height+14
o=o.resize((o.width*2//3,o.height*2//3)); o.save('${out}')`]);
})();
