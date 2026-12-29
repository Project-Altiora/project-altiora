(function(){
  var K = window.AltioraDesk, $ = K.$, el = K.el, own = K.own, button = K.button, made = [], openId = null;
  var ROLE = {member: 'Member', editor: 'Editor', admin: 'Admin'}, A_ROLE = {member: 'a member', editor: 'an editor', admin: 'an admin'};
  var TWO_STEP = K.data.two_step, FIRST = TWO_STEP ? ' They need two-step sign-in first.' : '';
  var MEANS = {member: 'They lose the tools of editors and admins at once.',
    editor: 'Editors can correct and publish listings and members\u2019 cards.' + FIRST,
    admin: 'Admins can do everything here: accounts, roles, who is on the Team page and every edit.' + FIRST};

  function copyRow(id, name, about, value){
    var row = el('div', null, 'link-row'), lab = el('label'), inp = el('input'), b;
    lab.appendChild(own(name, 'bdi')); lab.appendChild(document.createTextNode(about)); lab.htmlFor = inp.id = id; inp.type = 'text'; inp.dir = 'ltr'; inp.readOnly = true; inp.value = value;
    b = button('Copy the link', function(){
      return (navigator.clipboard ? navigator.clipboard.writeText(value) : Promise.reject()).then(function(){ b.textContent = 'Copied'; }, function(){ inp.select(); b.textContent = 'Select the link and copy it'; });
    });
    b.setAttribute('aria-describedby', id + '-for'); lab.id = id + '-for';
    row.appendChild(lab); row.appendChild(inp); row.appendChild(b);
    return row;
  }
  function draw(message){
    var box = $('new-link'); box.innerHTML = ''; box.className = 'notice ok'; box.hidden = !made.length;
    if(!made.length) return;
    if(message) box.appendChild(el('p', message));
    box.appendChild(el('p', (made.length === 1 ? 'This link works once. It is shown only now' : 'Each link works once. They are shown only now') + ', until you leave this page: copy ' + (made.length === 1 ? 'it and send it' : 'each one and send it') + ' privately, never in the group chat.'));
    made.forEach(function(x, i){ box.appendChild(copyRow(i ? 'setup-link-' + i : 'setup-link-value', x.name, ' (' + x.account + '), until ' + K.day(x.expires), location.origin + x.path)); });
    if(made.length > 1){
      var row = el('div', null, 'btns'), all = button('Copy all, with names', function(){
        var text = made.map(function(x){ return x.name + ' (' + x.account + '): ' + location.origin + x.path; }).join('\n');
        return (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function(){ all.textContent = 'Copied'; }, function(){ all.textContent = 'Copy them one by one'; });
      });
      row.appendChild(all); box.appendChild(row);
    }
  }
  function drop(id){ made = made.filter(function(x){ return x.account !== id; }); }
  function links(list, message){
    list.forEach(function(x){ drop(x.account); });
    made = list.concat(made); draw(message); $('new-link').focus();
  }
  function forget(id){ var n = made.length; drop(id); if(made.length !== n) draw(); }

  function facts(c){
    var a = c.account, dl = el('dl', null, 'row-values');
    function add(k, v){ dl.appendChild(el('dt', k)); dl.appendChild(own(v, 'dd')); }
    add('Username', a.id); add('Role', ROLE[a.role]);
    add('Account', a.status === 'active' ? 'Active' : 'Suspended on ' + K.day(a.suspended_on) + (a.suspended_reason ? ': ' + a.suspended_reason : ''));
    add('Password', a.has_password ? 'Chosen' : 'Not chosen yet');
    add('Setup link', c.link_text); if(TWO_STEP) add('Two-step sign-in', a.totp_on ? 'On' : 'Off');
    if(c.locked_until) add('Sign-in lock', 'Too many wrong passwords. Locked until ' + K.when(c.locked_until));
    return dl;
  }
  function open(c, o, message){
    var box = $('account-desk'), a = c.account, own_ = a.id === o.me, h = el('h3'), row = el('div', null, 'btns'), said = el('p', message || '', 'small');
    openId = c.id; box.innerHTML = ''; box.className = 'form-card'; box.hidden = false; h.tabIndex = -1; h.id = 'account-desk-h';
    h.appendChild(document.createTextNode('Account of ')); h.appendChild(own(c.name, 'span')); said.setAttribute('role', 'status');
    box.appendChild(h); box.appendChild(facts(c)); box.appendChild(said); row.style.marginTop = '0';
    function ask(what, act, body){
      K.ask({title: what.title, text: what.text, reason: what.reason, yes: what.yes, no: 'Go back', hide: [row, role].filter(Boolean), place: function(p){ box.insertBefore(p, row); },
        run: function(why){ return K.call('POST', 'manage/accounts/' + a.id + '/' + act, Object.assign({}, body, what.reason ? {reason: why} : {})); },
        done: function(r){
          if(act === 'suspend') forget(a.id);
          return o.changed().then(function(roster){
            var now = roster && roster.cards.filter(function(x){ return x.id === c.id; })[0];
            if(now) open(now, o, act === 'setup-link' ? '' : r.j.message);
            if(act === 'setup-link') links(r.j.links, r.j.message);
          });
        }});
    }
    var role = null;
    if(!own_){
      role = el('div', null, 'field'); var lab = el('label', 'Role'), sel = el('select'), line = el('div', null, 'pick-row'); lab.htmlFor = sel.id = 'account-role';
      Object.keys(ROLE).forEach(function(r){ var x = el('option', ROLE[r]); x.value = r; sel.appendChild(x); }); sel.value = a.role;
      line.appendChild(sel); line.appendChild(button('Change role', function(){
        if(sel.value === a.role){ said.textContent = c.name + ' is ' + A_ROLE[a.role] + ' already.'; return; }
        ask({title: 'Make ' + c.name + ' ' + A_ROLE[sel.value] + '?', text: MEANS[sel.value], yes: 'Make them ' + A_ROLE[sel.value]}, 'role', {role: sel.value});
      }));
      role.appendChild(lab); role.appendChild(line); box.appendChild(role);
    }
    if(a.status === 'active') row.appendChild(button('New setup link', function(){
      ask({title: 'Make a new setup link for ' + c.name + '?', yes: 'Make the link', text: (c.link.state === 'waiting' ? 'The link they have now stops working. ' : '') +
        (a.has_password ? 'With the new link they choose a new password, and are then signed out everywhere. Until they use it, their password stays as it is.' : 'It works once, for 7 days.')}, 'setup-link', {seen: c.link.ref});
    }));
    if(c.locked_until) row.appendChild(button('Clear the sign-in lock', function(){
      ask({title: 'Let ' + c.name + ' try to sign in again now?', text: 'Their account was locked after too many wrong passwords. Check with them first that it was them.', yes: 'Clear the lock'}, 'unlock');
    }));
    if(TWO_STEP && !own_ && a.totp_on) row.appendChild(button('Turn off two-step', function(){
      ask({title: 'Turn off two-step sign-in for ' + c.name + '?', text: 'They are signed out everywhere, and their password alone is enough to sign in until they turn it on again. Do this only when you are sure that they asked for it.', yes: 'Turn it off'}, 'two-step-off');
    }));
    if(!own_ && a.status === 'active') row.appendChild(button('Suspend', function(){
      ask({title: 'Suspend ' + c.name + '?', text: 'They are signed out everywhere and cannot sign in until an admin restores the account. A setup link they have stops working. Their card stays where it is: hide it under Edit the card if it should come off the site.',
        reason: {label: 'Reason, seen by admins only', needed: true}, yes: 'Suspend'}, 'suspend');
    }));
    if(!own_ && a.status !== 'active') row.appendChild(button('Restore', function(){
      ask({title: 'Restore the account of ' + c.name + '?', text: a.has_password ? 'They can sign in again with the password they had.' : 'They need a new setup link afterwards.', yes: 'Restore'}, 'restore');
    }));
    row.appendChild(button('Close', function(){ box.hidden = true; openId = null; if(o.closed) o.closed(c.id); }));
    if(own_) box.appendChild(el('p', 'This is your own account. Ask another admin to change your role' + (TWO_STEP ? ', suspend it or turn off your two-step sign-in.' : ' or suspend it.'), 'small muted'));
    box.appendChild(row); h.focus();
  }

  function make(c, o, place){
    K.ask({title: 'Make an account for ' + c.name + '?', text: 'Their username is ' + c.id + '. You get a setup link to send them, which works once, for 7 days.', yes: 'Make the account', no: 'Go back', place: place,
      run: function(){ return K.call('POST', 'manage/accounts', {member_id: c.id, role: 'member'}); },
      done: function(r){ return o.changed().then(function(){ links(r.j.links, r.j.message); }); }});
  }
  function everyone(roster, o){
    var box = $('everyone'), ids = roster.without; box.innerHTML = ''; box.hidden = !ids.length; if(!ids.length) return;
    var row = el('div', null, 'btns'), cards = roster.cards.filter(function(c){ return ids.indexOf(c.id) >= 0; }); row.style.marginTop = '0';
    row.appendChild(button(ids.length === 1 ? 'Make the 1 missing account' : 'Make all ' + ids.length + ' missing accounts', function(){
      K.ask({title: ids.length === 1 ? 'Make an account for this card?' : 'Make an account for each of these ' + ids.length + ' cards?', text: 'Each gets the role Member and a setup link, shown once, that works for 7 days. If one cannot be made, none is.',
        list: cards.map(function(c){ return c.name + ' (' + c.id + ')'; }), yes: ids.length === 1 ? 'Make the account' : 'Make the accounts', no: 'Go back', hide: [row], place: function(p){ box.appendChild(p); },
        run: function(){ return K.call('POST', 'manage/accounts/everyone', {members: ids}); },
        done: function(r){ return o.changed().then(function(){ links(r.j.links, r.j.message); }); }});
    }));
    box.appendChild(row);
  }

  function approve(people, o){
    var f = el('form', null, 'listing-row'), many = people.length > 1, h = el('b', many ? 'Approve these members?' : 'Approve ' + people[0].name + '?'), err = el('p', '', 'field-error'), acts = el('div', null, 'btns'), rows = [];
    f.noValidate = true; f.setAttribute('data-approve', ''); h.tabIndex = -1; err.hidden = true; err.setAttribute('role', 'alert'); f.appendChild(h);
    f.appendChild(el('p', 'Each gets a card, an account and a setup link. Check the usernames: they sign in with them, and a username cannot be changed later. It also shows in the address of their card.', 'small'));
    people.forEach(function(p){
      var w = el('div', null, 'field'), lab = el('label'), inp = el('input'), bad = el('p', '', 'field-error'), tick = null, id = 'approve-' + p.id;
      if(many){
        var box = el('label', null, 'check'); tick = el('input'); tick.type = 'checkbox'; tick.checked = !p.same_name.length; box.appendChild(tick); box.appendChild(own(p.name, 'span')); w.appendChild(box);
        tick.addEventListener('change', function(){ inp.disabled = !tick.checked; count(); });
        lab.appendChild(document.createTextNode('Username for ')); lab.appendChild(own(p.name, 'span'));
      } else lab.textContent = 'Username';
      if(p.same_name.length) w.appendChild(el('p', 'A card with the same name exists (' + p.same_name.join(', ') + '). Check it is not the same person' + (many ? ', then tick them' : '') + '.', 'notice warn small'));
      lab.htmlFor = inp.id = id; inp.type = 'text'; inp.value = p.username; inp.maxLength = 30; inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('autocapitalize', 'none'); inp.disabled = !!tick && !tick.checked;
      bad.id = id + '-err'; bad.hidden = true; inp.setAttribute('aria-describedby', bad.id); [lab, inp, bad].forEach(function(x){ w.appendChild(x); }); f.appendChild(w);
      rows.push({p: p, tick: tick, inp: inp, bad: bad});
    });
    var go = el('button', '', 'btn small solid'); go.type = 'submit';
    function chosen(){ return rows.filter(function(r){ return !r.tick || r.tick.checked; }); }
    function count(){ var n = chosen().length; go.textContent = n === 1 ? 'Approve and make the link' : 'Approve ' + n + ' and make the links'; go.disabled = !n; }
    acts.appendChild(button('Go back', function(){ f.remove(); o.back(); })); acts.appendChild(go); f.appendChild(err); f.appendChild(acts); count();
    f.addEventListener('submit', function(e){
      e.preventDefault(); if(go.disabled) return; err.hidden = true;
      rows.forEach(function(r){ r.bad.hidden = true; r.inp.removeAttribute('aria-invalid'); });
      K.hold([go], K.call('POST', 'manage/pending/approve', {rows: chosen().map(function(r){ return {id: r.p.id, name: r.p.name, username: r.inp.value}; })}).then(function(r){
        if(r.code === 200){ f.remove(); return o.changed().then(function(){ links(r.j.links, r.j.message); }); }
        var first = null, fields = r.j.fields || {};
        rows.forEach(function(x){ var why = fields[x.p.id]; if(!why) return; x.bad.textContent = why; x.bad.hidden = false; x.inp.setAttribute('aria-invalid', 'true'); first = first || x.inp; });
        err.textContent = K.said(r); err.hidden = false; if(first) first.focus();
      }));
    });
    o.place(f); h.focus();
  }

  function suggestFor(f){
    var name = f.elements.name, user = f.elements.username, hint = $('m-username-hint'), chosen = false, turn = 0, wait = null;
    user.addEventListener('input', function(){ chosen = !!user.value; if(!chosen) ask(); });
    name.addEventListener('input', function(){ clearTimeout(wait); wait = setTimeout(ask, 350); });
    f.addEventListener('reset', function(){ chosen = false; hint.textContent = ''; });
    function ask(){
      var mine = ++turn, text = name.value.trim(); if(chosen) return; if(!text){ user.value = ''; hint.textContent = ''; return; }
      K.call('POST', 'manage/members/username', {name: text}).then(function(r){
        if(mine !== turn || chosen || r.code !== 200) return;
        user.value = r.j.username;
        hint.textContent = !r.j.username ? 'There is no suggestion for this name. Write how they spell it in English letters.' : /[^\u0000-\u024f]/.test(text) ? 'Suggested from the letters of the name. Change it to the way they spell their name in English.' : 'Suggested from the name. You can change it.';
      });
    }
  }
  window.AltioraAccounts = {links: links, forget: forget, open: open, make: make, everyone: everyone, approve: approve, suggestFor: suggestFor, openId: function(){ return openId; }};
})();
