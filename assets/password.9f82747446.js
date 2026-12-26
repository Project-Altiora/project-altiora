(function(){
  function reveal(input){
    var name = input.getAttribute('data-secret') || 'password';
    var box = document.createElement('div'), b = document.createElement('button'), said = document.createElement('span');
    box.className = 'secret'; b.type = 'button'; b.className = 'btn small ghost'; said.className = 'sr-only'; said.setAttribute('role', 'status');
    input.spellcheck = false; input.setAttribute('autocapitalize', 'none'); input.setAttribute('autocorrect', 'off');
    input.parentNode.insertBefore(box, input); [input, b, said].forEach(function(e){ box.appendChild(e); });
    function show(on){ input.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-label', b.textContent + ' ' + name); }
    function hide(){ show(false); }
    b.addEventListener('click', function(){ show(input.type === 'password'); said.textContent = 'The ' + name + ' is ' + (input.type === 'text' ? 'shown.' : 'hidden.'); });
    if(input.form) input.form.addEventListener('submit', hide, true);
    addEventListener('pagehide', hide);
    hide();
  }
  window.AltioraPassword = reveal;
  [].forEach.call(document.querySelectorAll('input[type=password]'), reveal);
})();
