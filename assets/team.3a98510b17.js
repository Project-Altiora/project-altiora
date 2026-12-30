// The generator has already applied the approval rules. Keep the full articles
// available without JavaScript and enhance those same rows on capable browsers.
(function () {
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
