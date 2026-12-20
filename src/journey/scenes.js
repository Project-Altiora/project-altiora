// Real links retain browser history, modifier clicks and open-in-new-tab.
const sectionLink = (i, label, style = '') =>
  '<a href="#' + data[i].id + '" data-to="' + i + '" class="' + style + '">' + label + '</a>';
// Keep template concatenation distinct from literal asset links in the build checker.
// prettier-ignore
const pageLink = (path, label, style = '') =>
  '<a class="' + style + '" href="'+text(path)+'">' + label + '</a>';
const otherPages = [
  ['What we do', 'programmes/'],
  ['Team', routes.team],
  ['Start here', routes.start],
].filter(([, path]) => path);
function sections(menu = false) {
  return (
    data
      .map((s, i) =>
        sectionLink(
          i,
          menu
            ? '<strong>' + s.title + '</strong>' + arrow
            : '<i style="--dot:' +
                s.dot +
                '"></i>' +
                s.title +
                '<span class="bar" style="background:' +
                s.dot +
                '"></span>',
        ),
      )
      .join('') +
    otherPages
      .map(([name, path]) =>
        pageLink(path, menu ? '<strong>' + name + '</strong>' + ne : name + (path === routes.start ? ne : '')),
      )
      .join('')
  );
}
function promptLink(i, label, icon, side) {
  const words = '<span>' + label + '<b>' + data[i].title + '</b></span>';
  return sectionLink(i, side === 'left' ? icon + words : words + icon, 'foot ' + side);
}
function programmeLink(s, label, style) {
  const entries = programmes[s.id];
  if (entries.length === 1) return pageLink(entries[0].url, label + ne, style);
  return (
    '<a class="' +
    style +
    '" data-list="' +
    s.id +
    '" aria-haspopup="dialog" href="programmes/#' +
    s.id +
    '">' +
    label +
    arrow +
    '</a>'
  );
}
function headline(s, i) {
  const primary = s.url
    ? pageLink(s.url, s.cta + ne, 'cta')
    : programmeLink(s, s.url === undefined && i === 2 ? s.extra : s.cta, 'cta');
  const secondary =
    i === 0 && s.path
      ? pageLink(s.path, s.extra + ne, 'textlink')
      : i === 2 && s.url
        ? programmeLink(s, s.extra, 'textlink')
        : '';
  return `<section class="view ${'HKO'[i]}" aria-label="${s.title}" inert>
    <div class="content">
      <h1 tabindex="-1">${s.title}<span class="caret" aria-hidden="true"></span></h1>
      <p class="tag">${s.tag}<br><em>${s.accent}</em></p>
      <p class="desc">${s.body}</p>
      <div class="actions">${primary}${secondary}</div>
    </div></section>`;
}
function art(id) {
  return '<img class="cover" alt="" draggable="false" decoding="async" data-art="' + id + '">';
}
function mount() {
  const region = localRegion();
  frame.innerHTML = `<div class="stage">
    <header class="head">
      ${sectionLink(0, '<span class="logo" aria-hidden="true"></span>Project Altiora', 'brand')}
      <nav class="nav" aria-label="Main">${sections()}</nav>
      <button type="button" class="mobile-menu" aria-haspopup="dialog">Menu ${icon('<path d="M2 9h20M2 15h20"/>')}</button>
    </header>
    <div class="world">
      <div class="coast" aria-hidden="true"><div class="pan">
        <div class="shore">
          <div class="evening">${art('tower')}<div class="sun"></div></div>
          <div class="sea">${art('ocean')}</div>
          <div class="photo">${art('portrait')}<div class="sunlight"></div></div>
        </div>
        <div class="aerial"><div class="pass">${art('aerial')}</div></div>
        <div class="dusk"></div><div class="beacon"></div>
      </div></div>
      <div class="orbit" aria-hidden="true"><div class="sky"><div class="planet">${art('sphere' + (region || ''))}</div></div></div>
      <div class="air" aria-hidden="true"></div>
      <div class="type">${data.map(headline).join('')}</div>
      <div class="wash" aria-hidden="true"></div><div class="bloom" aria-hidden="true"></div>
      <nav class="directions" aria-label="Journey">
        <div>${promptLink(1, 'Scroll to ', arrow, 'right')}</div>
        <div>${promptLink(0, 'Back to ', back, 'left')}${promptLink(2, 'Scroll to ', arrow, 'right')}</div>
        <div>${promptLink(1, 'Back to ', back, 'left')}${promptLink(0, 'Back to ', returnIcon, 'right')}</div>
      </nav>
    </div></div>`;
}
mount();
const images = new Map(all('[data-art]').map((img) => [img.dataset.art.replace(/\d+$/, ''), img]));
const decoding = new Map();
// Share the exact cover crop between export selection and the lens limits.
// offsetWidth would round fractional CSS pixels before multiplying by DPR.
function coverPixels(id, img) {
  const {width, height} = img.parentElement.getBoundingClientRect();
  const aspect = id === 'sphere' ? 1 : 1672 / 941;
  return Math.max(width, height * aspect) * devicePixelRatio;
}
// Numeric keys enumerate in ascending order. A null URL denotes the base export.
function sourceFor(id, img) {
  const key = img.dataset.art;
  const choices = tiers[key];
  if (!choices) return pics[key];
  const needed = Math.ceil(coverPixels(id, img) * peaks[id]);
  const phone = Math.min(innerWidth, innerHeight) < 620;
  const widths = Object.keys(choices).map(Number).filter(w => !phone || w < 3840);
  const width = widths.find(w => w >= needed) || widths[widths.length - 1];
  return choices[width] || pics[key];
}
function ready(id, priority = 'auto') {
  const img = images.get(id);
  const src = sourceFor(id, img);
  const current = decoding.get(id);
  if (current?.src === src) {
    if (priority === 'high' && img.fetchPriority !== 'high') img.fetchPriority = 'high';
    return current.done;
  }
  img.classList.remove('unavailable');
  img.fetchPriority = priority;
  img.src = src;
  const done = img.decode().catch(() => {
    if (!img.naturalWidth && img.getAttribute('src') === src) {
      if (src !== pics[img.dataset.art]) {
        img.src = pics[img.dataset.art];
        return img.decode().catch(() => img.classList.add('unavailable'));
      }
      img.classList.add('unavailable');
    }
  });
  decoding.set(id, { src, done });
  return done;
}
const required = [['portrait', 'ocean'], ['tower', 'ocean'], ['sphere']];
function prepare(i) {
  return Promise.all(required[i].map(id => ready(id, 'high')));
}
function neighbours(i) {
  // Get the first composition on screen before loading the other angles.
  prepare(i).then(() => requestAnimationFrame(() => {
    if (!w) reframe();
    if (motion.matches || trip.target !== i) return;
    for (const id of ['tower', 'sphere', 'portrait', 'ocean', 'aerial']) ready(id, 'low');
  }));
}
function showBox(title, html) {
  modal.innerHTML =
    '<button type="button" class="close" aria-label="Close">×</button><h2 id="box-title">' +
    title +
    '</h2>' +
    html;
  modal.showModal();
}
modal.addEventListener('click', (e) => {
  if (e.target.closest('.close')) modal.close();
  if (e.target !== modal) return;
  const b = modal.getBoundingClientRect();
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) modal.close();
});
