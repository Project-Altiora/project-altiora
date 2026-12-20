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
        <div class="evening">${art('tower')}<div class="sun"></div></div>
        <div class="sea">${art('ocean')}</div><div class="ray"></div>
        <div class="photo">${art('portrait')}<div class="reflection"></div><div class="gleam"></div></div>
      </div></div>
      <div class="orbit" aria-hidden="true"><div class="sky"><div class="planet">${art('sphere' + (region || ''))}</div></div></div>
      <div class="type">${data.map(headline).join('')}</div>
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
function ready(id) {
  if (!decoding.has(id)) {
    const img = images.get(id);
    img.src = pics[img.dataset.art];
    decoding.set(
      id,
      img.decode().catch(() => {
        if (!img.naturalWidth) img.classList.add('unavailable');
      }),
    );
  }
  return decoding.get(id);
}
const required = [['portrait', 'ocean'], ['tower', 'ocean'], ['sphere']];
const prepare = (...indices) => Promise.all([...new Set(indices.flatMap((i) => required[i]))].map(ready));
function neighbours(i) {
  // Decode one adjacent shot ahead. Direct returns never need the tower.
  if (i === 1) prepare(0, 2);
  else if (i === 0) prepare(1);
  else prepare(0);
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
