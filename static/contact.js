(function(){
  if(window.altioraContact) return;
  window.altioraContact = 1;
  var api = new URL('../api/contact/', document.currentScript.src).href;
  function json(r){ return r.json().then(function(j){ return {code: r.status, j: j}; }); }
  function field(id, label, ctl){ return '<div class="field"><label for="' + id + '">' + label + '</label>' + ctl + '<p class="field-error" id="' + id + '-err" hidden></p></div>'; }
  document.addEventListener('click', function(e){
      var btn = e.target.closest('[data-contact]');
      if(!btn) return;
      var box = btn.closest('.member-actions'), msg = box.querySelector('[data-member-msg]'), who = btn.getAttribute('data-contact');
      if(box.querySelector('form.contact-form')) return;
      fetch(api + encodeURIComponent(who), {cache: 'no-store'}).then(json).then(function(r){
        if(r.code !== 200){ msg.textContent = r.j.error || 'Contact requests are not open right now.'; return; }
        var started = r.j.started, f = document.createElement('form'), p = 'c-' + who + '-';
        f.className = 'contact-form'; f.noValidate = true;
        f.innerHTML = '<p class="small">' + (r.j.screening ? 'An editor reads your message first, then passes it on. ' : '') +
          'Leave out phone numbers, addresses and links. The member decides whether to reply.</p>' +
          '<div class="notice bad" tabindex="-1" hidden></div>' +
          field(p + 'name', 'Your name', '<input type="text" id="' + p + 'name" name="name" maxlength="200" autocomplete="name" spellcheck="false" autocorrect="off" dir="auto" aria-describedby="' + p + 'name-err">') +
          field(p + 'email', 'Your email address, for the reply', '<input type="email" id="' + p + 'email" name="email" maxlength="200" autocomplete="email" aria-describedby="' + p + 'email-err">') +
          field(p + 'message', 'Your message', '<textarea id="' + p + 'message" name="message" rows="4" maxlength="1000" dir="auto" aria-describedby="' + p + 'message-err"></textarea>') +
          '<div class="hp" aria-hidden="true"><label for="' + p + 'website">Leave this empty</label><input type="text" id="' + p + 'website" name="website" tabindex="-1" autocomplete="off"></div>' +
          '<div class="btns" style="margin-top:8px"><button type="submit" class="btn small solid">Send the request</button><button type="button" class="btn small" data-cancel>Cancel</button></div>';
        box.insertBefore(f, msg);
        f.elements.name.focus();
        f.querySelector('[data-cancel]').addEventListener('click', function(){ f.remove(); btn.focus(); });
        f.addEventListener('submit', function(e){
          e.preventDefault();
          var sum = f.querySelector('.notice');
          sum.hidden = true;
          [].forEach.call(f.querySelectorAll('.field-error'), function(x){ x.hidden = true; x.textContent = ''; });
          [].forEach.call(f.querySelectorAll('[aria-invalid]'), function(x){ x.removeAttribute('aria-invalid'); });
          [].forEach.call(f.querySelectorAll('button'), function(b){ b.disabled = true; });
          fetch(api + encodeURIComponent(who), {method: 'POST', headers: {'Content-Type': 'application/json'}, cache: 'no-store',
            body: JSON.stringify({name: f.elements.name.value, email: f.elements.email.value, message: f.elements.message.value,
                                  website: f.elements.website.value, started: started})}).then(json).then(function(r){
            if(r.code === 200){ f.remove(); btn.hidden = true; msg.textContent = r.j.message; return; }
            if(r.j.started) started = r.j.started;
            Object.keys(r.j.fields || {}).forEach(function(n){
              var x = f.querySelector('#' + p + n + '-err'); if(x){ x.textContent = r.j.fields[n]; x.hidden = false; }
              if(f.elements[n]) f.elements[n].setAttribute('aria-invalid', 'true');
            });
            sum.textContent = r.j.error || 'The request could not be sent.'; sum.hidden = false; sum.focus();
          }).catch(function(){ sum.textContent = 'The connection failed. Nothing was sent. Try again.'; sum.hidden = false; sum.focus(); })
            .then(function(){ [].forEach.call(f.querySelectorAll('button'), function(b){ b.disabled = false; }); });
        });
      }).catch(function(){ msg.textContent = 'Contact requests are not open right now.'; });
  });
})();
