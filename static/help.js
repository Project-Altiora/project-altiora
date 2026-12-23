/* Find local help: show services for the chosen country and need.
   The choice is never saved, never put in the address and never sent anywhere. */
(function(){
  var c = document.querySelector('[data-help-country]'), n = document.querySelector('[data-help-need]');
  if(!c || !n) return;
  var list = [].slice.call(document.querySelectorAll('#help-list .service'));
  var none = document.getElementById('help-none'), count = document.getElementById('help-count');
  function apply(){
    var cv = c.value, nv = n.value, shown = 0;
    list.forEach(function(s){
      var ok = (!cv || s.getAttribute('data-country') === cv) && (!nv || s.getAttribute('data-need') === nv);
      s.hidden = !ok; if(ok) shown++;
    });
    none.hidden = shown > 0 || !list.length;
    if(cv === 'other') none.textContent = T('We have only checked services in a few countries so far. The directories below cover most countries.');
    else none.textContent = T('We have not checked a service for that choice yet. The directories below cover most countries.');
    count.textContent = (cv || nv) ? T(shown === 1 ? '{} checked service for that choice.' : '{} checked services for that choice.', shown) : '';
  }
  c.addEventListener('change', apply); n.addEventListener('change', apply);
  /* clear any choice the browser restored from history */
  c.value = ''; n.value = ''; apply();
})();
