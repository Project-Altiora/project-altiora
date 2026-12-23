/* Copy buttons for the message templates. The text stays selectable if copying is not allowed. */
(function(){
  document.addEventListener('click', function(e){
    var b = e.target.closest('[data-copy-from]'); if(!b) return;
    var ta = document.getElementById(b.getAttribute('data-copy-from')); if(!ta) return;
    var label = b.getAttribute('data-label') || b.textContent; b.setAttribute('data-label', label);
    function done(ok){
      b.textContent = ok ? T('Copied') : T('Select the text and copy it');
      if(!ok){ ta.focus(); ta.select(); }
      setTimeout(function(){ b.textContent = label; }, 2500);
    }
    function fallback(){ try { ta.focus(); ta.select(); done(document.execCommand('copy')); } catch(err) { done(false); } }
    if(navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(function(){ done(true); }, fallback);
    else fallback();
  });
  [].forEach.call(document.querySelectorAll('[data-copy-from]'), function(b){ b.setAttribute('aria-live', 'polite'); });
})();
