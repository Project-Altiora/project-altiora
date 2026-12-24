/* Find local help: show services for the chosen country and need.
   The choice is never saved, never put in the address and never sent anywhere. */
(function(){
  var c = document.querySelector('[data-help-country]'), n = document.querySelector('[data-help-need]'), q = document.querySelector('[data-help-quiet]') || {};
  if(!c || !n) return;
  var list = [].slice.call(document.querySelectorAll('#help-list .service'));
  var none = document.getElementById('help-none'), count = document.getElementById('help-count');
  function apply(){
    var cv = c.value, nv = n.value, quiet = !!q.checked, shown = 0;
    list.forEach(function(s){
      var ok = (!cv || s.getAttribute('data-country') === cv) && (!nv || s.getAttribute('data-need') === nv) && (!quiet || s.hasAttribute('data-without-call'));
      s.hidden = !ok; if(ok) shown++;
    });
    none.hidden = shown > 0;
    none.firstChild.textContent = cv === 'other' ? T('We have only checked services in a few countries so far.') : T('We have not checked a service for that choice yet.');
    count.textContent = (cv || nv || quiet) ? T(shown === 1 ? '{} checked service for that choice.' : '{} checked services for that choice.', shown) : '';
  }
  c.addEventListener('change', apply); n.addEventListener('change', apply); if(q.addEventListener) q.addEventListener('change', apply);
  /* clear any choice the browser restored from history */
  function clear(){ c.value = ''; n.value = ''; q.checked = false; apply(); }
  window.addEventListener('pageshow', clear); clear();
})();
