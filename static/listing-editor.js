(function(){
  var K = window.AltioraDesk, L = window.AltioraListings, $ = K.$, el = K.el, call = K.call, button = K.button, D = K.data;
  var id = location.hash.slice(1), state = $('state'), view = $('view'), msg = $('msg'), bar = $('bar'), save = $('save'), tick = $('tick'), hidden = $('hidden-fields');
  var page = null, fields = null, first = null, work = null, open = null, flags = null, leaving = false, turn = 0;

  function copy(x){ return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function get(o, path){ return path.split('.').reduce(function(x, k){ return x == null ? undefined : x[k]; }, o); }
  function put(o, path, value){
    var keys = path.split('.'), last = keys.pop();
    keys.forEach(function(k){ if(!o[k] || typeof o[k] !== 'object') o[k] = {}; o = o[k]; });
    o[last] = value;
  }
  function putBack(path){
    var keys = path.split('.'), was = get(first, path);
    if(was !== undefined){ put(work, path, copy(was)); return; }
    for(var i = keys.length; i > 0; i--){
      if(get(first, keys.slice(0, i).join('.')) !== undefined) return;
      var parent = i > 1 ? get(work, keys.slice(0, i - 1).join('.')) : work;
      if(!parent || (i < keys.length && Object.keys(parent[keys[i - 1]] || {}).length)) return;
      delete parent[keys[i - 1]];
    }
  }
  function same(a, b){ return JSON.stringify(a) === JSON.stringify(b); }
  function changed(){ return !same(first, work); }

  function split(text, by){ return text.split(by).map(function(x){ return x.trim(); }).filter(Boolean); }
  function number(text, whole){ var t = K.digits(text).replace(/\u066B/, '.').trim(); if(!t) return null; return (whole ? /^-?\d+$/ : /^-?\d+(\.\d+)?$/).test(t) ? Number(t) : t; }
  var KIND = {
    text: [function(v){ return v == null ? '' : String(v); }, function(t, f){ t = t.trim(); return t || !f.none ? t : null; }],
    list: [function(v){ return (v || []).join('\n'); }, function(t){ return split(t, '\n'); }],
    codes: [function(v){ return (v || []).join(', '); }, function(t){ return split(t.toUpperCase(), /[\s,;]+/); }],
    whole: [function(v){ return v == null ? '' : String(v); }, function(t){ return number(t, true); }],
    number: [function(v){ return v == null ? '' : String(v); }, function(t){ return number(t); }],
    date: [function(v){ return v == null ? '' : String(v); }, function(t){ return K.digits(t).trim() || null; }]
  };
  KIND.area = KIND.url = KIND.choice = KIND.text;

  var made = 0;
  function labelled(f, input){
    var box = el('div', null, 'field'), lab = el('label', f.label); input.id = 'f-' + (++made); lab.htmlFor = input.id; box.appendChild(lab);
    if(f.hint){ var h = el('p', f.hint, 'small muted'); h.id = input.id + '-hint'; input.setAttribute('aria-describedby', h.id); box.appendChild(h); }
    box.appendChild(input); return box;
  }
  function textInput(type, value, most){ var i = el('input'); i.type = type; i.autocomplete = 'off'; i.value = value; if(type === 'text') i.dir = 'auto'; if(most) i.maxLength = Math.max(most, value.length); return i; }
  function areaInput(value, rows, most){ var i = el('textarea'); i.rows = rows; i.dir = 'auto'; i.value = value; if(most) i.maxLength = Math.max(most, value.length); return i; }
  function choice(options, value){
    var s = el('select');
    if(!options.some(function(o){ return o[0] === value; })) options = [[value, value ? value + ' (not one of the choices)' : 'Choose one']].concat(options);
    options.forEach(function(o){ var x = el('option', o[1]); x.value = o[0]; s.appendChild(x); });
    s.value = value; return s;
  }
  function one(f){
    var kind = KIND[f.kind], input = build(get(work, f.path)), was = build(get(first, f.path)).value, last = input.value;
    function build(value){
      var text = kind[0](value), i;
      if(f.kind === 'choice') return choice(f.options, text);
      if(f.kind === 'area' || f.kind === 'list') return areaInput(text, f.kind === 'list' ? 3 : Math.min(12, Math.max(3, Math.ceil(text.length / 70))), f.max);
      i = textInput(f.kind === 'url' ? 'url' : f.kind === 'date' ? 'date' : 'text', text, f.max);
      if(f.kind === 'date' && i.value !== text) i = textInput('text', text);
      if(f.path === 'provider.name'){ i.spellcheck = false; i.setAttribute('autocorrect', 'off'); }
      if(f.kind === 'whole' || f.kind === 'number') i.inputMode = f.kind === 'whole' ? 'numeric' : 'decimal';
      return i;
    }
    return {box: labelled(f, input), focus: input, apply: function(){
      if(input.value === last) return;
      last = input.value;
      if(last === was) putBack(f.path); else put(work, f.path, kind[1](last, f));
    }};
  }
  function tickField(f){
    var box = el('div', null, 'field'), lab = el('label', null, 'check'), i = el('input'), last = get(work, f.path) === true; i.type = 'checkbox'; i.checked = last;
    lab.appendChild(i); lab.appendChild(document.createTextNode(' ' + f.label)); box.appendChild(lab);
    return {box: box, focus: i, apply: function(){ if(i.checked === last) return; last = i.checked; if(i.checked === (get(first, f.path) === true)) putBack(f.path); else put(work, f.path, i.checked); }};
  }
  function deadline(f){
    var d = get(work, 'dates.deadline'), rolling = get(work, 'dates.rolling') === true, start = d ? 'date' : rolling ? 'rolling' : 'none', x = d || {};
    var box = el('div', null, 'field-group'), rest = el('div', null, 'field-group');
    var kind = choice([['date', 'A date'], ['rolling', 'Open all year'], ['none', 'Not announced yet']], start);
    var date = textInput('date', x.date || ''), time = textInput('time', x.time || ''), tz = textInput('text', x.tz || '');
    if(x.date && date.value !== x.date) date = textInput('text', x.date);
    if(x.time && time.value !== x.time) time = textInput('text', x.time);
    [[{label: 'Deadline date'}, date], [{label: 'Time', hint: '23:59 when the page gives no time.'}, time], [{label: 'Time zone the provider states', hint: 'For example Europe/London, America/New_York, Africa/Cairo.'}, tz]]
      .forEach(function(r){ rest.appendChild(labelled(r[0], r[1])); });
    box.appendChild(labelled({label: f.label, hint: f.hint}, kind)); box.appendChild(rest);
    function show(){ rest.hidden = kind.value !== 'date'; } kind.addEventListener('change', show); show();
    function read(){ return JSON.stringify([kind.value, date.value, time.value, tz.value]); }
    var before = read();
    return {box: box, focus: kind, apply: function(){
      if(read() === before) return;
      put(work, 'dates.deadline', kind.value === 'date' ? Object.assign({}, x, {date: K.digits(date.value).trim(), time: K.digits(time.value).trim() || '23:59', tz: tz.value.trim()}) : null);
      put(work, 'dates.rolling', kind.value === 'rolling');
      ['dates.deadline', 'dates.rolling'].forEach(function(p){ if(same(get(work, p), get(first, p)) || (get(first, p) === undefined && !get(work, p))) putBack(p); });
    }};
  }
  function evidence(f){
    var box = el('div', null, 'field-group'), list = el('div', null, 'listing-rows'), rows = [];
    box.appendChild(el('p', f.hint, 'small muted')); box.appendChild(list);
    function number(){ rows.forEach(function(r, i){ r.head.textContent = 'Evidence ' + (i + 1); r.remove.setAttribute('aria-label', 'Remove evidence ' + (i + 1)); }); }
    function row(item){
      var r = {item: item, node: el('div', null, 'listing-row'), head: el('b')};
      r.node.setAttribute('role', 'group');
      r.fact = textInput('text', item.fact || ''); r.quote = areaInput(item.quote || '', Math.min(8, Math.max(2, Math.ceil((item.quote || '').length / 70)))); r.url = textInput('url', item.url || '');
      r.start = {fact: r.fact.value, quote: r.quote.value, url: r.url.value};
      r.remove = button('Remove', function(){ rows.splice(rows.indexOf(r), 1); r.node.remove(); number(); more.focus(); });
      r.node.appendChild(r.head);
      [['What it proves', r.fact], ['Exact words from the page', r.quote], ['Page address', r.url]].forEach(function(x){ r.node.appendChild(labelled({label: x[0]}, x[1])); });
      var b = el('div', null, 'btns'); b.appendChild(r.remove); r.node.appendChild(b);
      rows.push(r); list.appendChild(r.node); number(); return r;
    }
    var more = button('Add another', function(){ row({}).fact.focus(); });
    (get(work, f.path) || []).forEach(row); if(!rows.length) row({});
    var b = el('div', null, 'btns'); b.appendChild(more); box.appendChild(b);
    function read(){
      return rows.map(function(r){
        var kept = Object.assign({}, r.item), now = {fact: r.fact.value, quote: r.quote.value, url: r.url.value};
        Object.keys(now).forEach(function(k){ if(now[k] !== r.start[k]) kept[k] = now[k].trim(); });
        return kept;
      }).filter(function(x){ return x.fact || x.quote || x.url; });
    }
    var before = JSON.stringify(read());
    return {box: box, focus: rows[0].fact, apply: function(){
      var now = read(); if(JSON.stringify(now) === before) return;
      put(work, f.path, now); if(same(now, get(first, f.path))) putBack(f.path);
    }};
  }
  function control(f){ return f.kind === 'deadline' ? deadline(f) : f.kind === 'evidence' ? evidence(f) : f.kind === 'tick' ? tickField(f) : one(f); }

  function partLabel(key){ return fields && fields.parts[key] ? fields.parts[key].label : key === 'next_check_by' ? 'Next check' : key; }
  function edit(key){ return view.querySelector('[data-edit="' + key + '"]'); }
  function draw(){
    view.innerHTML = page.html;
    if(!fields) return;
    [].slice.call(view.querySelectorAll('[data-part]')).forEach(function(m){
      var key = m.getAttribute('data-part'), part = fields.parts[key], host = m.closest('h1,p,.opp-top') || m, after = [];
      if(!part){ after.push(el('span', ' ' + fields.set_by_checks, 'small muted')); host = m; }
      else {
        var b = button('Edit', function(){ return start(key); }, 'lp-edit'); b.setAttribute('data-edit', key); b.setAttribute('aria-label', 'Edit ' + part.label); after.push(b);
        page.problems.filter(function(p){ return p.part === key; }).forEach(function(p){ after.push(el('span', 'Problem: ' + p.text, 'lp-problem')); });
      }
      after.reverse().forEach(function(x){ host.insertAdjacentElement('afterend', x); });
    });
  }
  function start(key){
    var go = function(){
      var part = fields.parts[key], b = edit(key), panel = el('fieldset', null, 'lp-panel'), row = el('div', null, 'btns'), controls = part.fields.map(control);
      panel.setAttribute('data-panel', key); panel.appendChild(el('legend', part.label));
      controls.forEach(function(c){ panel.appendChild(c.box); });
      row.appendChild(button('Done', finish, 'solid')); row.appendChild(button('Cancel', cancel)); panel.appendChild(row);
      panel.addEventListener('keydown', function(e){
        if(e.key === 'Escape'){ e.preventDefault(); cancel(); }
        if(e.key === 'Enter' && e.target.tagName === 'INPUT'){ e.preventDefault(); finish(); }
      });
      b.hidden = true; b.insertAdjacentElement('afterend', panel); open = {key: key, panel: panel, controls: controls, button: b}; controls[0].focus.focus();
    };
    return open ? finish().then(function(ok){ if(ok) go(); }) : go();
  }
  function cancel(){ var o = open; open = null; o.panel.remove(); o.button.hidden = false; o.button.focus(); }
  function finish(){
    var o = open, before = copy(work);
    o.controls.forEach(function(c){ c.apply(); });
    if(same(before, work)){ cancel(); return Promise.resolve(true); }
    return K.hold(K.buttons(o.panel), refresh()).then(function(ok){
      if(!ok){ work = before; return false; }
      open = null; draw(); drawAround(); (edit(o.key) || msg).focus(); K.note(msg, partLabel(o.key) + ': changed here, not saved yet.', ''); return true;
    });
  }
  function refresh(){
    var mine = ++turn;
    return call('POST', 'listings/preview', {record: work}).then(function(r){
      if(r.code !== 200){ K.note(msg, K.said(r), 'bad'); msg.focus(); return false; }
      if(mine === turn) Object.assign(page, r.j);
      return true;
    });
  }
  function drawHidden(){
    hidden.innerHTML = '';
    function put_(f, into){
      if(f.kind === 'group'){
        var d = el('details'), body = el('div', null, 'field-group'); d.appendChild(el('summary', f.label)); body.appendChild(el('p', f.hint, 'small muted')); d.appendChild(body);
        f.groups.forEach(function(g){
          var set = el('fieldset', null, 'lp-panel'); set.appendChild(el('legend', g.label)); body.appendChild(set);
          g.fields.forEach(function(x){ put_(x, set); });
        });
        into.appendChild(d); return;
      }
      var c = control(f); into.appendChild(c.box);
      c.focus.addEventListener('change', function(){ c.apply(); refresh().then(function(ok){ if(ok && !open) draw(); if(ok) drawAround(); }); });
    }
    fields.hidden.forEach(function(f){ put_(f, hidden); });
  }

  function jump(key){ var b = edit(key); if(b){ b.scrollIntoView({block: 'center'}); b.focus(); } }
  function jumps(keys, text){
    var ul = el('ul', null, 'jumps');
    keys.forEach(function(k, i){ var li = el('li'), b = el('button', text ? text(k, i) : partLabel(k), 'as-link'); b.type = 'button'; b.onclick = function(){ jump(k); }; li.appendChild(b); ul.appendChild(li); });
    return ul;
  }
  function drawBar(){
    var l = page.listing, p = el('p'); bar.innerHTML = '';
    p.appendChild(L.badge(l.state)); p.appendChild(document.createTextNode(' Added by ' + l.added_by_name + '. ' + (l.next_check_by ? 'Next check due by ' + K.day(l.next_check_by) + '. ' : 'No next check is set. ') + 'Id: ' + l.id + '.')); bar.appendChild(p);
    if(l.note) bar.appendChild(K.own(l.note, 'p'));
    var here = page.missing.filter(function(k){ return !fields || fields.parts[k]; });
    var box = el('div', null, 'notice' + (page.missing.length ? ' warn' : ' ok')); box.setAttribute('data-missing-count', page.missing.length);
    box.appendChild(el('b', page.missing.length ? K.plural(page.missing.length, 'shown value is', 'shown values are') + ' missing.' : 'No shown value is missing.'));
    if(page.missing.length){
      box.appendChild(document.createTextNode(' The page says so to visitors, for example \u201cNot stated\u201d. Fill one in only if the provider\u2019s page says it.'));
      if(fields){ var d = el('details'), s = el('summary', 'Which ones'); d.appendChild(s); d.appendChild(jumps(here)); box.appendChild(d); }
    }
    bar.appendChild(box);
    if(page.problems.length){
      var bad = el('div', null, 'notice bad'); bad.setAttribute('data-problems', page.problems.length);
      bad.appendChild(el('b', K.plural(page.problems.length, 'problem stops', 'problems stop') + ' this listing from being saved.'));
      var ul = el('ul'); page.problems.forEach(function(x){
        var li = el('li'); if(x.part && fields){ var b = el('button', x.text, 'as-link'); b.type = 'button'; b.onclick = function(){ jump(x.part); }; li.appendChild(b); } else li.textContent = x.text; ul.appendChild(li);
      }); bad.appendChild(ul); bar.appendChild(bad);
    }
  }
  function drawAround(){ drawBar(); drawSave(); }
  function drawSave(){
    var l = page.listing, notes = $('save-notes'), edited = !!fields && changed(), can = l.state !== 'held' && l.state !== 'archived' && !page.closed && !page.problems.length;
    notes.innerHTML = ''; var kept = flags && flags.tick && flags.tick.checked && same(flags.list, page.flags); flags = null;
    if(l.state === 'held'){
      var held = el('div', null, 'notice bad'); held.appendChild(el('b', 'An editor took this listing off the site.'));
      held.appendChild(el('p', (l.held_by_name || 'An editor') + (l.held_on ? ', ' + K.day(l.held_on) : '') + ': ' + (l.held_reason || 'no reason was given') + ' It stays off until an editor releases it, whoever saves it.'));
      if(page.editor) held.appendChild(button('Release it', function(){
        if(edited){ K.note(msg, 'Save your changes, or close without them, before you release it.', 'warn'); msg.focus(); return null; }
        return L.release(l, {say: function(t){ K.note(msg, t, 'bad'); msg.focus(); }, done: function(t){ load(t); }});
      })); notes.appendChild(held);
    } else if(page.closed) notes.appendChild(el('div', 'The deadline has passed, so this listing is closed and cannot be published. Put in the new deadline when the provider announces it' + (page.editor ? ', or archive it from All listings.' : '.'), 'notice warn'));
    if(can && page.flags.length){ flags = L.flagsBox(page.flags, page.editor); flags.list = page.flags; if(kept) flags.tick.checked = true; notes.appendChild(flags.box); }
    $('tick-box').hidden = !can; if(!can) tick.checked = false;
    var what = $('what-happens'), live = l.status === 'published', on = can && tick.checked;
    save.hidden = !fields && !can;
    save.textContent = on ? (edited ? 'Save and publish' : live ? 'Verify again' : 'Verify and publish') : edited && live ? 'Save and take it off the site' : 'Save';
    if(on && page.flags.length && !page.editor){ what.className = 'notice warn'; what.textContent = 'An editor looks at it before it goes on the site.'; }
    else if(on){ what.className = 'notice ok'; what.textContent = edited ? 'Your changes go on the site now, checked today by you.' : 'The listing ' + (live ? 'stays' : 'goes') + ' on the site, checked today by you.'; }
    else if(edited && live){ what.className = 'notice warn'; what.textContent = 'This listing is on the site. Saved without the tick above, it comes off the site and waits until someone checks it.'; }
    else if(edited){ what.className = 'notice'; what.textContent = 'Your changes are saved and the listing keeps waiting. It is not on the site.'; }
    else { what.className = 'notice'; what.textContent = fields ? 'Nothing is changed yet.' : 'You are reading this listing. Only the member who added it, or an editor, can change it.'; }
    what.hidden = !can && !fields;
  }
  tick.addEventListener('change', drawSave);

  function load(text, tone){
    return call('GET', 'listings/' + id + '/page').then(function(r){
      if(r.code === 401){ K.signInFirst(state, '../../'); return; }
      if(r.code !== 200){ K.note(state, K.said(r), 'warn'); $('desk').hidden = true; return; }
      page = r.j; fields = page.fields || null; first = copy(page.listing.record); work = copy(first); open = null; tick.checked = false;
      draw(); $('hidden-part').hidden = !fields; if(fields) drawHidden(); drawAround();
      $('provider').innerHTML = ''; $('provider').appendChild(L.source(first.source_url));
      state.hidden = true; $('desk').hidden = false;
      if(text){ K.note(msg, text, tone || 'ok'); msg.focus(); } else msg.hidden = true;
    });
  }
  save.addEventListener('click', function(){
    if(save.disabled) return;
    K.hold([save, $('close')], (open ? finish() : Promise.resolve(true)).then(function(ok){
      if(!ok) return null;
      var edited = !!fields && changed(), on = !$('tick-box').hidden && tick.checked, l = page.listing;
      if(!edited && !on){ K.note(msg, 'Nothing is changed, so there is nothing to save.', ''); msg.focus(); return null; }
      if(page.problems.length){ K.note(msg, 'Put right the problems listed at the top first. Nothing was saved.', 'bad'); msg.focus(); return null; }
      var sure = {version: l.version, verify: on, confirm: on, accept_flags: flags ? flags.accepted() : []};
      return call('POST', 'listings/' + l.id + (edited ? '' : '/verify'), edited ? Object.assign({record: work}, sure) : sure).then(function(r){
        if(r.code === 200) return load(r.j.message, r.j.listing.status === 'published' ? 'ok' : 'warn');
        K.note(msg, K.said(r), 'bad');
        if(r.code === 409){ msg.appendChild(document.createTextNode(' ')); var b = button('Reload the listing without my changes', function(){ return load(); }); msg.appendChild(b); }
        msg.focus(); return null;
      });
    }));
  });
  function dirty(){ return !leaving && page && fields && (changed() || !!open); }
  window.addEventListener('beforeunload', function(e){ if(dirty()){ e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('hashchange', function(){ if(location.hash.slice(1) !== id) location.reload(); });
  function away(){
    var from = ''; try { var u = new URL(document.referrer); if(u.origin === location.origin && /^\/account\//.test(u.pathname) && u.pathname !== location.pathname) from = u.pathname; } catch(e) {}
    leaving = true; location.href = from || '../';
  }
  $('close').addEventListener('click', function(){
    if(!dirty()){ away(); return; }
    var row = $('close').parentNode;
    if(document.querySelector('#save-box [data-confirm]')) return;
    K.ask({title: 'Close without saving?', text: 'Your changes to this listing will be thrown away.', yes: 'Throw my changes away', no: 'Keep editing', hide: [row],
      place: function(p){ row.parentNode.insertBefore(p, row); }, run: function(){ return null; }, done: away});
  });

  if(!/^[a-z0-9][a-z0-9-]*$/.test(id)) K.note(state, 'Open a listing from Listings, or from All listings in the admin area.', 'warn');
  else load();
})();
