{
  const bar = document.querySelector('.bar'), menus = window.altioraMenus, slim = matchMedia('(max-width: 1020px), (max-height: 500px)');
  let film = null, head = null, on = null, veil = null, kept = [], home = menus.home;
  const steer = {
    slide(v) { if (film && film.motion.to < film.last) film.slide(v + 1); },
    drop() { if (film) film.drop(); },
    go(i, link) { if (!film) return false; const at = film.names.indexOf(link.dataset.scene); film.drop(); if (at < 0 || film.signal.aborted) return false; film.go(at); return true; },
  };
  function build() {
    if (head) {
      for (const d of menus.lists) menus.shut(d, true);
      head.end();
    }
    on = null;
    window.altioraHeader = head = createHeader(bar, menus, { ...steer, home });
    head.glass.hold(kept);
    head.glass.veil(veil);
    head.glass.set(menus.lists.some((d) => d.open) ? 1 : 0);
    head.glass.form(true);
    if (film) film.wake();
  }
  function over(now, reel, x) {
    if (!film) return false;
    const { glass } = head, open = x > film.last - 1, next = veil ? 'veil' : reel ? reel.gl : x === film.last || film.signal.aborted ? 'page' : 'none';
    if (next !== on) {
      on = next;
      if (next === 'none') glass.hush();
      else if (reel && !veil) glass.attach(reel.gl, film.wake);
      else glass.release();
    }
    if (!veil) return reel ? glass.run(now, open, x) : false;
    if (reel) { glass.meet(reel.gl); glass.under(reel.gl.canvas, open); }
    return false;
  }
  function meet() {
    const lid = window.altioraStage, next = lid && !lid.away && !lid.signal.aborted ? lid : null;
    if (next === film) return;
    film = next;
    on = null;
    if (film) film.lay(over);
    else head.glass.release();
  }
  window.altioraGuide = {
    get home() { return home; },
    aim(url) { head.aim(url); },
    turn(text) { home = text; meet(); head.turn(text); },
    hold(images) { head.glass.hold(kept = images); },
    veil(next) {
      veil = next;
      head.glass.veil(next);
      if (!film) return;
      film.redraw();
      if (next) head.glass.run(performance.now());
    },
  };
  document.addEventListener('stage', (e) => head.at(e.detail));
  slim.addEventListener('change', build);
  build();
  meet();
  window.altioraGlass = createGlass;
  document.dispatchEvent(new Event('glass'));
}
