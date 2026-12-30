function rose(name) {
  let seed = 7;
  for (const c of name) seed = (seed * 31 + c.codePointAt(0)) % 99991;
  const petals = 7 + seed % 10, twist = 2 + (seed >> 4) % 4, deep = 5 + (seed >> 7) % 3, strands = 6;
  let d = '';
  for (let j = 0; j < strands; j++) {
    for (let i = 0; i <= 360; i++) {
      const a = i / 180 * Math.PI, r = 91.5 + deep * Math.sin(petals * a + j / strands * Math.PI * 2) + (6.6 - deep) * Math.sin(petals * twist * a);
      d += `${i ? 'L' : 'M'}${(r * Math.sin(a)).toFixed(2)} ${(-r * Math.cos(a)).toFixed(2)}`;
    }
    d += 'Z';
  }
  return `<svg class="rose" viewBox="-100 -100 200 200" aria-hidden="true"><path d="${d}"/><circle r="83"/><circle r="99.4"/></svg>`;
}
