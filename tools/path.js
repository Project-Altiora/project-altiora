const geo = require(process.argv[2]);
const clamp = (x) => Math.max(0, Math.min(1, x));
const gapTo = ([x, y, r], [l, t, rr, b]) => Math.hypot(Math.max(l - x, 0, x - rr), Math.max(t - y, 0, y - b)) - r;
function look(share) {
  const res = geo.map((g) => {
    const [x, y, r] = g.globe, [lx, ly, lr] = g.land, less = lr / r;
    let letter = 1e9, at = 0, touch = 1;
    for (let a = 0; a <= 1.0001; a += .005) {
      const s = share(a), size = r * less ** s, left = Math.abs(1 - less) < .001 ? 1 - s : (less ** s - less) / (1 - less), d = [lx + (x - lx) * left, ly + (y - ly) * left, size], top = g.h * (1 - a);
      for (const [l, t, rr, b] of g.letter) { if (t + top > g.h) continue; const k = gapTo(d, [l, t + top, rr, b + top]); if (k < letter) { letter = k; at = a; } }
      if (touch === 1) for (const w of g.words) if (gapTo(d, w) < -1.5) { touch = a; break; }
    }
    return { id: g.lang + g.w + 'x' + g.h, letter, at, touch };
  });
  const L = [...res].sort((a, b) => a.letter - b.letter), T = [...res].sort((a, b) => a.touch - b.touch);
  return { letter: L.slice(0, 4).map((r) => `${r.id} ${r.letter.toFixed(0)}@${r.at.toFixed(2)}`).join('  '), touch: T.slice(0, 5).map((r) => `${r.id} ${r.touch.toFixed(3)}`).join('  '), bad: res.filter((r) => r.letter < 4).length };
}
for (const [stay, pow] of [[0, 1], [0, 1.25], [0, 1.5], [0, 1.75], [0, 2], [.05, 1], [.05, 1.25], [.05, 1.5], [.1, 1], [.1, 1.25], [.1, 1.5]]) {
  const r = look((a) => clamp((a - stay) / (1 - stay)) ** pow);
  console.log(`stay ${stay} pow ${pow}: too near ${r.bad} | letter ${r.letter}\n      touch ${r.touch}`);
}
