function createMenus(bar) {
  const lists = [...bar.querySelectorAll('.menu, .langs-bar')], shown = (d) => d.open && !d.classList.contains('going');
  const ask = (d, what) => d.dispatchEvent(new CustomEvent(what, { bubbles: true, cancelable: true }));
  function open(d) {
    if (shown(d)) return;
    for (const o of lists) if (o !== d) shut(o, true);
    if (ask(d, 'unfold')) d.open = true;
  }
  function shut(d, now) {
    if (!d.open) return;
    if (now) ask(d, 'drop');
    if (now || (shown(d) && ask(d, 'fold'))) d.open = false;
  }
  for (const d of lists) {
    const button = d.querySelector('summary');
    button.addEventListener('click', (e) => { e.preventDefault(); shown(d) ? shut(d) : open(d); });
    d.addEventListener('click', (e) => { if (e.target.closest('a')) shut(d); });
    d.addEventListener('focusout', (e) => { if (e.relatedTarget && !d.contains(e.relatedTarget)) shut(d); });
    document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !shown(d)) return; shut(d); button.focus(); });
    document.addEventListener('click', (e) => { if (!d.contains(e.target)) shut(d); });
    addEventListener('pageshow', (e) => { if (e.persisted) shut(d, true); });
  }
  return { open, shut };
}
function startHeader(bar, make) {
  const menus = createMenus(bar), sizes = ['(max-width: 700px)', '(max-width: 1020px), (max-height: 500px)'].map((q) => matchMedia(q));
  let head = null, key = '';
  function build() {
    const now = sizes.map((q) => q.matches).join();
    if (now === key) return;
    key = now;
    for (const d of bar.querySelectorAll('.menu, .langs-bar')) menus.shut(d, true);
    if (head) head.end();
    head = make(bar, menus);
  }
  for (const q of sizes) q.addEventListener('change', build);
  build();
  return { menus, get head() { return head; } };
}
