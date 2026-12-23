(function(){
  var K = window.AltioraDesk, L = window.AltioraListings, $ = K.$, el = K.el, box = $('all-listings'), rows = null, only = 0;
  if(!box) return;
  var said = $('all-msg'), find = $('all-find'), which = $('all-state');
  function tell(text, tone){ K.note(said, text, tone || 'ok'); said.focus(); }
  function plain(s){ return K.digits(s).normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').toLowerCase(); }
  function load(text){
    return K.call('GET', 'manage/listings').then(function(r){
      if(r.code !== 200){ if(r.code !== 401 && r.code !== 403) tell(K.said(r), 'bad'); return; }
      rows = r.j.listings; only = r.j.only_in_files; draw(); if(text) tell(text);
    });
  }
  function wanted(l){
    var s = which.value;
    return plain(l.title).indexOf(plain(find.value.trim())) >= 0 && (!s || (s === 'missing' ? l.missing > 0 : l.state === s));
  }
  function draw(){
    var list = rows.filter(wanted), closed = rows.filter(function(l){ return l.state === 'closed'; }); box.innerHTML = '';
    $('all-count').textContent = list.length === rows.length ? K.plural(rows.length, 'listing') + '.' : list.length + ' of ' + K.plural(rows.length, 'listing') + '.';
    $('all-closed').hidden = !closed.length; $('archive-closed').textContent = 'Archive ' + (closed.length === 1 ? 'the closed listing' : 'all ' + closed.length + ' closed listings');
    $('only-files').hidden = !only; $('only-files').textContent = K.plural(only, 'listing is', 'listings are') + ' only in the files, so nobody can edit or publish ' + (only === 1 ? 'it' : 'them') + ' here yet. An admin can bring the files in, under Listing files.';
    if(!list.length) box.appendChild(el('p', rows.length ? 'No listing matches.' : 'There are no listings yet.', 'muted'));
    list.forEach(function(l){ box.appendChild(row(l)); });
  }
  function row(l){
    var r = el('div', null, 'listing-row'), t = K.own(l.title), about = 'all-' + l.id, msg = el('p', '', 'small'), line = el('p', null, 'small'), btns = el('div', null, 'btns');
    r.setAttribute('data-listing', l.id); r.setAttribute('data-state', l.state); t.id = about; r.appendChild(t); msg.setAttribute('role', 'status');
    line.appendChild(L.badge(l.state));
    line.appendChild(document.createTextNode(' ' + (l.next_check_by ? 'Next check due by ' + K.day(l.next_check_by) + '.' : 'No next check is set.') + ' ' + (l.missing ? K.plural(l.missing, 'shown value is', 'shown values are') + ' missing.' : 'No shown value is missing.')));
    r.appendChild(line); var dl = L.deadline(l, l.state === 'closed'); if(dl) r.appendChild(dl);
    if(l.state === 'held') r.appendChild(K.own('Hidden by ' + (l.held_by_name || 'an editor') + ': ' + (l.held_reason || 'no reason was given'), 'p'));
    else if(l.note) r.appendChild(K.own(l.note, 'p')).className = 'small muted';
    if(l.left_out.length) r.appendChild(el('p', 'The site left this listing, or a part of it, out: ' + l.left_out.join(' '), 'notice bad small'));
    function say(x){ msg.textContent = x; }
    function done(x){ load(x); }
    function place(p){ r.insertBefore(p, btns); }
    var o = {say: say, done: done, place: place, hide: [btns], about: about};
    btns.appendChild(L.open(l, 'Open', 'solid', '../listings/edit/', about));
    if(l.state === 'held') btns.appendChild(K.button('Release', function(){ return L.release(l, o); }, '', about));
    else btns.appendChild(K.button('Hide', function(){ L.hide(l, o); }, '', about));
    btns.appendChild(K.button('Archive', function(){ L.archive(l, o); }, '', about));
    var v = L.versions(l, o); btns.appendChild(v.button);
    r.appendChild(btns); r.appendChild(msg); r.appendChild(v.list);
    return r;
  }
  find.addEventListener('input', function(){ if(rows) draw(); }); which.addEventListener('change', function(){ if(rows) draw(); });
  $('all-form').addEventListener('submit', function(e){ e.preventDefault(); });
  $('archive-closed').addEventListener('click', function(){
    var closed = rows.filter(function(l){ return l.state === 'closed'; }), b = this;
    K.ask({title: 'Archive ' + K.plural(closed.length, 'closed listing') + '?', text: 'Their deadlines have passed. They leave this list, and you can bring any of them back from Archived listings in the Editors\u2019 queue.',
      list: closed.map(function(l){ return l.title; }), yes: 'Archive ' + (closed.length === 1 ? 'it' : 'all ' + closed.length), no: 'Keep them', hide: [b],
      place: function(p){ b.parentNode.appendChild(p); },
      run: function(){ return K.call('POST', 'editor/listings/archive-closed', {confirm: closed.length, listings: closed.map(function(l){ return {id: l.id, version: l.version}; })}); },
      done: function(r){ load(r.j.message); }});
  });
  window.AltioraAllListings = {load: load};
})();
