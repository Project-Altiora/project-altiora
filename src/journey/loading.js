const TOGETHER = 4, AGAIN = [500, 1500], NARROW = 740, SMALL = 4, GAP = 16;
const CUTS = {
  sky: { x: 632, width: 1124, height: 1080, full: [1920, 1080] },
  sea: { x: 740, width: 1020, height: 264, full: [1920, 330] },
  deck: { x: 0, width: 784, height: 411, full: [1920, 411] },
};

function uncut(source, { x, width, height, full }) {
  const whole = document.createElement('canvas'), small = full.map((v) => Math.round(v / SMALL));
  [whole.width, whole.height] = full;
  const pen = whole.getContext('2d', { alpha: false });
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(source, 0, height + GAP, ...small, 0, 0, ...full);
  pen.drawImage(source, 0, 0, width, height, x, 0, width, height);
  if (source.close) source.close();
  return whole;
}

const file = (media, name, narrow) => media[narrow && CUTS[name] ? name + '-narrow' : name];
const foreseen = new Map(), lent = new Map();

function ask(url, priority) {
  const answer = foreseen.get(url) || fetch(url, { priority }).then((a) => {
    if (!a.ok) throw new Error(a.status + ' ' + url);
    return a.blob();
  });
  foreseen.delete(url);
  return answer;
}

function foresee(url) {
  const answer = ask(url, 'low');
  answer.catch(() => {});
  foreseen.set(url, answer);
}

function createLoader(film, media, { narrow, needed, free, calm, poses, changed, failed }) {
  const asked = new Map(), decoded = new Map(), stale = new Set(), ready = new Set();
  const compiling = new Set(), linked = new Set(), prepared = new Set();
  let flying = 0, busy = false, over = false, broken = false;
  const address = (name) => file(media, name, narrow);
  const pause = (ms) => new Promise((go) => setTimeout(go, ms));
  const idle = () => new Promise((go) => (self.requestIdleCallback ? requestIdleCallback(go, { timeout: 180 }) : setTimeout(go, 24)));
  const next = () => (calm() ? idle() : new Promise((go) => requestAnimationFrame(() => setTimeout(go))));

  async function picture(url, priority) {
    const blob = await ask(url, priority);
    if (lent.get(url) === '') lent.set(url, URL.createObjectURL(blob));
    try {
      return await createImageBitmap(blob, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
    } catch {
      const image = new Image();
      image.src = URL.createObjectURL(blob);
      await image.decode();
      URL.revokeObjectURL(image.src);
      return image;
    }
  }

  async function bring(name, priority) {
    const url = address(name), cut = narrow && CUTS[name];
    asked.set(name, url);
    flying++;
    let source;
    for (let i = 0; !source; i++) {
      try {
        source = await picture(url, priority);
      } catch (e) {
        if (i === AGAIN.length) throw e;
        await pause(AGAIN[i]);
      }
    }
    flying--;
    if (asked.get(name) === url) decoded.set(name, { source, cut });
    look();
  }

  function look() {
    if (over) return;
    const list = needed(), now = film.live() && list.length ? list[0][3] : [];
    for (const name of new Set([...stale, ...list.flatMap((part) => part[3])])) {
      if (flying === TOGETHER) break;
      if (asked.get(name) !== address(name)) bring(name, now.includes(name) ? 'high' : 'low').catch(stop);
    }
    work();
  }

  function compiled(scene) {
    if (!compiling.has(scene)) {
      compiling.add(scene);
      film.linked(scene).then(() => {
        linked.add(scene);
        work();
      }, stop);
    }
    return linked.has(scene);
  }

  async function practise(part) {
    for (const s of poses(part)) {
      if (film.live()) film.queue.push(s);
      else {
        film.rehearse(s);
        await film.finished();
      }
    }
  }

  async function prepare(part) {
    await practise(part);
    prepared.add(part[0]);
    changed();
  }

  async function finish(part) {
    await practise(part);
    ready.add(part);
    changed();
  }

  async function hang(name) {
    const { source, cut } = decoded.get(name);
    decoded.delete(name);
    film.keep(name, cut ? uncut(source, cut) : source);
    await film.finished();
    if (stale.delete(name)) changed();
  }

  function job() {
    const list = needed();
    for (const name of stale) if (decoded.has(name)) return () => hang(name);
    for (const part of list) {
      if (!free(part)) continue;
      const name = part[3].find((n) => decoded.has(n));
      if (name) return () => hang(name);
      if (!part[3].every(film.has)) continue;
      if (prepared.has(part[0])) return () => finish(part);
      if (compiled(part[0])) return () => prepare(part);
    }
    const left = (ready.size ? SHOTS : list.slice(0, 1)).find((part) => !prepared.has(part[0]));
    return left && compiled(left[0]) && calm() ? () => prepare(left) : null;
  }

  async function work() {
    if (busy) return;
    busy = true;
    try {
      while (!over && job()) {
        await next();
        const task = !over && job();
        if (task) await task();
      }
    } catch (e) {
      stop(e);
    }
    busy = false;
  }

  function stop(e) {
    if (broken) return;
    broken = over = true;
    failed(e);
  }

  function rest(on) {
    over = on || broken;
    look();
  }

  function widen() {
    if (!narrow) return;
    for (const name in CUTS) {
      if (!asked.has(name)) continue;
      stale.add(name);
      decoded.delete(name);
    }
    narrow = false;
    look();
  }
  return { ready, look, widen, rest, close: () => (broken = over = true) };
}
