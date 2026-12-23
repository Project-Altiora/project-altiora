(function(){
  var K = window.AltioraDesk, el = K.el, own = K.own, button = K.button, plural = K.plural;
  var PARTS = [['statement', 'Statement'], ['bio', 'Introduction'], ['activities', 'Activities'], ['links', 'Links'], ['email', 'Email'], ['photo', 'Picture']];
  var PLACE = {page: ['live', 'On the Team page'], hidden: ['review', 'Hidden by an editor'], 'left-out': ['review', 'Not on the Team page'],
    'double': ['review', 'Not shown: another card has this name'], none: ['review', 'No published profile yet']};
  var ACT = {'member-edit': 'The member changed their profile', approved: 'An answer was approved', 'editor-edit': 'Words corrected', 'editor-restore': 'Earlier words brought back',
    'editor-hide': 'Something was hidden', 'editor-show': 'Something was shown again', 'picture-removed': 'Picture removed', programmes: 'Programmes changed'};
  if(K.data.contact_requests) PARTS.push(['contact', 'Contact requests']);
  var FIELDS = [['name', 'Name to show', 200], ['statement', 'Statement', 280, 3], ['bio', 'Introduction', 600, 5]];

  function badge(place){ var p = PLACE[place] || PLACE.none; return el('span', p[1], 'badge ' + p[0]); }

  function open(id, box, o){
    var was = box.cardDesk;
    if(was && was.changed()) return Promise.resolve(was.guard(function(){ return start(id, box, o); }));
    return start(id, box, o);
  }
  function start(id, box, o){
    var card = null, form = null, first = '', say = el('p', '', 'small'), panel = el('div', null, 'form-card member-desk');
    o = o || {};
    say.setAttribute('role', 'status'); say.setAttribute('data-desk-msg', '');
    function tell(text){ say.textContent = text; }

    function values(){
      var f = form.elements;
      return {name: f.name.value, statement: f.statement.value, bio: f.bio.value,
        activities: [].map.call(form.querySelectorAll('[name=activity]'), function(x){ return x.value.trim(); }).filter(Boolean)};
    }
    function changed(){ return !!form && JSON.stringify(values()) !== first; }
    function load(text){
      return K.call('GET', 'editor/profiles/' + id).then(function(r){
        if(r.code !== 200){ tell(K.said(r)); if(!card){ panel.appendChild(say); box.innerHTML = ''; box.appendChild(panel); box.hidden = false; } return; }
        card = r.j; draw(); if(text) tell(text);
      });
    }
    function after(r){ if(o.changed) o.changed(); return load(r.j.message || 'Done.'); }
    function post(act, body, asking){
      return K.call('POST', 'editor/profiles/' + id + '/' + act, body || {}).then(function(r){
        if(r.code === 200) return after(r);
        if(r.code === 422 && r.j.flags && r.j.flags.length) return stopped(act, body, r.j, asking);
        if(r.j.fields) errors(r.j.fields);
        tell(K.said(r));
        return null;
      });
    }
    function stopped(act, body, j, place){
      tell('');
      K.ask({title: 'The safety check stopped on this.', text: 'Read it again, and save it only if it is fine for everyone to see. Your name is kept with it in the log.', list: j.flags,
        yes: 'Save it anyway', no: 'Go back', place: place || function(p){ form.querySelector('.btns').before(p); },
        run: function(){ return K.call('POST', 'editor/profiles/' + id + '/' + act, Object.assign({}, body, {accept_flags: j.flags})); }, done: after});
      return null;
    }
    function errors(fields){
      var names = Object.keys(fields), at = null;
      names.forEach(function(n){
        var e = form.querySelector('[data-error-for="' + n + '"]'), c = form.querySelector(n === 'activities' ? '[name=activity]' : '[name="' + n + '"]');
        if(e){ e.textContent = fields[n]; e.hidden = false; } if(c){ c.setAttribute('aria-invalid', 'true'); at = at || c; }
      });
      if(at) at.focus();
    }
    function field(f){
      var w = el('div', null, 'field'), lab = el('label', f[1]), c = el(f[3] ? 'textarea' : 'input'), err = el('p', '', 'field-error');
      lab.htmlFor = c.id = 'desk-' + f[0]; c.name = f[0]; c.maxLength = f[2]; c.dir = 'auto'; c.autocomplete = 'off'; if(f[3]) c.rows = f[3]; else c.type = 'text';
      if(f[0] === 'name'){ c.spellcheck = false; c.setAttribute('autocorrect', 'off'); }
      err.id = c.id + '-err'; err.hidden = true; err.setAttribute('data-error-for', f[0]); c.setAttribute('aria-describedby', err.id);
      c.value = card.words[f[0]]; [lab, c, err].forEach(function(x){ w.appendChild(x); });
      return w;
    }
    function words(){
      form = el('form'); form.noValidate = true; form.appendChild(el('h4', 'Their words'));
      form.appendChild(el('p', 'Correct a mistake, or take out something that should not be public. The same checks run as for the member, who sees on their account page what you changed. Only the member can change their email and links.', 'small muted'));
      var wait = card.waiting.filter(function(w){ return w.part !== 'picture'; });
      if(wait.length) form.appendChild(el('p', 'New words from this member, sent ' + K.when(wait[0].received) + ', are waiting for a check. Decide those first: saving here replaces them.', 'notice warn small'));
      FIELDS.forEach(function(f){ form.appendChild(field(f)); });
      var set = el('fieldset', null, 'field'), list = el('div', null, 'activity-list'), err = el('p', '', 'field-error');
      set.appendChild(el('legend', 'Activities'));
      for(var i = 0; i < 8; i++){
        var a = el('input'); a.type = 'text'; a.name = 'activity'; a.maxLength = 80; a.dir = 'auto'; a.autocomplete = 'off'; a.setAttribute('aria-label', 'Activity ' + (i + 1)); a.value = card.words.activities[i] || ''; list.appendChild(a);
      }
      err.hidden = true; err.setAttribute('data-error-for', 'activities'); set.appendChild(list); set.appendChild(err); form.appendChild(set);
      var row = el('div', null, 'btns'), save = el('button', 'Save the words', 'btn solid small'); save.type = 'submit'; row.appendChild(save); form.appendChild(row);
      form.addEventListener('submit', function(e){
        e.preventDefault(); if(save.disabled) return;
        [].forEach.call(form.querySelectorAll('.field-error'), function(x){ x.hidden = true; }); [].forEach.call(form.querySelectorAll('[aria-invalid]'), function(x){ x.removeAttribute('aria-invalid'); });
        if(!changed()){ tell('Nothing was changed, so there is nothing to save.'); return; }
        tell('Saving\u2026');
        K.hold([save], post('edit', {values: values(), mark: card.mark, waiting: wait.map(function(w){ return w.id; })}));
      });
      first = JSON.stringify(values());
      return form;
    }
    function safely(fn){
      return function(){
        if(!changed()) return fn.call(this);
        K.ask({title: 'You have changes that are not saved.', text: 'This throws them away.', yes: 'Throw them away', no: 'Keep editing', place: function(p){ panel.querySelector('h3').after(p); },
          run: function(){ return Promise.resolve(fn()); }});
        return null;
      };
    }
    function picture(){
      var part = el('div', null, 'desk-part'); part.appendChild(el('h4', 'Picture'));
      if(!card.picture){ part.appendChild(el('p', 'This card has no picture.', 'small muted')); return part; }
      var im = el('img', null, 'answer-pic'); im.width = im.height = 128; im.alt = 'The picture on this card';
      K.call('GET', 'editor/profiles/' + id + '/picture').then(function(r){ if(r.blob) im.src = URL.createObjectURL(r.blob); else im.alt = 'The picture could not be shown'; });
      part.appendChild(im);
      var row = el('div', null, 'btns'); part.appendChild(row);
      row.appendChild(button('Remove the picture', safely(function(){
        K.ask({title: 'Remove the picture of ' + card.shown_name + '?', text: 'It is deleted and cannot be brought back; the member can send a new one. To take it off for a while, hide it instead.', yes: 'Remove the picture', no: 'Keep it',
          hide: [row], place: function(p){ row.before(p); }, run: function(){ return K.call('POST', 'editor/profiles/' + id + '/remove-picture', {}); }, done: after});
        return null;
      })));
      return part;
    }
    function shows(){
      var part = el('div', null, 'desk-part'), list = el('ul', null, 'part-list'); part.appendChild(el('h4', 'What visitors can see'));
      part.appendChild(el('p', 'Hide takes a part off the site and keeps it, so you can show it again. A hidden part stays hidden when the member edits it.', 'small muted'));
      function row(key, name, hidden, extra){
        var li = el('li'), what = el('span'), act = hidden ? 'show' : 'hide';
        what.appendChild(el('b', name)); what.appendChild(document.createTextNode(' ')); what.appendChild(el('span', hidden ? 'Hidden' : extra || 'Shown', 'badge ' + (hidden ? 'review' : 'live')));
        var b = button(hidden ? 'Show again' : 'Hide', safely(function(){ return post(act, key ? {field: key} : {}); }));
        b.setAttribute('aria-label', (hidden ? 'Show again: ' : 'Hide: ') + name.toLowerCase()); b.setAttribute('data-act', act); b.setAttribute('data-part', key || 'card');
        li.appendChild(what); li.appendChild(b); list.appendChild(li);
      }
      row('', 'The whole card', card.hidden);
      PARTS.forEach(function(p){
        var hidden = card.hidden_fields.indexOf(p[0]) >= 0, w = card.words, links = card.links.filter(function(l){ return l.show; });
        var empty = {statement: !w.statement, bio: !w.bio, activities: !w.activities.length, links: !links.length, photo: !card.picture}[p[0]];
        var extra = p[0] === 'email' ? {shown: 'Shown when asked', kept: 'Kept private by the member', none: 'Not given'}[card.email] : p[0] === 'links' && links.length ? plural(links.length, 'link') + ' shown' : empty ? 'Empty' : '';
        row(p[0], p[1], hidden, extra);
        if(p[0] === 'links' && links.length){ var a = el('p', links.map(function(l){ return l.url; }).join('  '), 'small muted'); a.dir = 'ltr'; list.lastChild.appendChild(a); }
      });
      part.appendChild(list);
      return part;
    }
    function versions(){
      var part = el('div', null, 'desk-part'), list = el('div', null, 'listing-rows'), row = el('div', null, 'btns'); part.appendChild(el('h4', 'Earlier words')); row.style.marginTop = '0';
      row.appendChild(button('Show earlier words', function(){
        return K.call('GET', 'editor/profiles/' + id + '/history').then(function(r){
          list.innerHTML = '';
          if(r.code !== 200){ tell(K.said(r)); return; }
          if(!r.j.history.length) list.appendChild(el('p', 'These words have not changed yet, so there is no earlier version.', 'muted'));
          r.j.history.forEach(function(x){
            var it = el('div', null, 'listing-row'), t = 'v-' + x.id, h = el('b', 'Before ' + K.when(x.at)); h.id = t; it.appendChild(h);
            it.appendChild(el('p', (ACT[x.action] || 'Changed') + ', by ' + x.by_name + '.', 'small muted'));
            [['Name', x.record.name], ['Statement', x.record.statement], ['Introduction', x.record.bio], ['Activities', x.record.activities.join(', ')]].forEach(function(p){
              if(p[1]){ var line = el('p', null, 'small'); line.appendChild(el('b', p[0] + ': ')); line.appendChild(own(p[1], 'span')); it.appendChild(line); }
            });
            var b = el('div', null, 'btns'); b.appendChild(button('Bring these words back', safely(function(){ return post('restore', {history_id: x.id}, function(p){ b.before(p); }); }), '', t));
            it.appendChild(b); list.appendChild(it);
          });
        });
      }));
      part.appendChild(row); part.appendChild(list);
      return part;
    }
    function draw(){
      var h = own(card.shown_name, 'h3'), top = el('p', null, 'small'); h.id = 'desk-h'; h.tabIndex = -1;
      panel.innerHTML = ''; panel.setAttribute('role', 'group'); panel.setAttribute('aria-labelledby', h.id);
      top.appendChild(badge(card.place)); top.appendChild(document.createTextNode(' ' + id + ' '));
      if(card.place === 'page'){ var a = el('a', 'See the card'); a.href = '../../team/#' + id; a.target = '_blank'; a.rel = 'noopener'; a.appendChild(el('span', ' (opens in a new tab)', 'sr-only')); top.appendChild(a); }
      panel.appendChild(h); panel.appendChild(top);
      if(!card.published) panel.appendChild(el('p', 'This member has not agreed to appear on the site yet, so nothing you save here is published.', 'notice small'));
      [words(), picture(), shows(), versions()].forEach(function(x){ panel.appendChild(x); });
      var row = el('div', null, 'btns'); row.appendChild(button('Close this card', safely(function(){ box.innerHTML = ''; box.hidden = true; card = form = null; if(o.closed) o.closed(); })));
      panel.appendChild(say); panel.appendChild(row);
      if(!panel.isConnected){ box.innerHTML = ''; box.appendChild(panel); box.hidden = false; h.focus(); }
    }
    window.addEventListener('beforeunload', function(e){ if(panel.isConnected && changed()){ e.preventDefault(); e.returnValue = ''; } });
    box.innerHTML = '';
    box.cardDesk = {changed: function(){ return panel.isConnected && changed(); }, guard: function(fn){ return safely(fn)(); }};
    return load();
  }
  window.AltioraMember = {open: open};
})();
