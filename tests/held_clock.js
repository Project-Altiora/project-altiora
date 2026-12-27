const HOLD = () => {
  const real = performance.now.bind(performance), raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window), queue = new Map();
  let t = 0, held = false, id = 0;
  performance.now = () => (held ? t : real());
  window.requestAnimationFrame = (f) => (held ? (queue.set(++id, f), id) : raf((now) => f(held ? t : now)));
  window.cancelAnimationFrame = (n) => (queue.delete(n) ? undefined : caf(n));
  window.hold = () => { t = real(); held = true; return new Promise((ok) => raf(() => raf(() => ok()))); };
  window.pass = (ms, step = 1000 / 60) => {
    for (let left = ms; left > .01; left -= step) {
      t += Math.min(left, step);
      const due = [...queue.values()];
      queue.clear();
      due.forEach((f) => f(t));
    }
    return queue.size;
  };
};

module.exports = { HOLD };
