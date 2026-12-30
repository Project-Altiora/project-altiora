const { open } = require('./three.js');
(async () => {
  const b = await open('chromium'), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p.on('pageerror', (e) => console.log('ERR', String(e).slice(0, 300)));
  await p.addInitScript(() => { for (const n of ['drawArrays', 'drawElements']) WebGL2RenderingContext.prototype[n] = () => {}; });
  await p.goto('http://127.0.0.1:4820/#health'); await p.mouse.move(5, 5); await p.mouse.move(8, 8);
  await p.waitForFunction(() => window.altioraStage && altioraStage.ready); await p.waitForTimeout(800);
  const say = async (w) => console.log(w, await p.evaluate(() => { const s = altioraHeader.state, m = altioraStage.motion; return JSON.stringify({ at: Math.round(s.at), goal: s.goal, stops: s.stops.map(Math.round), drag: s.drag && Math.round(s.drag.x), x: +m.x.toFixed(2), to: m.to, held: m.held }); }));
  await say('start');
  const s = await p.evaluate(() => { const s = altioraHeader.state, bar = document.querySelector('.bar').getBoundingClientRect(); return { x: bar.left + s.at, y: bar.top + bar.height / 2, stops: s.stops.map((v) => v + bar.left) }; });
  await p.mouse.move(s.x, s.y); await p.mouse.down(); await p.mouse.move((s.stops[0] + s.stops[1]) / 2, s.y, { steps: 5 }); await p.waitForTimeout(500); await say('half way');
  await p.mouse.move(s.stops[1] + (s.stops[2] - s.stops[1]) * .7, s.y, { steps: 6 }); await say('near the third'); await p.waitForTimeout(300); await say('later');
  await p.mouse.up(); await say('up'); await p.waitForTimeout(100); await say('100 ms'); await p.waitForTimeout(2500); await say('end');
  await b.close();
})();
