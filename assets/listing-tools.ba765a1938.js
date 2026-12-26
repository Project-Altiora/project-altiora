(function(){
  var K = window.AltioraDesk, el = K.el, call = K.call, button = K.button, TICK = ' I opened this page today and it says what the listing says.';
  var STATE = {live: ['On the site', 'ok'], waiting: ['Waiting for a check', 'warn'], held: ['Taken off by an editor', 'bad'], closed: ['Closed', 'bad'], archived: ['Archived', '']};
  var STATUS = {review: 'waiting', published: 'live', archived: 'archived'};
  var ACTION = {added: 'it was added', edited: 'it was edited', verified: 'a member verified it', imported: 'it was imported', updated: 'a file updated it',
    'hidden-by-check': 'the daily check took it off the site', 'editor-hide': 'an editor hid it', 'editor-archive': 'an editor archived it',
    'editor-release': 'an editor released it', 'editor-restore': 'an editor brought back an earlier version'};
  var PART = {title: 'title', summary: 'summary', type: 'kind', provider: 'provider', apply_url: 'where to apply', source_url: 'the page checked',
    format: 'format', location: 'place', audience: 'ages', residence: 'where applicants may live', nationality: 'nationality', dates: 'dates',
    costs: 'costs', payment: 'how payment is taken', funding: 'funding', fee_waiver: 'fee waiver', evidence: 'evidence', interests: 'interests', languages: 'languages',
    accessibility: 'accessibility', commitment: 'commitment', volunteer: 'the role', editor_notes: 'editor notes'};
  function quoted(l){ return '\u201c' + title(l) + '\u201d'; }
  function title(l){ return l.title || (l.record || {}).title || l.id; }
  function badge(state){ var s = STATE[state] || [state, '']; return el('span', s[0], 'badge ' + s[1]); }
  function deadline(l, named){
    if(!l.deadline_text) return null;
    var p = el('p', 'Deadline: ' + l.deadline_text + (l.deadline_state === 'closed' ? '. It has passed.' : '.'), 'small');
    if(l.deadline_state === 'soon' || (l.deadline_state === 'closed' && !named)){
      p.insertBefore(document.createTextNode(' '), p.firstChild);
      p.insertBefore(el('span', l.deadline_state === 'soon' ? 'Closing soon' : 'Closed', 'badge ' + (l.deadline_state === 'soon' ? 'soon' : 'bad')), p.firstChild);
    }
    return p;
  }
  function source(url){ var a = el('a', 'Open the provider\u2019s page'); a.href = url; a.rel = 'noopener noreferrer'; a.target = '_blank'; return a; }
  function open(l, text, cls, root, about){ var a = el('a', text, 'btn small' + (cls ? ' ' + cls : '')); a.href = root + '#' + l.id; if(about) a.setAttribute('aria-describedby', about); return a; }
  function flagsBox(flags, editor){
    var box = el('div', null, 'notice warn'), ul = el('ul'); box.appendChild(el('b', 'A check found words or links an editor should look at.'));
    flags.forEach(function(f){ ul.appendChild(K.own(f, 'li')); }); box.appendChild(ul);
    if(!editor){ box.appendChild(el('p', 'You can still send it. It waits for an editor before it goes on the site.', 'small')); return {box: box, accepted: function(){ return []; }}; }
    var lab = el('label', null, 'check'), tick = el('input'); tick.type = 'checkbox'; tick.name = 'accept'; lab.appendChild(tick);
    lab.appendChild(document.createTextNode(' I have read these, and the listing can be published. My name is kept with them in the log.')); box.appendChild(lab);
    return {box: box, tick: tick, accepted: function(){ return tick.checked ? flags : []; }};
  }

  function verifier(l, o){
    var b = button(o.again ? 'Read it, then verify again' : 'Read it, then verify', function(){
      if(!panel.hidden){ panel.hidden = true; b.setAttribute('aria-expanded', 'false'); return null; }
      return call('GET', 'listings/' + l.id + '/view').then(function(r){
        if(r.code !== 200){ o.say(K.said(r)); return; }
        draw(r.j); panel.hidden = false; b.setAttribute('aria-expanded', 'true'); panel.firstChild.focus();
      });
    }, 'solid', o.about), panel = el('div', null, 'read-first'), msg = el('p', '', 'small');
    panel.hidden = true; panel.id = 'read-' + (o.again ? 'again-' : '') + l.id; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', panel.id);
    msg.setAttribute('aria-live', 'polite'); msg.setAttribute('data-row-msg', '');
    function draw(j){
      var view = el('div', null, 'listing-page'), head = el('p', 'This is the listing as it will appear on the site, with every quote it rests on. Open the provider\u2019s page and compare them.', 'small');
      panel.innerHTML = ''; head.tabIndex = -1; view.innerHTML = j.html; panel.appendChild(head); panel.appendChild(view); panel.appendChild(source(j.listing.record.source_url));
      if(j.problems.length){ var ul = el('ul', null, 'notice bad'); j.problems.forEach(function(p){ ul.appendChild(el('li', p.text)); }); panel.appendChild(el('p', 'These need a change before it can be published:', 'small')); panel.appendChild(ul); return; }
      var flags = j.flags.length ? flagsBox(j.flags, j.editor) : null; if(flags) panel.appendChild(flags.box);
      var lab = el('label', null, 'check'), tick = el('input'); tick.type = 'checkbox'; lab.appendChild(tick); lab.appendChild(document.createTextNode(TICK)); panel.appendChild(lab);
      tick.addEventListener('change', function(){ if(tick.checked) msg.textContent = ''; });
      var row = el('div', null, 'btns');
      row.appendChild(button(o.again ? 'Verify again' : 'Verify and publish', function(){
        if(!tick.checked){ msg.textContent = 'Tick the box first.'; return null; }
        msg.textContent = '';
        return call('POST', 'listings/' + l.id + '/verify', {confirm: true, version: j.listing.version, accept_flags: flags ? flags.accepted() : []}).then(function(r){
          if(r.code === 200){ o.done(r.j); return; }
          msg.textContent = K.said(r);
        });
      }, 'solid'));
      panel.appendChild(row); panel.appendChild(msg);
    }
    return {button: b, panel: panel};
  }

  function act(l, what, body){ return call('POST', 'editor/listings/' + l.id + '/' + what, Object.assign({version: l.version}, body)); }
  function archive(l, o){
    return K.ask({title: 'Archive ' + quoted(l) + '?', text: 'It leaves every list, nobody can verify it, and it stays off the site. You can bring it back from Archived listings in the Editors\u2019 queue.',
      yes: 'Archive ' + quoted(l), no: o.keep || 'Keep it', hide: o.hide, place: o.place, run: function(){ return act(l, 'archive', {confirm: l.id, reason: 'Archived by an editor.'}); },
      done: function(r){ o.done('Archived: ' + title(l) + '. It is under Archived listings, where you can bring it back.', r); }});
  }
  function hide(l, o){
    return K.ask({title: 'Hide ' + quoted(l) + '?', text: 'It comes off the site now and stays off until an editor releases it. The member who added it can still correct it.',
      reason: {label: 'Why? The member who added it sees this.'}, yes: 'Hide ' + quoted(l), no: 'Keep it', hide: o.hide, place: o.place,
      run: function(why){ return act(l, 'hide', {reason: why}); }, done: function(r){ o.done('Hidden: ' + title(l) + '. It stays off the site until an editor releases it.', r); }});
  }
  function release(l, o){
    return act(l, 'release', {}).then(function(r){ if(r.code !== 200){ o.say(K.said(r)); return; } o.done(title(l) + ' is released. It goes live once someone verifies it.', r); });
  }
  function restore(l, version, o){
    return act(l, 'restore', {history_id: version.id}).then(function(r){
      if(r.code === 200){ o.done(title(l) + ' is back in Listings waiting. It goes live once a member verifies it.', r); return; }
      o.say(K.said(r));
    });
  }
  function bringBack(l, o){
    return call('GET', 'editor/listings/' + l.id + '/history').then(function(r){
      if(r.code !== 200){ o.say(K.said(r)); return null; }
      if(!r.j.history.length){ o.say('No earlier version of this listing is kept, so it cannot be brought back here.'); return null; }
      return restore(l, r.j.history[0], o);
    });
  }
  function versions(l, o){
    var list = el('div', null, 'listing-rows'); list.id = 'v-' + l.id; list.hidden = true; list.setAttribute('data-versions-list', '');
    var b = button('Earlier versions', function(){
      if(!list.hidden){ list.hidden = true; b.setAttribute('aria-expanded', 'false'); return null; }
      return call('GET', 'editor/listings/' + l.id + '/history').then(function(r){
        if(r.code !== 200){ o.say(K.said(r)); return; }
        list.innerHTML = '';
        list.appendChild(el('p', r.j.history.length ? 'A version you bring back waits for a member to verify it before it goes live.' : 'No earlier versions are kept.', 'small muted'));
        r.j.history.forEach(function(x){ list.appendChild(version(l, x, r.j.current.record, o)); });
        list.hidden = false; b.setAttribute('aria-expanded', 'true');
      });
    }, '', o.about);
    b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', list.id);
    return {button: b, list: list};
  }
  function version(l, x, now, o){
    var r = x.record, row = el('div', null, 'listing-row'), t = K.own('Version ' + x.version + ': ' + (r.title || l.id));
    row.appendChild(t);
    row.appendChild(el('p', 'Written by ' + x.made_by_name + (x.made_at ? ' on ' + K.when(x.made_at) : '') + '. Was ' + (STATUS[x.status] || x.status) + '. Replaced on ' + K.when(x.at) + ' by ' + x.by_name + ', when ' + (ACTION[x.action] || 'it changed') + '.', 'small'));
    var diff = Object.keys(PART).filter(function(k){ return JSON.stringify(r[k]) !== JSON.stringify(now[k]); });
    row.appendChild(el('p', diff.length ? 'Differs from the listing now in: ' + diff.map(function(k){ return PART[k]; }).join(', ') + '.' : 'Same words as the listing now.', 'small muted'));
    var b = el('div', null, 'btns'); b.appendChild(button('Bring back version ' + x.version, function(){ return restore(l, x, o); })); row.appendChild(b);
    return row;
  }

  window.AltioraListings = {STATE: STATE, badge: badge, title: title, quoted: quoted, deadline: deadline, source: source, open: open, flagsBox: flagsBox, verifier: verifier,
    archive: archive, hide: hide, release: release, bringBack: bringBack, versions: versions};
})();
