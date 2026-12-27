(function (d, w, l) {
  var key = l.hash.replace(/^#\/?/, ''), name = key.split('#')[0], rest = key.slice(name.length);
  var moved = { explore: 'programmes/', team: 'team/', scholars: 'team/', start: 'start/' }[name];
  if (moved) return l.replace(moved + l.search + rest);
  if (/^(health|knowledge|opportunity)\//.test(key)) return l.replace('programmes/' + l.search + l.hash);
  var still = w.matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection || {}).saveData;
  var past = w.navigation ? navigation.entries().length > 1 : history.length > 1 && !document.referrer, came = (performance.getEntriesByType('navigation')[0] || {}).type;
  if (!still && !key && !past && came === 'navigate' && w.CSS && CSS.supports('height', '1cqh') && !w.matchMedia('(forced-colors: active), (prefers-contrast: more)').matches) {
    d.classList.add('unlit');
    ['tone', 'top'].forEach(function (k) { d.setAttribute('data-' + k, 'dark'); });
  }
  if (still || !w.WebGL2RenderingContext || !w.CSS || !CSS.supports('height', '1lvh')) return;
  d.setAttribute('data-film', '');
  if (w.matchMedia('(max-height:500px) and (max-width:1000px)').matches) return;
  d.classList.add('film');
  var first = /^(health|knowledge|opportunity)$/.test(name) ? name : 'hero';
  d.setAttribute('data-scene', first);
  if (first === 'opportunity') ['tone', 'top'].forEach(function (k) { d.setAttribute('data-' + k, 'dark'); });
  if ((history.state || {}).below) d.classList.add('below');
})(document.documentElement, window, location);
