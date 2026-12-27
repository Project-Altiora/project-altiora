// The generator has already applied the approval rules. Keep the full articles
// available without JavaScript and enhance those same rows on capable browsers.
(function () {
  const root = document.documentElement,
    signs = ['pointermove', 'pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'];
  let rest = '';
  function wake(e) {
    if (e && e.type === 'pointermove') {
      const at = e.clientX + ' ' + e.clientY;
      rest = rest || at;
      if (at === rest) return;
    }
    root.classList.add('awake');
    for (const k of signs) window.removeEventListener(k, wake, true);
  }
  if (window.navigation && navigation.activation && navigation.activation.from) wake();
  else for (const k of signs) window.addEventListener(k, wake, { capture: true, passive: true });
  const calm = matchMedia('(prefers-reduced-motion: reduce)'),
    tall = matchMedia('(max-width:740px)');
  const ROUND = Math.PI * 2,
    SLIP = 6,
    FLOAT = 1100,
    LEAD = 150;
  function orbit(system) {
    const people = Array.from(system.querySelectorAll('.who'), (who) => ({ who, disc: who.firstElementChild, o: who.dataset.o.split(' ').map(Number) }));
    let rings = [],
      held = null,
      loop = 0,
      dragged = false;
    const place = (p, turn) => {
      const { a, b, cos, sin } = rings[p.ring],
        x = -Math.cos(p.at + turn) * a,
        near = Math.sin(p.at + turn),
        y = near * b;
      return { x: (x * cos - y * sin) * rings.way, y: x * sin + y * cos, size: 0.97 + 0.15 * near, layer: near < -0.5 ? -1 : 6 + Math.round(8 * near) };
    };
    function measure() {
      const [tilt, ...axes] = system.dataset[tall.matches ? 'tall' : 'wide'].split(' ').map(Number),
        lean = (tilt * Math.PI) / 180;
      const unit = system.clientHeight / system.style.getPropertyValue(tall.matches ? '--g' : '--h');
      rings = [];
      for (let i = 0; i < axes.length; i += 2) rings.push({ a: axes[i] * system.clientWidth, b: axes[i + 1] * unit, cos: Math.cos(lean), sin: Math.sin(lean), at: 0 });
      rings.way = document.dir === 'rtl' ? -1 : 1;
      rings.middle = system.style.getPropertyValue(tall.matches ? '--n' : '--m') * unit;
      for (const p of people) {
        const [ring, at] = p.o.slice(tall.matches ? 2 : 0);
        Object.assign(p, { ring, at: (at / 240) * ROUND });
        p.home = place(p, 0);
      }
    }
    function draw() {
      for (const p of people) {
        const now = place(p, rings[p.ring].at),
          far = Math.hypot(now.x, now.y) || 1;
        p.disc.style.transform = `translate(${now.x - p.home.x}px,${now.y - p.home.y}px) scale(${now.size / p.home.size})`;
        p.who.style.zIndex = now.layer;
        p.who.style.setProperty('--A', (-now.x / far) * rings.way);
        p.who.style.setProperty('--B', -now.y / far);
      }
    }
    function rest() {
      cancelAnimationFrame(loop);
      loop = 0;
      held = null;
      system.classList.remove('turning', 'landing');
      for (const p of people) {
        p.disc.style.transform = p.who.style.zIndex = '';
        p.who.style.removeProperty('--A');
        p.who.style.removeProperty('--B');
      }
      rings = [];
    }
    function spot(e, { a, b, cos, sin }) {
      const r = system.getBoundingClientRect(),
        x = (e.clientX - r.left - r.width / 2) * rings.way,
        y = e.clientY - r.top - rings.middle;
      return { x: (x * cos + y * sin) / a, y: (y * cos - x * sin) / b };
    }
    function near(e) {
      const on = people.find((p) => p.who.contains(e.target)),
        off = (ring) => Math.abs(Math.hypot(...Object.values(spot(e, ring))) - 1);
      return on ? rings[on.ring] : rings.reduce((best, ring) => (off(ring) < off(best) ? ring : best));
    }
    function sweep(e) {
      const was = held.spot,
        { x, y } = (held.spot = spot(e, held.ring));
      if (held.flat) return x - was.x;
      const by = Math.atan2(y, -x) - Math.atan2(was.y, -was.x);
      return Math.max(-0.7, Math.min(0.7, by - ROUND * Math.round(by / ROUND)));
    }
    function fly(began) {
      const { speed } = held,
        ahead = (Math.abs(speed) > 0.4 ? speed : held.way) > 0,
        rounds = rings.map((ring) => ring.at / ROUND),
        goal = (ahead ? Math.ceil(Math.max(...rounds) - 0.003) : Math.floor(Math.min(...rounds) + 0.003)) * ROUND;
      held = null;
      rings.forEach((ring, i) => {
        const way = goal - ring.at,
          swift = speed * way > 0 ? (2200 * way) / speed : FLOAT,
          time = Math.max(300, Math.min(swift, (FLOAT - LEAD * (rings.length - 1 - i)) * Math.min(1, 0.35 + Math.abs(way) / 5)));
        Object.assign(ring, { from: ring.at, way, time, kick: way ? Math.max(0, Math.min(2.4, (speed * time) / 1000 / way)) : 0 });
      });
      const step = (now) => {
        let left = 0,
          busy = false;
        for (const ring of rings) {
          const t = Math.max(0, Math.min(1, (now - began) / ring.time)),
            k = ring.kick;
          ring.at = ring.from + ring.way * (k * t + t * t * t * (10 - 6 * k + t * (8 * k - 15 + t * (6 - 3 * k))));
          left = Math.max(left, Math.abs(goal - ring.at));
          busy = busy || t < 1;
        }
        if (!busy) return rest();
        system.classList.toggle('landing', left < 0.04);
        draw();
        loop = requestAnimationFrame(step);
      };
      loop = requestAnimationFrame(step);
    }
    system.addEventListener('pointerdown', (e) => {
      dragged = false;
      if (e.button || !e.isPrimary || calm.matches || root.hasAttribute('data-light')) return;
      if (!rings.length) measure();
      const ring = near(e);
      held = { ring, id: e.pointerId, x: e.clientX, y: e.clientY, speed: 0, way: 0, time: e.timeStamp, turning: !!loop };
      held.spot = spot(e, ring);
      held.flat = Math.hypot(held.spot.x, held.spot.y) < 0.45;
      cancelAnimationFrame(loop);
      loop = 0;
    });
    system.addEventListener('pointermove', (e) => {
      if (!held || e.pointerId !== held.id) return;
      if (!dragged) {
        const x = Math.abs(e.clientX - held.x),
          y = Math.abs(e.clientY - held.y);
        if (Math.max(x, y) < SLIP) return;
        if (e.pointerType !== 'mouse' && y > x) return held.turning ? fly(performance.now()) : rest();
        dragged = true;
        system.setPointerCapture(e.pointerId);
        system.classList.add('turning');
      }
      system.classList.remove('landing');
      const by = sweep(e),
        time = Math.max(1, e.timeStamp - held.time);
      held.speed += ((by / time) * 1000 - held.speed) * Math.min(1, time / 40);
      held.way = by || held.way;
      held.time = e.timeStamp;
      for (const ring of rings) ring.at += by;
      if (!held.drawn) {
        held.drawn = true;
        requestAnimationFrame(() => {
          if (held) held.drawn = false;
          if (rings.length) draw();
        });
      }
    });
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'])
      system.addEventListener(kind, (e) => {
        if (!held || e.pointerId !== held.id || (kind === 'lostpointercapture' && e.target !== system)) return;
        if (e.timeStamp - held.time > 90) held.speed = 0;
        if (dragged || held.turning) fly(performance.now());
        else rest();
      });
    system.addEventListener(
      'click',
      (e) => {
        if (!dragged) return;
        dragged = false;
        e.preventDefault();
        e.stopPropagation();
      },
      true,
    );
    system.addEventListener('dragstart', (e) => e.preventDefault());
    addEventListener('resize', () => rings.length && rest());
    calm.addEventListener('change', rest);
  }
  if (!root.hasAttribute('data-light')) document.querySelectorAll('.system').forEach(orbit);
  const cards = Array.from(document.querySelectorAll('.member'));
  const people = cards.filter((c) => c.id);
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(
      (seen) => {
        for (const e of seen) {
          if (!e.isIntersecting) continue;
          e.target.classList.add('near');
          near.unobserve(e.target);
        }
      },
      { rootMargin: '200px' },
    );
    cards.forEach((c) => near.observe(c));
  } else cards.forEach((c) => c.classList.add('near'));
  if (!people.length || typeof HTMLDialogElement === 'undefined') return;

  const drawer = document.createElement('dialog');
  drawer.className = 'profile';
  drawer.setAttribute('aria-labelledby', 'profile-title');
  drawer.innerHTML =
    '<button type="button" class="profile-close" aria-label="' + T('Close profile') + '">' + T('Close') + ' ×</button>' +
    '<div class="profile-text" aria-live="polite"></div>' +
    '<button type="button" class="profile-next">' + T('Next profile') + ' <span class="arrow" aria-hidden="true">→</span></button>';
  document.body.append(drawer);
  const box = drawer.querySelector('.profile-text');
  const next = drawer.querySelector('.profile-next');
  const close = drawer.querySelector('.profile-close');
  let current = 0,
    origin = null;

  function open(i) {
    const article = cards[i];
    const parts = [];
    const avatar = article.querySelector('.avatar').cloneNode(true);
    if (avatar.dataset.full) {
      const image = avatar.querySelector('img') || new Image();
      image.alt = '';
      image.loading = 'eager';
      image.src = avatar.dataset.full;
      avatar.append(image);
    }
    const name = document.createElement('h2');
    name.dir = 'auto';
    name.id = 'profile-title';
    name.textContent = article.querySelector('h3').textContent;
    parts.push(avatar, name);
    for (const p of article.querySelectorAll('.works, p, .review')) {
      const copy = p.cloneNode(true);
      for (const x of copy.querySelectorAll('[id]')) {
        x.removeAttribute('id');
        x.removeAttribute('aria-labelledby');
      }
      parts.push(copy);
    }
    box.replaceChildren(...parts);
    current = i;
    if (!drawer.open) {
      origin = article.querySelector('.profile-link');
      drawer.showModal();
      close.focus({ preventScroll: true });
    } else {
      close.focus({ preventScroll: true });
    }
    drawer.scrollTop = 0;
  }
  function photoFallback(img) {
    if (!(img instanceof HTMLImageElement) || !img.closest('.avatar')) return;
    const avatar = img.closest('.avatar');
    avatar.textContent = avatar.parentElement.querySelector('h2, h3').textContent.slice(0, 1);
  }
  document.addEventListener('error', (e) => photoFallback(e.target), true);
  cards.forEach((article, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-labelledby', article.querySelector('h3').id);
    button.className = 'profile-link';
    button.addEventListener('click', () => open(i));
    article.append(button);
    const image = article.querySelector('img');
    if (image && image.complete && !image.naturalWidth) photoFallback(image);
  });
  for (const list of document.querySelectorAll('.team')) list.classList.add('directory');
  next.hidden = people.length < 2;
  next.addEventListener('click', () => {
    let i = current;
    do i = (i + 1) % cards.length;
    while (!cards[i].id);
    open(i);
  });
  close.addEventListener('click', () => drawer.close());
  drawer.addEventListener('click', (e) => {
    if (e.target !== drawer) return;
    const r = drawer.getBoundingClientRect();
    if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom)
      drawer.close();
  });
  drawer.addEventListener('close', () => {
    box.replaceChildren();
    if (people.some((p) => '#' + p.id === location.hash))
      history.replaceState(history.state, '', location.pathname + location.search);
    if (origin) origin.focus({ preventScroll: true });
  });
  function deepLink() {
    const i = cards.findIndex((c) => c.id && '#' + c.id === location.hash);
    if (i >= 0) open(i);
    else if (drawer.open) drawer.close();
  }
  window.addEventListener('hashchange', deepLink);
  // Revalidate after a back-forward cache restore, including withdrawals.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  });
  deepLink();
})();
