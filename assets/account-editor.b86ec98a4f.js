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
  function render(q){
    var rep = $('reports'), pro = $('profiles'), lis = $('listings'), arc = $('archived'), sel = $('e-member');
    $('reports-part').hidden = !q.reports.length;
    K.sync(rep, q.reports, function(x){
      var row = el('div', '', 'listing-row');
      row.appendChild(el('b', ({profile: 'Profile: ', listing: 'Listing: ', contact: 'Contact request: '}[x.kind] || '') + x.target));
      row.appendChild(el('p', x.reason, 'small'));
      var b = el('div', '', 'btns'); b.appendChild(button('Close the report', function(){ return act('editor/reports/' + x.id + '/close'); }));
      row.appendChild(b); return row;
    }, 'No reports.');
    K.sync(pro, q.profiles_waiting, profileRow, 'Nothing is waiting.');
    K.sync(lis, q.listings_waiting, function(l){ return listingRow(l, false); }, 'No listings are waiting.');
    K.sync(arc, q.listings_archived, function(l){ return listingRow(l, true); }, 'No listings are archived.');
    var keep = sel.value; sel.innerHTML = '';
    q.cards.forEach(function(c){ var o = el('option', c.name + ' (' + c.id + ')'); o.value = c.id; sel.appendChild(o); });
    if(keep) sel.value = keep;
  }

  function same(a, b){ return JSON.stringify(a || '') === JSON.stringify(b || ''); }
  function profileRow(s){
    var row = el('div', '', 'listing-row answer'), left = el('div', '', 'answer-pic-box'), right = el('div'), v = s.values || {}, cur = s.current || {}, about = 'p-' + s.id;
    var title = el('p'), t = K.own(s.shown_name), say = el('p', '', 'small'), pic = null, b = el('div', '', 'btns');
    row.setAttribute('data-submission', s.id); t.id = about; title.appendChild(t); title.appendChild(document.createTextNode(' (' + s.member_id + '), sent ' + K.when(s.received))); right.appendChild(title);
    say.setAttribute('role', 'status'); say.setAttribute('data-row-msg', '');
    [['name', 'name'], ['statement', 'statement'], ['bio', 'introduction'], ['activities', 'activities']].forEach(function(f){
      var next = v[f[0]], old = cur[f[0]], text = function(x){ return Array.isArray(x) ? x.join(', ') : x || ''; };
      if(next === undefined || same(next, old) || (!text(next) && !text(old))) return;
      var p = el('p', null, 'small'); p.appendChild(el('b', 'New ' + f[1] + ': ')); p.appendChild(K.own(text(next) || '(empty)', 'span')); right.appendChild(p);
      if(text(old)){ var was = el('p', null, 'small muted'); was.appendChild(document.createTextNode('On the card now: ')); was.appendChild(K.own(text(old), 'span')); right.appendChild(was); }
    });
    var links = ((v.contact || {}).links || []).filter(function(l){ return l.show; });
    if(links.length){ var lp = el('p', null, 'small'); lp.appendChild(el('b', 'Links: ')); var u = el('span', links.map(function(l){ return l.url; }).join('  ')); u.dir = 'ltr'; lp.appendChild(u); right.appendChild(lp); }
    if(s.files && s.files.photo_full) pic = window.AltioraPicture({id: s.id, waiting: true, files: s.files, path: 'editor/submissions/' + s.id + '/file/', box: row, left: left, about: about,
      say: function(x, bad){ say.textContent = x; say.className = 'small' + (bad ? ' notice bad' : ''); }});
    function done(r){ note(msg, r.j.message || 'Done.', 'ok'); msg.tabIndex = -1; return load().then(function(){ msg.focus(); }); }
    b.appendChild(button('Approve and publish', function(){
      if(pic && pic.editing()){ say.textContent = 'Finish the picture first: press Use this picture, or Cancel.'; pic.focus(); return null; }
      return call('POST', 'editor/submissions/' + s.id + '/approve', pic && pic.pending() ? {images: pic.pending()} : {}).then(function(r){ if(r.code === 200) return done(r); say.textContent = K.said(r); return null; });
    }, 'solid', about));
    b.appendChild(button('Do not publish', function(){
      K.ask({title: 'Do not publish this?', text: 'The card on the site stays as it is.', reason: {label: 'Reason, shown to the member on their account page'}, yes: 'Do not publish', no: 'Keep it waiting',
        hide: [b], place: function(p){ b.before(p); }, run: function(why){ return call('POST', 'editor/submissions/' + s.id + '/reject', {reason: why}); }, done: done});
    }, '', about));
    right.appendChild(b); right.appendChild(say);
    if(left.children.length) row.appendChild(left);
    row.appendChild(right);
    return row;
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

  $('member-pick').addEventListener('submit', function(e){
    e.preventDefault();
    var go = this.querySelector('button'); if(go.disabled || !$('e-member').value) return;
    K.hold([go], window.AltioraMember.open($('e-member').value, $('card-desk'), {changed: load, closed: function(){ $('e-member').focus(); }}));
  });
  load();
})();
