const seeded = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function fourier(n) {
  const bits = Math.log2(n), flip = new Uint16Array(n), c = new Float32Array(n / 2), s = new Float32Array(n / 2);
  for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); flip[i] = r; }
  for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(2 * Math.PI * i / n); s[i] = Math.sin(2 * Math.PI * i / n); }
  const line = (re, im) => {
    for (let i = 0; i < n; i++) { const j = flip[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let size = 2; size <= n; size *= 2) {
      const half = size / 2, step = n / size;
      for (let i = 0; i < n; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
        const a = i + j, b = a + half, x = re[b] * c[k] - im[b] * s[k], y = re[b] * s[k] + im[b] * c[k];
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
      }
    }
  };
  const x = new Float32Array(n), y = new Float32Array(n);
  return (re, im) => {
    for (let r = 0; r < n; r++) line(re.subarray(r * n, r * n + n), im.subarray(r * n, r * n + n));
    for (let k = 0; k < n; k++) {
      for (let r = 0; r < n; r++) { x[r] = re[r * n + k]; y[r] = im[r * n + k]; }
      line(x, y);
      for (let r = 0; r < n; r++) { re[r * n + k] = x[r]; im[r * n + k] = y[r]; }
    }
  };
}

function waves({ n = 256, length, slope, from, to, spread = 2, aim = 0, chop = 1, seed = 1, tilt = 0 }) {
  const random = seeded(seed), fft = fourier(n), size = n * n, pairs = [0, 1, 2].map(() => [new Float32Array(size), new Float32Array(size)]);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  let sum = 0;
  const modes = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const mx = i < n / 2 ? i : i - n, my = j < n / 2 ? j : j - n, a = gauss(), b = gauss();
    if (!mx && !my || Math.abs(mx) === n / 2 || Math.abs(my) === n / 2) continue;
    const kx = 2 * Math.PI * mx / length, ky = 2 * Math.PI * my / length, k = Math.hypot(kx, ky), wave = 2 * Math.PI / k;
    const low = Math.exp(-Math.pow(wave / from, 2.5)), high = 1 - Math.exp(-Math.pow(wave / to, 2.5));
    const way = Math.cos(Math.atan2(ky, kx) - aim), fan = 0.12 + Math.pow(Math.max(0, way), 2 * spread);
    const h = Math.sqrt(low * high * fan) * Math.pow(k, -2 + tilt);
    sum += h * h * k * k;
    modes.push([j * n + i, kx, ky, k, h * a, h * b]);
  }
  const gain = slope / Math.sqrt(2 * sum);
  for (const [at, kx, ky, k, a, b] of modes) {
    const hr = a * gain, hi = b * gain, dx = chop * kx / k, dy = chop * ky / k;
    const put = (p, ar, ai, br, bi) => { pairs[p][0][at] += ar - bi; pairs[p][1][at] += ai + br; };
    put(0, hr, hi, 0, 0);
    put(1, -kx * hi, kx * hr, -ky * hi, ky * hr);
    put(2, dx * hi, -dx * hr, dy * hi, -dy * hr);
  }
  for (const [re, im] of pairs) fft(re, im);
  const [height] = pairs[0], [sx, sy] = pairs[1], [px, py] = pairs[2], cell = length / n;
  const real = (a) => a, out = new Float32Array(size * 4), mask = n - 1;
  const read = (f, x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, i0 = i & mask, i1 = (i + 1) & mask, j0 = (j & mask) * n, j1 = ((j + 1) & mask) * n; return (f[j0 + i0] * (1 - a) + f[j0 + i1] * a) * (1 - b) + (f[j1 + i0] * (1 - a) + f[j1 + i1] * a) * b; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let x = i, y = j;
    for (let q = 0; q < 5; q++) { const u = read(px, x, y) / cell, v = read(py, x, y) / cell; x = i - u; y = j - v; }
    const o = (j * n + i) * 4;
    out[o] = real(read(sx, x, y)); out[o + 1] = read(sy, x, y); out[o + 2] = read(height, x, y);
  }
  let mean = 0;
  for (let o = 0; o < out.length; o += 4) mean += out[o + 2];
  mean /= size;
  for (let o = 0; o < out.length; o += 4) { out[o + 2] -= mean; out[o + 3] = out[o] * out[o] + out[o + 1] * out[o + 1]; }
  return out;
}
if (typeof module !== 'undefined') module.exports = { waves, seeded };
