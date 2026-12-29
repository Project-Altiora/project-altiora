process.argv[3] = process.argv[3] || 'wide';
const { site, wait } = require('./feel.js');
const from = +(process.argv[4] || 1);
site(async (s) => {
  await s.loaded();
  await s.jump(from);
  await wait(1500);
  await s.page.evaluate(() => {
    window.ups = [];
    const P = WebGL2RenderingContext.prototype, r = P.texImage2D, u = P.texSubImage2D, d = P.drawArrays;
    P.texImage2D = function (...a) { ups.push(['tex', Math.round(performance.now()), a[3], a[4]]); return r.apply(this, a); };
    P.texSubImage2D = function (...a) { ups.push(['sub', Math.round(performance.now()), a[4], a[5]]); return u.apply(this, a); };
    window.fr = [];
    const f = P.uniform4fv; let set = [];
    for (const n of ['uniform1f', 'uniform2f', 'uniform3f', 'uniform4f', 'uniform1fv', 'uniform2fv', 'uniform3fv', 'uniform4fv']) { const g = P[n]; P[n] = function (w, ...a) { set.push(a.map((v) => (typeof v === 'object' ? [...v].map((x) => +x.toFixed(3)).join(' ') : +v.toFixed(3))).join(',')); return g.call(this, w, ...a); }; }
    P.drawArrays = function (...a) { if (this.getParameter(this.VIEWPORT)[2] === this.canvas.width) { fr.push([Math.round(performance.now()), this.canvas.width, set.join('|')]); } set = []; return d.apply(this, a); };
  });
  await s.mark();
  await s.wheel(100);
  await wait(3500);
  const { t0, fr, ups } = await s.page.evaluate(() => ({ t0: __rec.events[0][1], fr, ups }));
  let was = '';
  for (const [t, w, k] of fr) {
    if (k.split('|').length < 8) continue;
    const a = was.split('|'), b = k.split('|'), diff = b.map((v, i) => (v !== a[i] ? `${i}: ${a[i]} > ${v}` : '')).filter(Boolean);
    if (t - t0 > 500) console.log(Math.round(t - t0), w, b.length, diff.length, diff.slice(0, 4).join('   ').slice(0, 260));
    was = k;
  }
  console.log('uploads', ups.map(([n, t, w, h]) => `${n} ${Math.round(t - t0)} ${w}x${h}`).join('; '));
}).catch((e) => console.error(e));
