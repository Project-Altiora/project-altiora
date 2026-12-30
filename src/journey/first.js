(function (d, w, l) {
  var key = l.hash.replace(/^#\/?/, ''), name = key.split('#')[0], rest = key.slice(name.length);
  var moved = { explore: 'programmes/', team: 'team/', scholars: 'team/', start: 'start/' }[name];
  if (moved) return l.replace(moved + l.search + rest);
  if (/^(health|knowledge|opportunity)\//.test(key)) return l.replace('programmes/' + l.search + l.hash);
  var still = w.matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection || {}).saveData;
  if (still || !w.WebGL2RenderingContext || !w.ResizeObserver || !w.CSS || !CSS.supports('height', '1lvh')) return;
  d.classList.add('film');
  d.setAttribute('data-at', /^(health|knowledge|opportunity)$/.test(name) ? name : 'hero');
  var came = performance.getEntriesByType('navigation')[0];
  var was = w.history.state || {};
  if (!key && !was.lid && !was.leaf && (!came || came.type === 'navigate') && d.ownerDocument.referrer.indexOf(l.origin + '/') !== 0) d.classList.add('night');
})(document.documentElement, window, location);
