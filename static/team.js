// The generator has already applied the approval rules. Keep the full articles
// available without JavaScript and enhance those same rows on capable browsers.
(function () {
  const root = document.documentElement,
    cards = Array.from(document.querySelectorAll('.member')),
    people = cards.filter((c) => c.id),
    many = people.length;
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
  if (!many || typeof HTMLDialogElement === 'undefined') return;

  const OPEN = 18,
    SHUT = 21,
    STEP = 16,
    SLIP = 6,
    RIM = 70;
  const calm = matchMedia('(prefers-reduced-motion: reduce)'),
    plain = matchMedia('(forced-colors: active)'),
    slim = matchMedia('(max-width:740px),(max-width:1100px) and (max-aspect-ratio:1/1)'),
    light = root.hasAttribute('data-light'),
    side = document.dir === 'rtl' ? -1 : 1;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
    who = (k) => ((k % many) + many) % many,
    still = () => calm.matches || plain.matches || light;
  const ARROW =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 12h19m-7-7 7 7-7 7"/></svg>';
  const button = (name, word, inside) => '<button type="button" class="profile-' + name + '" aria-label="' + word + '">' + inside + '</button>';

  const room = document.createElement('dialog');
  room.className = 'profile';
  room.setAttribute('aria-labelledby', 'profile-title');
  room.innerHTML =
    '<div class="profile-sky" aria-hidden="true"><i class="glow"></i><i class="arc"></i></div>' +
    '<div class="profile-side"><div class="profile-ways">' +
    button('previous', T('Previous profile'), ARROW) +
    '<span><span aria-hidden="true"></span><span class="sr-only"></span></span>' +
    button('next', T('Next profile'), ARROW) +
    button('close', T('Close profile'), T('Close') + ' ×') +
    '</div><div class="profile-text" aria-live="polite"></div></div><i class="rim"></i>';
  document.body.append(room);
  const [sky, box, previous, next, close] = ['sky', 'text', 'previous', 'next', 'close'].map((n) => room.querySelector('.profile-' + n)),
    glow = sky.firstChild;
  if (many < 2) for (const e of [previous, previous.nextSibling, next]) e.hidden = true;

  const spring = (at) => ({ at, goal: at, speed: 0 });
  function advance(s, stiff, dt) {
    const gap = s.at - s.goal,
      push = s.speed + stiff * gap,
      fade = Math.exp(-stiff * dt);
    s.at = s.goal + (gap + push * dt) * fade;
    s.speed = (s.speed - stiff * push * dt) * fade;
  }
  const door = spring(0),
    seat = spring(0),
    faces = new Map(),
    stars = new Map(Array.from(document.querySelectorAll('.system .who'), (w) => [w.getAttribute('href').slice(1), w.querySelector('.disc')]));
  let size = null,
    opener = null,
    lander = null,
    flyer = null,
    clear = 0,
    veil = 0,
    loop = 0,
    last = 0,
    hand = null;

  function survey() {
    const w = room.clientWidth,
      h = room.clientHeight,
      from = sky.getBoundingClientRect().left;
    if (slim.matches) {
      const big = clamp(h * 0.13, 64, 128),
        arc = w * 1.15;
      size = { w, h, from, big, small: big * 0.42, arc, turn: Math.asin(w / 2 / arc), x: w / 2, y: big + clamp(h * 0.045, 24, 48), slim: true };
    } else {
      const big = Math.min(h * 0.25, w * 0.142, 270),
        arc = h * 0.8,
        small = Math.max(big * 0.22, 27);
      size = { w, h, from, big, small, arc, turn: Math.asin((h / 2 - small - h * 0.022) / arc), x: side > 0 ? w * 0.265 : w * 0.735, y: h / 2 };
    }
    for (const [k, v] of Object.entries({ big: size.big, x: size.x, y: size.y, arc: size.arc })) room.style.setProperty('--' + k, v + 'px');
  }
  function spot(d) {
    const turn = d * size.turn,
      r = size.small + ((size.big - size.small) * (1 + Math.cos(Math.PI * Math.min(1, Math.abs(d))))) / 2;
    const across = size.arc * Math.sin(turn),
      away = size.arc * (1 - Math.cos(turn));
    return size.slim ? { x: size.x + side * across, y: size.y - away, r } : { x: size.x - side * away, y: size.y + across, r };
  }
  function origin() {
    const b = lander.getBoundingClientRect();
    return { x: (b.left + b.right) / 2 - size.from, y: (b.top + b.bottom) / 2, r: b.width / 2 };
  }
  const mixed = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, r: a.r + (b.r - a.r) * t });
  const night = (from, p) => {
    const far = Math.hypot(Math.max(from.x, size.w - from.x), Math.max(from.y, size.h - from.y));
    return from.r + (far - from.r) * (1 - (1 - p) ** 1.7);
  };

  function face(k) {
    if (faces.has(k)) return faces.get(k);
    const e = document.createElement('span'),
      avatar = people[who(k)].querySelector('.avatar').cloneNode(true),
      image = avatar.querySelector('img');
    e.className = 'face';
    if (image) Object.assign(image, { loading: 'eager', decoding: 'sync' });
    e.append(avatar);
    e.dataset.seat = k;
    sky.append(e);
    faces.set(k, e);
    return e;
  }
  function enlarge(k) {
    const e = face(k),
      { full } = e.firstChild.dataset;
    if (!full || e.full) return;
    const image = (e.full = new Image());
    image.alt = '';
    image.src = full;
    image.decode().then(
      () => e.firstChild.append(image),
      () => {},
    );
  }
  function draw() {
    const p = clamp(door.at, 0, 1),
      from = p < 1 && origin();
    for (let k = Math.ceil(seat.at - 1.9); k <= seat.at + 1.9; k++) if (many > 1 || k === seat.goal) face(k);
    for (const [k, e] of faces) {
      const d = k - seat.at,
        first = e === flyer;
      if (Math.abs(d) > 1.95 && !(first && p < 1)) {
        e.remove();
        faces.delete(k);
        continue;
      }
      let at = spot(first ? d : d * (1.7 - 0.7 * p));
      if (first && p < 1) at = mixed(from, at, p);
      e.style.transform = `translate(${at.x - size.big}px,${at.y - size.big}px) scale(${at.r / size.big})`;
      e.style.opacity = first ? '' : p * p;
      e.classList.toggle('now', k === seat.goal);
      if (first) e.style.setProperty('--dusk', 1 - p);
      if (first && p < 1) glow.style.cssText = `translate:${at.x}px ${at.y}px;scale:${at.r / size.big};opacity:${0.75 * p}`;
    }
    if (p === 1) glow.style.cssText = '';
    box.style.opacity = veil < 1 ? veil : '';
    if (p < 1) {
      const r = night(from, p);
      room.style.clipPath = `circle(${r}px at ${from.x + size.from}px ${from.y}px)`;
      for (const [k, v] of Object.entries({ r, 'from-x': from.x + size.from, 'from-y': from.y, thick: Math.min(RIM, r * 0.34) })) room.style.setProperty('--' + k, v + 'px');
      room.style.setProperty('--lit', p);
    }
  }
  function words() {
    const at = Array.from(box.children, (e) => e.getBoundingClientRect()).filter((b) => b.width);
    const b = { left: Math.min(...at.map((r) => r.left)) - size.from, right: Math.max(...at.map((r) => r.right)) - size.from, top: Math.min(...at.map((r) => r.top)), bottom: Math.min(size.h, Math.max(...at.map((r) => r.bottom))) };
    const from = origin(),
      to = spot(0),
      corner = Math.hypot(Math.max(Math.abs(from.x - b.left), Math.abs(from.x - b.right)), Math.max(Math.abs(from.y - b.top), Math.abs(from.y - b.bottom)));
    for (let p = 1; p > 0; p -= 0.02) {
      const c = mixed(from, to, p);
      if (Math.hypot(c.x - clamp(c.x, b.left, b.right), c.y - clamp(c.y, b.top, b.bottom)) < c.r || night(from, p) < corner) return p + 0.02;
    }
    return 0;
  }
  function tick(now) {
    const dt = clamp((now - last) / 1000, 0.001, 0.05);
    last = now;
    advance(door, door.goal ? OPEN : SHUT, dt);
    if (!hand) advance(seat, STEP, dt);
    const shown = hand ? 1 - Math.abs(seat.at - seat.goal) * 2.6 : door.goal && door.at >= clear ? 1 : 0;
    veil = clamp(shown, veil - dt / 0.06, veil + dt / 0.12);
    const there = Math.abs(door.at - door.goal) < 0.002 && Math.abs(door.speed) < 0.05,
      seated = !hand && Math.abs(seat.at - seat.goal) < 0.001 && Math.abs(seat.speed) < 0.02;
    if (there) Object.assign(door, { at: door.goal, speed: 0 });
    if (seated) Object.assign(seat, { at: seat.goal, speed: 0 });
    if (there && !door.goal) return finish();
    draw();
    if (there && seated && veil === 1) return rest();
    loop = requestAnimationFrame(tick);
  }
  function run() {
    if (loop) return;
    room.classList.add('moving');
    last = performance.now() - 16;
    tick(last + 16);
  }
  function rest() {
    loop = 0;
    flyer = null;
    room.classList.remove('moving');
    room.style.clipPath = '';
    enlarge(seat.goal);
  }
  function finish() {
    cancelAnimationFrame(loop);
    loop = veil = 0;
    Object.assign(door, spring(0));
    room.classList.remove('moving', 'folding');
    room.style.clipPath = '';
    room.inert = false;
    if (lander) lander.classList.remove('out');
    lander = flyer = null;
    for (const e of faces.values()) e.remove();
    faces.clear();
    if (!room.open) box.replaceChildren();
  }

  function say(k) {
    const article = people[who(k)],
      name = document.createElement('h2'),
      group = article.closest('.group');
    name.dir = 'auto';
    name.id = 'profile-title';
    name.textContent = article.querySelector('h3').textContent;
    const parts = [name];
    if (group) {
      const over = document.createElement('p');
      over.className = 'eyebrow';
      over.textContent = group.querySelector('h2').textContent;
      parts.unshift(over);
    }
    for (const p of article.querySelectorAll('.works, p, .review')) {
      const copy = p.cloneNode(true);
      for (const x of copy.querySelectorAll('[id]')) {
        x.removeAttribute('id');
        x.removeAttribute('aria-labelledby');
      }
      if (copy.matches('.statement')) copy.classList.toggle('long', copy.textContent.length > 180);
      parts.push(copy);
    }
    box.replaceChildren(...parts);
    room.scrollTop = 0;
    room.classList.toggle('more', room.scrollHeight > room.clientHeight + 2);
    const [count, told] = previous.nextSibling.children;
    count.textContent = who(k) + 1 + ' / ' + many;
    told.textContent = T('Profile {} of {}', who(k) + 1, many);
  }
  const there = (e) => {
    const b = e.getBoundingClientRect(),
      y = (b.top + b.bottom) / 2;
    return y > 40 && y < innerHeight - 20;
  };
  function place(i) {
    const row = (opener && (opener.id || opener.dataset.person) === people[i].id ? opener : people[i]).querySelector('.avatar'),
      star = stars.get(people[i].id),
      ways = [row, star].filter((e) => e && e.getClientRects().length);
    if (!opener) ways.reverse();
    return ways.find(there) || ways[0];
  }
  function land(e) {
    if (lander) lander.classList.remove('out');
    lander = e;
    lander.classList.add('out');
    if (!there(e)) e.scrollIntoView({ block: 'center', behavior: 'instant' });
  }

  function open(i, card, from) {
    const again = room.classList.contains('folding') && who(seat.goal) === i;
    if (room.classList.contains('folding') && !again) finish();
    opener = card;
    if (!again) {
      Object.assign(seat, spring(i));
      say(i);
    }
    room.classList.remove('folding');
    room.inert = false;
    room.showModal();
    room.scrollTop = 0;
    survey();
    close.focus({ preventScroll: true });
    door.goal = 1;
    enlarge(i);
    if (still() || !from) {
      Object.assign(door, spring(1));
      veil = 1;
      draw();
      rest();
    } else {
      if (!again) land(from);
      flyer = flyer || face(i);
      clear = words();
      run();
    }
    note();
  }
  function shut() {
    if (!room.open) return;
    const i = who(seat.goal),
      home = place(i);
    hand = null;
    room.classList.add('folding');
    room.inert = true;
    room.close();
    door.goal = 0;
    const row = opener && (opener.id || opener.dataset.person) === people[i].id ? opener : people[i];
    if (still()) finish();
    else {
      if (door.at > 0.97) {
        land(home);
        flyer = face(seat.goal);
        sky.append(flyer);
      }
      run();
    }
    row.querySelector('.profile-link').focus({ preventScroll: true });
    note();
  }
  function step(by) {
    seat.goal += by;
    veil = 0;
    say(seat.goal);
    enlarge(seat.goal);
    if (still()) {
      seat.at = seat.goal;
      veil = 1;
      draw();
      rest();
    } else run();
    note();
  }

  let waiting = 0;
  const known = (hash) => people.findIndex((c) => '#' + c.id === hash);
  function note() {
    if (waiting) return;
    const want = room.open ? '#' + people[who(seat.goal)].id : '',
      state = history.state;
    if (want === location.hash || (!want && known(location.hash) < 0)) return;
    if (want && known(location.hash) < 0) {
      history.scrollRestoration = 'manual';
      history.pushState({ ...state, person: true }, '', want);
    } else if (want) history.replaceState(state, '', want);
    else if (state && state.person) {
      waiting = setTimeout(arrived, 700);
      history.back();
    } else history.replaceState(state, '', location.pathname + location.search);
  }
  function arrived() {
    clearTimeout(waiting);
    waiting = 0;
    if (!room.open) history.scrollRestoration = 'auto';
    note();
  }
  window.addEventListener('hashchange', () => {
    if (waiting) return arrived();
    const i = known(location.hash);
    if (i < 0) shut();
    else if (!room.open || i !== who(seat.goal)) {
      if (room.open) step(i - who(seat.goal));
      else open(i, null, place(i));
    }
  });

  room.addEventListener('scroll', () => room.classList.toggle('under', room.scrollTop > 4), { passive: true });
  previous.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));
  close.addEventListener('click', shut);
  sky.addEventListener('click', (e) => {
    const f = e.target.closest('.face');
    if (f && +f.dataset.seat !== seat.goal) step(Math.sign(f.dataset.seat - seat.goal));
  });
  let touch = null;
  room.addEventListener('pointerdown', (e) => {
    touch = e.isPrimary && e.pointerType !== 'mouse' && slim.matches && many > 1 && room.open ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: seat.at, time: e.timeStamp, last: e.clientX, speed: 0 } : null;
  });
  room.addEventListener('pointermove', (e) => {
    if (!touch || e.pointerId !== touch.id) return;
    const x = e.clientX - touch.x,
      y = e.clientY - touch.y;
    if (!hand) {
      if (Math.max(Math.abs(x), Math.abs(y)) < SLIP) return;
      if (Math.abs(y) > Math.abs(x)) return (touch = null);
      hand = touch;
      room.setPointerCapture(e.pointerId);
    }
    const time = Math.max(1, e.timeStamp - hand.time),
      by = (-side * (e.clientX - hand.last)) / (size.w / 2);
    hand.speed += ((by / time) * 1000 - hand.speed) * Math.min(1, time / 40);
    Object.assign(hand, { time: e.timeStamp, last: e.clientX });
    if (still()) return;
    seat.at = clamp(hand.at - (side * x) / (size.w / 2), seat.goal - 1, seat.goal + 1);
    seat.speed = 0;
    run();
  });
  for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'])
    room.addEventListener(kind, (e) => {
      if (!hand || e.pointerId !== hand.id || (kind === 'lostpointercapture' && e.target !== room)) return;
      const { speed, x, last } = hand,
        gone = -side * (last - x),
        way = Math.sign(e.timeStamp - hand.time < 90 && Math.abs(speed) > 0.25 ? speed : gone);
      hand = touch = null;
      if (kind !== 'pointercancel' && way === Math.sign(gone) && way) step(way);
      if (!still()) seat.speed = clamp(speed, -6, 6);
    });
  room.addEventListener('cancel', (e) => {
    e.preventDefault();
    shut();
  });
  room.addEventListener('close', () => {
    if (room.open || room.classList.contains('folding') || !box.firstChild) return;
    finish();
    note();
  });
  room.addEventListener('keydown', (e) => {
    const by = { ArrowRight: side, ArrowLeft: -side }[e.key];
    if (!by || many < 2 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    step(by);
  });
  window.addEventListener('resize', () => {
    if (!room.open) return room.classList.contains('folding') && finish();
    survey();
    draw();
  });

  document.addEventListener(
    'click',
    (e) => {
      const star = e.target.closest && e.target.closest('.system .who');
      if (!star || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const i = known(star.getAttribute('href'));
      if (i < 0) return;
      e.preventDefault();
      open(i, null, star.querySelector('.disc'));
    },
  );
  const broken = (img) => img instanceof HTMLImageElement && img.closest('.avatar') && img.remove();
  document.addEventListener('error', (e) => broken(e.target), true);
  for (const article of cards) {
    const link = document.createElement('button');
    link.type = 'button';
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-labelledby', article.querySelector('h3').id);
    link.className = 'profile-link';
    link.addEventListener('click', () => open(known('#' + (article.id || article.dataset.person)), article, article.querySelector('.avatar')));
    article.append(link);
    const image = article.querySelector('img');
    if (image && image.complete && !image.naturalWidth) broken(image);
  }
  for (const list of document.querySelectorAll('.team')) list.classList.add('directory');
  // Revalidate after a back-forward cache restore, including withdrawals.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) location.reload();
  });
  if (known(location.hash) >= 0) open(known(location.hash), null, null);
})();
