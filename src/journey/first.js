(function (d, w, l) {
  var key = l.hash.replace(/^#\/?/, ''), name = key.split('#')[0], rest = key.slice(name.length);
  var moved = { explore: 'programmes/', team: 'team/', scholars: 'team/', start: 'start/' }[name];
  if (moved) return l.replace(moved + l.search + rest);
  if (/^(health|knowledge|opportunity)\//.test(key)) return l.replace('programmes/' + l.search + l.hash);
  var still = w.matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection || {}).saveData;
  if (still || !w.WebGL2RenderingContext || !w.CSS || !CSS.supports('height', '1lvh')) return;
  d.setAttribute('data-film', '');
  if (w.matchMedia('(max-height:500px) and (max-width:1000px)').matches) return;
  d.classList.add('film');
  var first = /^(health|knowledge|opportunity)$/.test(name) ? name : 'hero';
  d.setAttribute('data-scene', first);
  if (first === 'opportunity') ['tone', 'top'].forEach(function (k) { d.setAttribute('data-' + k, 'dark'); });
  if ((history.state || {}).below) d.classList.add('below');
})(document.documentElement, window, location);
