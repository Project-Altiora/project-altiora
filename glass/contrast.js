const { open } = require('../tools/three.js');
const fs = require('fs');
(async () => {
  const lin = (v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), L = (c) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]), ratio = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const day = [1, .973, .941], dusk = [.16, .06, .1], ink = [0x37, 0x1a, 0x26].map((v) => v / 255), light = [0xff, 0xf4, 0xe6].map((v) => v / 255), luma = (c) => Math.sqrt(c[0] ** 2 * .2126 + c[1] ** 2 * .7152 + c[2] ** 2 * .0722), cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  let low = [99, null], lown = [99, null], n = 0;
  for (let r = 0; r <= 1.001; r += .1) for (let g = 0; g <= 1.001; g += .1) for (let b = 0; b <= 1.001; b += .1) {
    const c = [r, g, b], l = luma(c), lit = Math.max(.22, cl((.61 - l) / Math.max(luma(day) - l, .001), 0, .92)), sunk = Math.max(.24, cl((l - .39) / Math.max(l - luma(dusk), .001), 0, .92));
    if (l > .43) { const k = ratio(mix(c, day, lit), ink); if (k < low[0]) low = [k, c]; }
    if (l < .56) { const k = ratio(mix(c, dusk, sunk), light); if (k < lown[0]) lown = [k, c]; }
    n++;
  }
  console.log('worst contrast of dark words', low[0].toFixed(2), low[1].map((v) => v.toFixed(1)).join(), '| of light words', lown[0].toFixed(2), lown[1].map((v) => v.toFixed(1)).join(), 'of', n, 'colours');
})();
