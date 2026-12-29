const { spawn } = require('child_process'), { open } = require('/tmp/claude-0/s/060437587266/scratchpad/tools/three.js'), { createMotion } = require('../motion.js');
const [name, out, ...rest] = process.argv.slice(2), o = Object.fromEntries(rest.map((a) => a.split('=')));
const [w, h] = (o.size || '1440x900').split('x').map(Number), fps = +(o.fps || 30), D = +(o.dsf || 1), stay = +(o.stay || 0.9), route = (o.route || '0,1,2,3').split(',').map(Number), base = o.base || 'http://127.0.0.1:4900';
const ffmpeg = '/tmp/claude-0/s/060437587266/scratchpad/venv/lib/python3.13/site-packages/imageio_ffmpeg/binaries/ffmpeg-linux-x86_64-v9.0.2';
(async () => {
  const browser = await open('chromium'), pages = [], lanes = +(o.lanes || 2);
  const frames = [];
  const probe = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: D });
  await probe.goto(`${base}/designs/${name}/${o.page || ''}`);
  await probe.waitForFunction(() => window.__ready === true && !!window.__seek, null, { timeout: 90000 });
  const legs = await probe.evaluate(() => [1, -1].map((way) => [0, 1, 2].map((leg) => window.__time(leg, way)))), kick = await probe.evaluate(() => window.__kick);
  await probe.close();
  const m = createMotion({ last: 3, time: (leg, way) => legs[way > 0 ? 0 : 1][leg], kick, from: route[0] });
  let t = +(o.t || 60), since = 99;
  const rest0 = (s) => { for (let i = 0; i < s * fps; i++) { frames.push([m.x, 0, t, since]); t += 1 / fps; since += 1 / fps; } };
  rest0(stay * 0.7);
  for (const n of route.slice(1)) { m.go(n); let busy = true; while (busy) { for (let k = 0; k < Math.round(240 / fps) && busy; k++) busy = m.step(1 / 240); t += 1 / fps; frames.push([m.x, m.v, t, 0]); } since = 0; rest0(stay); }
  const shots = new Array(frames.length);
  let next = 0, sent = 0;
  const ff = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', o.crf || '19', '-preset', 'slow', '-movflags', '+faststart', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const flush = () => { while (shots[sent]) { ff.stdin.write(shots[sent]); shots[sent] = null; sent++; } };
  await Promise.all(Array.from({ length: lanes }, async () => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: D, hasTouch: w < 700, isMobile: w < 700 }), page = await ctx.newPage();
    await page.goto(`${base}/designs/${name}/${o.page || ''}`);
    await page.waitForFunction(() => window.__ready === true && !!window.__seek, null, { timeout: 90000 });
    while (next < frames.length) {
      const i = next++, f = frames[i];
      if (i && f[1] === 0 && frames[i - 1][0] === f[0] && f[3] > 3 && o.still !== 'no') { while (shots[i - 1] === undefined) await page.waitForTimeout(20); }
      await page.evaluate((f) => window.__seek(...f), f);
      shots[i] = await page.screenshot({ type: 'jpeg', quality: 95 });
      flush();
    }
  }));
  flush();
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await browser.close();
  console.log(out, frames.length, 'frames');
})().catch((e) => { console.log('FAILED', String(e).slice(0, 2000)); process.exit(1); });
