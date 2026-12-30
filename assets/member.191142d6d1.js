/* Team page: Show email (the address is never in the page; the server gives it one at a time). */
(function(){
  var D = JSON.parse(document.getElementById('page-data').textContent);
  function msgOf(btn){ return btn.closest('.member-actions').querySelector('[data-member-msg]'); }
  function json(r){ return r.json().then(function(j){ return {code: r.status, j: j}; }); }
  [].forEach.call(document.querySelectorAll('[data-show-email]'), function(btn){
    btn.addEventListener('click', function(){
      var msg = msgOf(btn);
      fetch(D.api + 'profile/' + encodeURIComponent(btn.getAttribute('data-show-email')) + '/email', {cache: 'no-store'}).then(json).then(function(r){
        if(r.code !== 200){ msg.textContent = document.documentElement.lang === 'en' && r.j.error || T('The email cannot be shown right now.'); return; }
        var a = document.createElement('a'); a.href = 'mailto:' + r.j.email; a.textContent = r.j.email;
        msg.textContent = ''; msg.appendChild(a); btn.hidden = true;
      }).catch(function(){ msg.textContent = T('The email cannot be shown right now.'); });
    });
  });
})();
