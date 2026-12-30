{
  const bar = document.querySelector('.bar'), menus = window.altioraMenus, lid = window.altioraStage, slim = matchMedia('(max-width: 1020px), (max-height: 500px)');
  const film = lid && !lid.signal.aborted ? lid : null;
  let head = null, on = null;
  const steer = { home: bar.querySelector('.place').textContent, ...(film && {
    slide(v) { if (film.motion.to < film.last) film.slide(v + 1); },
    go(i, link) { const at = film.names.indexOf(link.dataset.scene); film.drop(); if (at < 0 || film.signal.aborted) return false; film.go(at); return true; },
  }) };
  function build() {
    for (const d of menus.lists) menus.shut(d, true);
    if (head) head.end();
    on = null;
    window.altioraHeader = head = createHeader(bar, menus, steer);
    head.glass.set(0);
    head.glass.form(true);
    if (film) film.wake();
  }
  function over(now, reel, x) {
    const next = reel ? reel.gl : x === film.last || film.signal.aborted ? 'page' : 'none', { glass } = head;
    if (next !== on) {
      on = next;
      if (reel) glass.attach(reel.gl, film.wake);
      else if (next === 'page') glass.release();
      else glass.hush();
    }
    return reel ? glass.run(now, x > film.last - 1) : false;
  }
  document.addEventListener('stage', (e) => head.at(e.detail));
  slim.addEventListener('change', build);
  build();
  if (film) film.lay(over);
  window.altioraGlass = createGlass;
  document.dispatchEvent(new Event('glass'));
}
