/* Team page: Show email (the address is never in the page; the server gives it one at a time) and Report. */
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
  [].forEach.call(document.querySelectorAll('[data-report]'), function(btn){
    btn.addEventListener('click', function(){
      var box = btn.closest('.member-actions'), msg = msgOf(btn);
      if(box.querySelector('form')) return;
      var f = document.createElement('form'), id = 'report-' + btn.getAttribute('data-report');
      f.className = 'report-form';
      f.innerHTML = '<label for="' + id + '">' + T('What is wrong with this profile?') + '</label><textarea id="' + id + '" rows="3" maxlength="500" aria-describedby="' + id + '-note"></textarea>' +
        '<p class="small muted" id="' + id + '-note">' + T('Write 10 to 500 characters. Only editors read this. Please leave out personal details.') + ' <a href="../privacy/">' + T('How we handle reports') + '</a></p>' +
        '<div class="btns" style="margin-top:8px"><button type="submit" class="btn small solid">' + T('Send to the editors') + '</button><button type="button" class="btn small" data-cancel>' + T('Cancel') + '</button></div>';
      box.insertBefore(f, msg);
      f.querySelector('textarea').focus();
      f.querySelector('[data-cancel]').addEventListener('click', function(){ f.remove(); btn.focus(); });
      f.addEventListener('submit', function(e){
        e.preventDefault();
        fetch(D.api + 'report', {method: 'POST', headers: {'Content-Type': 'application/json'}, cache: 'no-store',
          body: JSON.stringify({kind: 'profile', target: btn.getAttribute('data-report'), reason: f.querySelector('textarea').value})}).then(json).then(function(r){
          msg.textContent = r.code === 200 ? T('Thank you. An editor will look at it.') : document.documentElement.lang === 'en' && r.j.error ? r.j.error :
            r.code === 429 ? T('Too many reports from this connection. Try again later.') : r.code === 400 || r.code === 422 ? T('Please write between 10 and 500 characters.') :
            T('The report could not be sent. Try again later.');
          if(r.code === 200){ f.remove(); btn.hidden = true; }
        }).catch(function(){ msg.textContent = T('The report could not be sent. Try again later.'); });
      });
    });
  });
})();
