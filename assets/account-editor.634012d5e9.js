(function(){
  var K = window.AltioraDesk, L = window.AltioraListings, D = K.data, $ = K.$, el = K.el, note = K.note, call = K.call, button = K.button;
  var state = $('state'), msg = $('msg');
  function act(path, body){
    return call('POST', path, body || {}).then(function(r){ note(msg, r.code === 200 ? r.j.message || 'Done.' : K.said(r), r.code === 200 ? 'ok' : 'bad'); return load(); });
  }

  function load(){
    return call('GET', 'editor/queue').then(function(r){
      if(r.code === 401){ K.signInFirst(state, '../'); return; }
      if(r.code !== 200){ note(state, r.odd || !r.code ? 'This page is not available on this copy of the site.' : r.j.error, 'warn'); return; }
      render(r.j); state.hidden = true; $('queue').hidden = false;
    });
  }
  function empty(box, text){ box.appendChild(el('p', text, 'muted')); }
  function render(q){
    var rep = $('reports'), pro = $('profiles'), lis = $('listings'), arc = $('archived'), sel = $('e-member');
    rep.innerHTML = ''; pro.innerHTML = ''; lis.innerHTML = ''; arc.innerHTML = '';
    $('reports-part').hidden = !q.reports.length;
    q.reports.forEach(function(x){
      var row = el('div', '', 'listing-row');
      row.appendChild(el('b', ({profile: 'Profile: ', listing: 'Listing: ', contact: 'Contact request: '}[x.kind] || '') + x.target));
      row.appendChild(el('p', x.reason, 'small'));
      var b = el('div', '', 'btns'); b.appendChild(button('Close the report', function(){ return act('editor/reports/' + x.id + '/close'); }));
      row.appendChild(b); rep.appendChild(row);
    });
    if(!q.profiles_waiting.length) empty(pro, 'Nothing is waiting.');
    q.profiles_waiting.forEach(function(s){
      var row = el('div', '', 'listing-row'), v = s.values || {}, cur = s.current || {};
      row.appendChild(el('b', s.shown_name + ' (' + s.member_id + ')'));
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
      b.appendChild(button('Approve and publish', function(){ return act('editor/submissions/' + s.id + '/approve'); }, 'solid'));
      b.appendChild(button('Do not publish', function(){ return act('editor/submissions/' + s.id + '/reject'); }));
      row.appendChild(b); pro.appendChild(row);
    });
    if(!q.listings_waiting.length) empty(lis, 'No listings are waiting.');
    q.listings_waiting.forEach(function(l){ lis.appendChild(listingRow(l, false)); });
    if(!q.listings_archived.length) empty(arc, 'No listings are archived.');
    q.listings_archived.forEach(function(l){ arc.appendChild(listingRow(l, true)); });
    var keep = sel.value; sel.innerHTML = '';
    q.cards.forEach(function(c){ var o = el('option', c.name + ' (' + c.id + ')'); o.value = c.id; sel.appendChild(o); });
    if(keep) sel.value = keep;
  }

  function told(text, tone){
    var box = $('listings-msg'), n = el('p', text, 'notice' + (tone ? ' ' + tone : ''));
    n.tabIndex = -1; box.innerHTML = ''; box.appendChild(n); n.focus();
  }
  function listingRow(l, archived){
    var row = el('div', '', 'listing-row'), about = 'l-' + l.id, t = K.own(L.title(l)), msg = el('p', '', 'small'), btns = el('div', '', 'btns');
    row.setAttribute('data-listing', l.id); t.id = about; row.appendChild(t);
    if(archived) row.appendChild(el('p', 'Archived ' + K.when(l.updated) + '.', 'small'));
    var dl = L.deadline(l); if(dl) row.appendChild(dl);
    if(l.note) row.appendChild(K.own(l.note, 'p')).className = 'small muted';
    row.appendChild(L.source(l.record.source_url));
    msg.setAttribute('aria-live', 'polite'); msg.setAttribute('data-row-msg', '');
    var o = {about: about, keep: 'Keep it waiting', hide: [btns], place: function(p){ row.insertBefore(p, btns); }, say: function(x){ msg.textContent = x; },
      done: function(text){ told(text, 'ok'); return load(); }}, read = null;
    if(archived) btns.appendChild(button('Bring back to waiting', function(){ return L.bringBack(l, o); }, 'solid', about));
    else {
      if(l.deadline_state !== 'closed'){
        read = L.verifier(l, {about: about, say: o.say, done: function(j){
          var live = j.listing.status === 'published'; told(live ? 'Published: ' + L.title(l) + '.' : L.title(l) + ': ' + j.message, live ? 'ok' : 'warn'); load();
        }});
        btns.appendChild(read.button);
      } else row.appendChild(el('p', 'This listing is closed. Put in the new deadline when the provider announces it, or archive it.', 'small'));
      btns.appendChild(L.open(l, 'Edit', '', '../listings/edit/', about));
    }
    var v = L.versions(l, o); btns.appendChild(v.button);
    if(!archived) btns.appendChild(button('Archive', function(){ L.archive(l, o); }, '', about));
    row.appendChild(btns); row.appendChild(msg); if(read) row.appendChild(read.panel); row.appendChild(v.list);
    return row;
  }

  var hide = $('hide');
  [].forEach.call(hide.querySelectorAll('[data-act]'), function(b){
    b.onclick = function(){
      var who = $('e-member').value, field = $('e-field').value, what = b.getAttribute('data-act');
      K.hold([b], what === 'history' ? history(who) : act('editor/profiles/' + who + '/' + what, field ? {field: field} : {}));
    };
  });
  function history(who){
    var box = $('history'); box.innerHTML = '';
    return call('GET', 'editor/profiles/' + who + '/history').then(function(r){
      if(r.code !== 200){ note(msg, K.said(r), 'bad'); return; }
      if(!r.j.history.length){ empty(box, 'No earlier versions.'); return; }
      r.j.history.forEach(function(x){
        var row = el('div', '', 'listing-row');
        row.appendChild(el('b', x.at.replace('T', ' ').slice(0, 16) + ' UTC'));
        row.appendChild(el('p', x.record.statement || '', 'small'));
        var b = el('div', '', 'btns'); b.appendChild(button('Restore these words', function(){ return act('editor/profiles/' + who + '/restore', {history_id: x.id}); }));
        row.appendChild(b); box.appendChild(row);
      });
    });
  }
  load();
})();
