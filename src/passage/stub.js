(function (d, w, n) {
  var s, inside = n && n.activation && n.activation.from;
  function load() {
    if (s) return;
    s = d.createElement('script');
    s.src = new URL('PASSAGE', d.querySelector('link[rel=icon]').href);
    if (inside) s.setAttribute('blocking', 'render');
    d.head.appendChild(s);
  }
  if (inside) load();
  else ['pointermove', 'pointerdown', 'focusin'].forEach(function (e) { w.addEventListener(e, load, { once: true, passive: true }); });
})(document, window, window.navigation);
