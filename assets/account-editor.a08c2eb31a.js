/* The editors' queue: reports, waiting profile changes and pictures, listings waiting, and hiding or restoring. */
(function(){
  var D = JSON.parse(document.getElementById('page-data').textContent);
  var $ = function(id){ return document.getElementById(id); };
  var state = $('state'), msg = $('msg');
  function note(el, text, tone){ el.className = 'notice' + (tone ? ' ' + tone : ''); el.textContent = text; el.hidden = false; }
  function call(method, path, body){
    return fetch(D.api + path, {method: method, cache: 'no-store', credentials: 'same-origin', headers: {'Content-Type': 'application/json'},
      body: body === undefined ? undefined : JSON.stringify(body)}).then(function(r){
      return r.json().then(function(j){ return {code: r.status, j: j}; });
    });
  }
  function el(tag, text, cls){ var e = document.createElement(tag); if(text) e.textContent = text; if(cls) e.className = cls; return e; }
  function button(text, fn, cls){ var b = el('button', text, 'btn small' + (cls ? ' ' + cls : '')); b.type = 'button'; b.onclick = fn; return b; }
  function act(path, body){
    return call('POST', path, body || {}).then(function(r){ note(msg, r.j.message || r.j.error || 'Done.', r.code === 200 ? 'ok' : 'bad'); load(); });
  }

  function load(){
    call('GET', 'editor/queue').then(function(r){
      if(r.code === 401){ state.innerHTML = 'Please <a href="../">sign in</a> first.'; state.className = 'notice warn'; return; }
      if(r.code !== 200){ note(state, r.j.error, 'warn'); return; }
      render(r.j); state.hidden = true; $('queue').hidden = false;
    }).catch(function(){ note(state, 'This page is not available on this copy of the site.', 'warn'); });
  }
  function empty(box, text){ box.appendChild(el('p', text, 'muted')); }
  function render(q){
    var rep = $('reports'), pro = $('profiles'), lis = $('listings'), sel = $('e-member');
    rep.innerHTML = ''; pro.innerHTML = ''; lis.innerHTML = '';
    if(!q.reports.length) empty(rep, 'No open reports.');
    q.reports.forEach(function(x){
      var row = el('div', '', 'listing-row');
      row.appendChild(el('b', ({profile: 'Profile: ', listing: 'Listing: ', contact: 'Contact request: '}[x.kind] || '') + x.target));
      row.appendChild(el('p', x.reason, 'small'));
      var b = el('div', '', 'btns'); b.appendChild(button('Close the report', function(){ act('editor/reports/' + x.id + '/close'); }));
      row.appendChild(b); rep.appendChild(row);
    });
    if(!q.profiles_waiting.length) empty(pro, 'Nothing is waiting.');
    q.profiles_waiting.forEach(function(s){
      var row = el('div', '', 'listing-row'), v = s.values || {}, cur = s.current || {};
      row.appendChild(el('b', (v.name || s.member_id) + ' (' + s.member_id + ')'));
      ['statement', 'bio'].forEach(function(k){
        if(v[k] && v[k] !== cur[k]) row.appendChild(el('p', (k === 'statement' ? 'New statement: ' : 'New introduction: ') + v[k], 'small'));
      });
      if(v.activities && JSON.stringify(v.activities) !== JSON.stringify(cur.activities || [])) row.appendChild(el('p', 'Activities: ' + v.activities.join(', '), 'small'));
      var links = ((v.contact || {}).links || []).filter(function(l){ return l.show; });
      if(links.length) row.appendChild(el('p', 'Links: ' + links.map(function(l){ return l.url; }).join(', '), 'small'));
      if(s.files && s.files.photo_full){
        var img = el('img'); img.src = D.api + 'editor/submissions/' + s.id + '/file/photo_full'; img.alt = 'The new picture';
        img.width = 160; img.height = 160; img.style.borderRadius = '50%'; row.appendChild(img);
      }
      var b = el('div', '', 'btns');
      b.appendChild(button('Approve and publish', function(){ act('editor/submissions/' + s.id + '/approve'); }, 'solid'));
      b.appendChild(button('Do not publish', function(){ act('editor/submissions/' + s.id + '/reject'); }));
      row.appendChild(b); pro.appendChild(row);
    });
    if(!q.listings_waiting.length) empty(lis, 'No listings are waiting.');
    q.listings_waiting.forEach(function(l){
      var row = el('div', '', 'listing-row');
      row.appendChild(el('b', l.record.title));
      if(l.note) row.appendChild(el('p', l.note, 'small muted'));
      var a = el('a', 'Open the provider\u2019s page'); a.href = l.record.source_url; a.rel = 'noopener noreferrer'; a.target = '_blank'; row.appendChild(a);
      var b = el('div', '', 'btns');
      b.appendChild(button('Archive', function(){ act('editor/listings/' + l.id + '/archive', {reason: 'Archived by an editor.'}); }));
      row.appendChild(b); lis.appendChild(row);
    });
    var keep = sel.value; sel.innerHTML = '';
    q.cards.forEach(function(c){ var o = el('option', c.name + ' (' + c.id + ')'); o.value = c.id; sel.appendChild(o); });
    if(keep) sel.value = keep;
  }

  var hide = $('hide');
  [].forEach.call(hide.querySelectorAll('[data-act]'), function(b){
    b.onclick = function(){
      var who = $('e-member').value, field = $('e-field').value, what = b.getAttribute('data-act');
      if(what === 'history') return history(who);
      act('editor/profiles/' + who + '/' + what, field ? {field: field} : {});
    };
  });
  function history(who){
    var box = $('history'); box.innerHTML = '';
    call('GET', 'editor/profiles/' + who + '/history').then(function(r){
      if(r.code !== 200 || !r.j.history.length){ empty(box, 'No earlier versions.'); return; }
      r.j.history.forEach(function(x){
        var row = el('div', '', 'listing-row');
        row.appendChild(el('b', x.at.replace('T', ' ').slice(0, 16) + ' UTC'));
        row.appendChild(el('p', x.record.statement || '', 'small'));
        var b = el('div', '', 'btns'); b.appendChild(button('Restore these words', function(){ act('editor/profiles/' + who + '/restore', {history_id: x.id}); }));
        row.appendChild(b); box.appendChild(row);
      });
    });
  }
  load();
})();
