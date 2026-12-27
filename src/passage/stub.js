(function (d, w, n) {
  var s, end, inside = n && n.activation && n.activation.from;
  function add(e) {
    if (inside) e.setAttribute('blocking', 'render');
    d.head.appendChild(e);
  }
  function load() {
    if (s) return;
    s = d.createElement('script');
    s.src = new URL('PASSAGE', d.querySelector('link[rel=icon]').href);
    add(s);
    if (!inside || d.documentElement.hasAttribute('data-light')) return;
    end = Object.assign(d.createElement('link'), { rel: 'expect', href: n.activation.navigationType === 'traverse' ? '#end' : '#foot' });
    add(end);
    setTimeout(function () { end.remove(); }, 900);
  }
  if (inside) load();
  else ['pointermove', 'pointerdown', 'focusin'].forEach(function (e) { w.addEventListener(e, load, { once: true, passive: true }); });
})(document, window, window.navigation);
