function lanes(svg, { x, y, W, H, rings, boxes, top = 0 }) {
  const STEP = 6, REACH = 74, out = [];
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  for (const [r, wide, calm = 1] of rings) {
    const near = calm ? boxes.filter(([a, b, c, d]) => { const dx = [a - x, c - x], dy = [b - y, d - y], least = Math.hypot(a < x && c > x ? 0 : Math.min(...dx.map(Math.abs)), b < y && d > y ? 0 : Math.min(...dy.map(Math.abs))), most = Math.hypot(Math.max(...dx.map(Math.abs)), Math.max(...dy.map(Math.abs))); return least < r && most > r; }) : [];
    const n = Math.ceil(Math.PI * 2 * r / STEP), at = (i) => [x + r * Math.sin(i / n * Math.PI * 2), y + r * Math.cos(i / n * Math.PI * 2)];
    const seen = (px, py) => px > -12 && px < W + 12 && py > top - 12 && py < H + 12;
    const free = (px, py) => near.every(([a, b, c, d]) => px < a || px > c || py < b || py > d);
    let run = [];
    const cut = (open) => {
      if (run.length > 12) {
        const m = run.length - 1, outer = [], inner = [];
        run.forEach(([px, py], i) => {
          const end = Math.min(run.open ? 1e9 : i, open ? 1e9 : m - i) * STEP, w = wide / 2 * Math.sqrt(Math.min(1, (end + .5) / REACH)), k = w / r;
          outer.push(`${(px + (px - x) * k).toFixed(1)} ${(py + (py - y) * k).toFixed(1)}`);
          inner.push(`${(px - (px - x) * k).toFixed(1)} ${(py - (py - y) * k).toFixed(1)}`);
        });
        out.push(`M${outer.join('L')}L${inner.reverse().join('L')}Z`);
      }
      run = [];
    };
    for (let i = -Math.ceil(n / 2); i <= n / 2; i++) {
      const [px, py] = at(i);
      if (!seen(px, py)) cut(true);
      else if (!free(px, py)) cut(false);
      else {
        if (!run.length) run.open = !seen(...at(i - 1));
        run.push([px, py]);
      }
    }
    cut(false);
  }
  svg.innerHTML = `<path d="${out.join('')}"/>`;
}
