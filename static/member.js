(function(){
  if(window.altioraEmail) return;
  window.altioraEmail = 1;
  var api = new URL('../api/profile/', document.currentScript.src).href;
  document.addEventListener('click', function(e){
    var btn = e.target.closest('[data-show-email]');
    if(!btn) return;
    var msg = btn.closest('.member-actions').querySelector('[data-member-msg]'), sorry = msg.querySelector('span');
    function fail(words){ sorry.textContent = words || sorry.textContent; msg.replaceChildren(sorry); sorry.hidden = false; }
    fetch(api + encodeURIComponent(btn.getAttribute('data-show-email')) + '/email', {cache: 'no-store'}).then(function(r){ return r.json().then(function(j){ return {code: r.status, j: j}; }); }).then(function(r){
      if(r.code !== 200) return fail(document.documentElement.lang === 'en' && r.j.error);
      var a = document.createElement('a'); a.href = 'mailto:' + r.j.email; a.textContent = r.j.email;
      msg.replaceChildren(a); btn.hidden = true;
    }).catch(function(){ fail(); });
  });
})();
